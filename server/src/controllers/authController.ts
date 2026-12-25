import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  Department,
  Institution,
  RefreshSession,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, conflict, unauthorized } from '../utils/AppError.js';
import {
  hashToken,
  REFRESH_TTL_MS,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { recordAudit } from '../services/auditService.js';
import { generateCode } from '../utils/sanitize.js';
import { AuthPayload } from '../types/index.js';

const getCookieOptions = (maxAgeMs: number) => ({
  httpOnly: true,
  sameSite: (env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
  maxAge: maxAgeMs,
});

const getClearCookieOptions = () => ({
  httpOnly: true,
  sameSite: (env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
});

const issueSessionCookies = async (
  req: Request,
  res: Response,
  payload: AuthPayload,
  options?: { familyId?: string }
): Promise<{ accessToken: string; refreshJti: string }> => {
  const accessToken = signAccessToken(payload);
  const refresh = signRefreshToken(payload, { familyId: options?.familyId });

  await RefreshSession.create({
    userId: payload.userId,
    institutionId: payload.institutionId,
    jti: refresh.jti,
    familyId: refresh.familyId,
    tokenHash: hashToken(refresh.token),
    expiresAt: refresh.expiresAt,
    ipAddress: req.ip,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 200) : undefined,
  });

  res.cookie('campus360_token', accessToken, getCookieOptions(24 * 60 * 60 * 1000));
  res.cookie('campus360_refresh', refresh.token, getCookieOptions(REFRESH_TTL_MS));

  return { accessToken, refreshJti: refresh.jti };
};

export const getPublicInstitutions = asyncHandler(async (_req: Request, res: Response) => {
  const institutions = await Institution.find({ isActive: true }).select('name code tagline location');
  const departments = await Department.find({ isActive: true }).select('name code institutionId building');
  sendSuccess(res, { institutions, departments }, 'Public institutional metadata fetched');
});

/**
 * Returns evaluation-only demo login helper accounts ONLY when explicitly enabled
 * (and in production ONLY inside an explicitly flagged ISOLATED_EVAL_ENV=true).
 * NEVER returns SUPER_ADMIN or bootstrap administrator credentials.
 */
export const getPublicDemoConfig = asyncHandler(async (_req: Request, res: Response) => {
  const allowedInEnv = env.NODE_ENV !== 'production' || env.ISOLATED_EVAL_ENV;
  if (!allowedInEnv || !env.ENABLE_DEMO_LOGIN_HELPER || !env.DEMO_ACCOUNT_PASSWORD) {
    return sendSuccess(res, { enabled: false, accounts: [] }, 'Demo login helper is disabled');
  }

  const bootstrapEmail = env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const candidates = [
    { label: 'Student', email: 'student@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'STUDENT' },
    { label: 'Faculty', email: 'faculty@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'FACULTY' },
    { label: 'Dept Admin', email: 'hod.cse@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'DEPARTMENT_ADMIN' },
    { label: 'Campus Admin', email: 'campusadmin@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'ADMIN' },
  ].filter((a) => a.email.toLowerCase() !== bootstrapEmail);

  return sendSuccess(
    res,
    {
      enabled: true,
      warning: 'Isolated evaluation-only demo accounts. Never use with real institutional data.',
      accounts: candidates,
    },
    'Evaluation demo configuration'
  );
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, password, institutionalId, departmentId, institutionCode, semester, yearOfStudy, interests } =
    req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const institution = await Institution.findOne(
    institutionCode ? { code: institutionCode.toUpperCase(), isActive: true } : { isActive: true }
  );
  if (!institution) {
    throw badRequest('Target institution not found');
  }

  let resolvedDeptId = departmentId;
  if (!resolvedDeptId) {
    const defaultDept = await Department.findOne({ institutionId: institution._id, isActive: true });
    resolvedDeptId = defaultDept?._id?.toString();
  }

  const finalInstId = institutionalId || generateCode('STU', 6);
  const dupId = await User.findOne({ institutionId: institution._id, institutionalId: finalInstId });
  if (dupId) {
    throw conflict('Institutional ID is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    institutionId: institution._id,
    departmentId: resolvedDeptId,
    fullName,
    email: email.toLowerCase(),
    passwordHash,
    institutionalId: finalInstId,
    role: 'STUDENT', // Public registration is strictly STUDENT only
    isDemoAccount: false,
    semester: semester || 1,
    yearOfStudy: yearOfStudy || 1,
    interests: interests || [],
  });

  const payload: AuthPayload = {
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  };
  const { accessToken } = await issueSessionCookies(req, res, payload);

  await recordAudit({
    institutionId: institution._id,
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    ipAddress: req.ip,
  });

  const populated = await User.findById(user._id)
    .populate('institutionId', 'name code tagline')
    .populate('departmentId', 'name code building');

  // Never include refreshToken in JSON responses
  sendSuccess(res, { token: accessToken, user: populated }, 'Account created successfully', 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw unauthorized('Invalid email or password');
  }

  // Defense-in-depth: block demo accounts in real non-isolated production environments
  if (user.isDemoAccount && env.NODE_ENV === 'production' && !env.ISOLATED_EVAL_ENV) {
    throw unauthorized('Invalid email or password');
  }

  const ok = await user.comparePassword(password);
  if (!ok) {
    throw unauthorized('Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const payload: AuthPayload = {
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  };
  const { accessToken } = await issueSessionCookies(req, res, payload);

  await recordAudit({
    institutionId: user.institutionId,
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: user._id.toString(),
    ipAddress: req.ip,
  });

  const populated = await User.findById(user._id)
    .populate('institutionId', 'name code tagline')
    .populate('departmentId', 'name code building');

  // Never include refreshToken in JSON responses
  sendSuccess(res, { token: accessToken, user: populated }, 'Login successful');
});

export const refreshSession = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.campus360_refresh as string | undefined;
  if (!rawToken) {
    throw unauthorized('Refresh token is missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawToken);
  } catch {
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Invalid or expired refresh token');
  }

  const session = await RefreshSession.findOne({ jti: decoded.jti });
  if (!session) {
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Refresh session not found or expired');
  }

  const incomingHash = hashToken(rawToken);
  if (session.tokenHash !== incomingHash) {
    await RefreshSession.updateMany(
      { familyId: session.familyId, revokedAt: { $exists: false } },
      { revokedAt: new Date(), revokedReason: 'REUSE_DETECTED' }
    );
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Refresh token integrity check failed');
  }

  // Reuse detection: presenting an already-revoked token revokes the entire token family
  if (session.revokedAt) {
    await RefreshSession.updateMany(
      { familyId: session.familyId, revokedAt: { $exists: false } },
      { revokedAt: new Date(), revokedReason: 'REUSE_DETECTED' }
    );
    await recordAudit({
      institutionId: session.institutionId,
      actorId: session.userId,
      action: 'REFRESH_TOKEN_REUSE_DETECTED',
      resourceType: 'RefreshSession',
      resourceId: session.jti,
      ipAddress: req.ip,
    });
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Refresh token has been revoked');
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.revokedAt = new Date();
    session.revokedReason = 'ROTATED';
    await session.save();
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Refresh session has expired');
  }

  const user = await User.findById(decoded.userId).select('isActive isDemoAccount institutionId departmentId role email');
  if (!user || !user.isActive || (user.isDemoAccount && env.NODE_ENV === 'production' && !env.ISOLATED_EVAL_ENV)) {
    session.revokedAt = new Date();
    session.revokedReason = 'ADMIN_REVOKED';
    await session.save();
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Account is inactive');
  }

  const payload: AuthPayload = {
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  };

  // Atomic rotation: ensure concurrent reuse of the same jti cannot both succeed
  const rotated = signRefreshToken(payload, { familyId: session.familyId });
  const claimed = await RefreshSession.findOneAndUpdate(
    { _id: session._id, revokedAt: { $exists: false } },
    {
      $set: {
        revokedAt: new Date(),
        revokedReason: 'ROTATED',
        replacedByJti: rotated.jti,
      },
    },
    { new: true }
  );

  if (!claimed) {
    await RefreshSession.updateMany(
      { familyId: session.familyId, revokedAt: { $exists: false } },
      { revokedAt: new Date(), revokedReason: 'REUSE_DETECTED' }
    );
    res.clearCookie('campus360_token', getClearCookieOptions());
    res.clearCookie('campus360_refresh', getClearCookieOptions());
    throw unauthorized('Refresh token reuse detected');
  }

  await RefreshSession.create({
    userId: payload.userId,
    institutionId: payload.institutionId,
    jti: rotated.jti,
    familyId: rotated.familyId,
    tokenHash: hashToken(rotated.token),
    expiresAt: rotated.expiresAt,
    ipAddress: req.ip,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 200) : undefined,
  });

  const accessToken = signAccessToken(payload);
  res.cookie('campus360_token', accessToken, getCookieOptions(24 * 60 * 60 * 1000));
  res.cookie('campus360_refresh', rotated.token, getCookieOptions(REFRESH_TTL_MS));

  // Never include refreshToken in JSON response
  sendSuccess(res, { token: accessToken }, 'Access token refreshed');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.campus360_refresh as string | undefined;
  if (rawToken) {
    try {
      const decoded = verifyRefreshToken(rawToken);
      await RefreshSession.updateMany(
        { familyId: decoded.familyId, revokedAt: { $exists: false } },
        { revokedAt: new Date(), revokedReason: 'LOGOUT' }
      );
    } catch {
      // Hash lookup fallback if token expired/invalid signature — do not log token
      const tokenHash = hashToken(rawToken);
      await RefreshSession.updateMany(
        { tokenHash, revokedAt: { $exists: false } },
        { revokedAt: new Date(), revokedReason: 'LOGOUT' }
      );
    }
  }

  const opts = getClearCookieOptions();
  res.clearCookie('campus360_token', opts);
  res.clearCookie('campus360_refresh', opts);
  sendSuccess(res, null, 'Signed out successfully');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.userId)
    .populate('institutionId', 'name code tagline location eventCategories campusServices policies')
    .populate('departmentId', 'name code building');
  sendSuccess(res, user, 'Authenticated profile retrieved');
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.userId);
  if (!user) throw unauthorized();

  const { fullName, bio, headline, interests, semester, yearOfStudy, section, privacySettings, accessibilityPreferences } =
    req.body;

  if (fullName !== undefined) user.fullName = fullName;
  if (bio !== undefined) user.bio = bio;
  if (headline !== undefined) user.headline = headline;
  if (interests !== undefined) user.interests = interests;
  if (semester !== undefined) user.semester = semester;
  if (yearOfStudy !== undefined) user.yearOfStudy = yearOfStudy;
  if (section !== undefined) user.section = section;
  if (privacySettings) {
    user.privacySettings = { ...user.privacySettings, ...privacySettings };
  }
  if (accessibilityPreferences) {
    user.accessibilityPreferences = { ...user.accessibilityPreferences, ...accessibilityPreferences };
  }

  await user.save();
  const updated = await User.findById(user._id)
    .populate('institutionId', 'name code tagline')
    .populate('departmentId', 'name code building');

  sendSuccess(res, updated, 'Profile updated successfully');
});

export const requestDeactivation = asyncHandler(async (req: Request, res: Response) => {
  await User.findByIdAndUpdate(req.user!.userId, { deactivationRequested: true });
  await recordAudit({
    institutionId: req.user!.institutionId,
    actorId: req.user!.userId,
    actorRole: req.user!.role,
    action: 'ACCOUNT_DEACTIVATION_REQUESTED',
    resourceType: 'User',
    resourceId: req.user!.userId,
  });
  sendSuccess(res, { deactivationRequested: true }, 'Deactivation request logged for administrative review');
});
