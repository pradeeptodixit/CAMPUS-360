import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  Department,
  Institution,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, conflict, unauthorized } from '../utils/AppError.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { recordAudit } from '../services/auditService.js';
import { generateCode } from '../utils/sanitize.js';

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

export const getPublicInstitutions = asyncHandler(async (_req: Request, res: Response) => {
  const institutions = await Institution.find({ isActive: true }).select('name code tagline location');
  const departments = await Department.find({ isActive: true }).select('name code institutionId building');
  sendSuccess(res, { institutions, departments }, 'Public institutional metadata fetched');
});

/**
 * Returns evaluation-only demo login helper accounts ONLY when explicitly enabled
 * via ENABLE_DEMO_LOGIN_HELPER=true (disabled by default in production).
 * NEVER returns BOOTSTRAP_ADMIN_PASSWORD or production administrator credentials.
 */
export const getPublicDemoConfig = asyncHandler(async (_req: Request, res: Response) => {
  if (!env.ENABLE_DEMO_LOGIN_HELPER) {
    return sendSuccess(res, { enabled: false, accounts: [] }, 'Demo login helper is disabled');
  }

  return sendSuccess(
    res,
    {
      enabled: true,
      warning: 'Isolated evaluation-only demo accounts. Never use with real institutional data.',
      accounts: [
        { label: 'Student', email: 'student@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'STUDENT' },
        { label: 'Faculty', email: 'faculty@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'FACULTY' },
        { label: 'Dept Admin', email: 'hod.cse@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'DEPARTMENT_ADMIN' },
        { label: 'Campus Admin', email: 'campusadmin@campus360.edu', password: env.DEMO_ACCOUNT_PASSWORD, role: 'ADMIN' },
      ],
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
    semester: semester || 1,
    yearOfStudy: yearOfStudy || 1,
    interests: interests || [],
  });

  const payload = {
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  };
  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie('campus360_token', token, getCookieOptions(24 * 60 * 60 * 1000));
  res.cookie('campus360_refresh', refreshToken, getCookieOptions(30 * 24 * 60 * 60 * 1000));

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

  sendSuccess(res, { token, user: populated }, 'Account created successfully', 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw unauthorized('Invalid email or password');
  }

  const ok = await user.comparePassword(password);
  if (!ok) {
    throw unauthorized('Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const payload = {
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  };
  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie('campus360_token', token, getCookieOptions(24 * 60 * 60 * 1000));
  res.cookie('campus360_refresh', refreshToken, getCookieOptions(30 * 24 * 60 * 60 * 1000));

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

  sendSuccess(res, { token, user: populated }, 'Login successful');
});

export const refreshSession = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.campus360_refresh || (req.body?.refreshToken as string | undefined);
  if (!rawToken) {
    throw unauthorized('Refresh token is missing');
  }
  try {
    const decoded = verifyRefreshToken(rawToken);
    const user = await User.findById(decoded.userId).select('isActive institutionId departmentId role email');
    if (!user || !user.isActive) {
      throw unauthorized('Account is inactive');
    }
    const payload = {
      userId: user._id.toString(),
      institutionId: user.institutionId.toString(),
      departmentId: user.departmentId?.toString(),
      role: user.role,
      email: user.email,
    };
    const token = signAccessToken(payload);
    res.cookie('campus360_token', token, getCookieOptions(24 * 60 * 60 * 1000));
    sendSuccess(res, { token }, 'Access token refreshed');
  } catch {
    throw unauthorized('Invalid or expired refresh token');
  }
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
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
