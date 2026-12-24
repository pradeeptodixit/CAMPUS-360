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
import { signAccessToken } from '../utils/jwt.js';
import { recordAudit } from '../services/auditService.js';
import { generateCode } from '../utils/sanitize.js';

export const getPublicInstitutions = asyncHandler(async (_req: Request, res: Response) => {
  const institutions = await Institution.find({ isActive: true }).select('name code tagline location');
  const departments = await Department.find({ isActive: true }).select('name code institutionId building');
  sendSuccess(res, { institutions, departments }, 'Public institutional metadata fetched');
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, password, institutionalId, departmentId, institutionCode, semester, yearOfStudy, interests } =
    req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  // Always default to first active institution (never allow arbitrary admin signup)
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

  const token = signAccessToken({
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  });

  res.cookie('campus360_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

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

  const token = signAccessToken({
    userId: user._id.toString(),
    institutionId: user.institutionId.toString(),
    departmentId: user.departmentId?.toString(),
    role: user.role,
    email: user.email,
  });

  res.cookie('campus360_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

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

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie('campus360_token');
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
