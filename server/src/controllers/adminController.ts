import { Request, Response } from 'express';
import { AuditLog, Department, Institution, User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { USER_ROLES } from '../types/index.js';
import { recordAudit } from '../services/auditService.js';

export const getInstitution = asyncHandler(async (req: Request, res: Response) => {
  const institution = await Institution.findById(req.user!.institutionId);
  const departments = await Department.find({ institutionId: req.user!.institutionId }).populate(
    'headOfDepartment',
    'fullName email'
  );
  sendSuccess(res, { institution, departments });
});

export const updateInstitution = asyncHandler(async (req: Request, res: Response) => {
  const { name, tagline, supportedLanguages, eventCategories, campusServices, policies } = req.body;
  const inst = await Institution.findById(req.user!.institutionId);
  if (!inst) throw notFound('Institution not found');
  if (name) inst.name = name;
  if (tagline) inst.tagline = tagline;
  if (supportedLanguages) inst.supportedLanguages = supportedLanguages;
  if (eventCategories) inst.eventCategories = eventCategories;
  if (campusServices) inst.campusServices = campusServices;
  if (policies) inst.policies = { ...inst.policies, ...policies };
  await inst.save();
  await recordAudit({
    institutionId: inst._id,
    actorId: req.user!.userId,
    actorRole: req.user!.role,
    action: 'INSTITUTION_UPDATED',
    resourceType: 'Institution',
    resourceId: inst._id.toString(),
  });
  sendSuccess(res, inst, 'Institution settings updated');
});

export const listDepartments = asyncHandler(async (req: Request, res: Response) => {
  const depts = await Department.find({ institutionId: req.user!.institutionId })
    .populate('headOfDepartment', 'fullName email')
    .sort({ code: 1 });
  sendSuccess(res, depts);
});

export const createDepartment = asyncHandler(async (req: Request, res: Response) => {
  const dept = await Department.create({
    ...req.body,
    institutionId: req.user!.institutionId,
  });
  await recordAudit({
    institutionId: req.user!.institutionId,
    actorId: req.user!.userId,
    actorRole: req.user!.role,
    action: 'DEPARTMENT_CREATED',
    resourceType: 'Department',
    resourceId: dept._id.toString(),
  });
  sendSuccess(res, dept, 'Department created', 201);
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
  if (req.query.role) filter.role = String(req.query.role);
  if (req.query.departmentId) filter.departmentId = String(req.query.departmentId);

  const users = await User.find(filter)
    .populate('departmentId', 'name code')
    .sort({ role: 1, fullName: 1 })
    .limit(100);
  sendSuccess(res, users);
});

export const updateUserRoleOrStatus = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
  if (!user) throw notFound('User not found');

  // Prevent ADMIN from escalating privileges to SUPER_ADMIN or modifying SUPER_ADMIN accounts
  if (user.role === 'SUPER_ADMIN' && req.user!.role !== 'SUPER_ADMIN') {
    throw forbidden('Only a SUPER_ADMIN may modify another SUPER_ADMIN account');
  }
  if (req.body.role === 'SUPER_ADMIN' && req.user!.role !== 'SUPER_ADMIN') {
    throw forbidden('Only a SUPER_ADMIN may assign the SUPER_ADMIN role');
  }

  if (req.body.role && USER_ROLES.includes(req.body.role)) {
    user.role = req.body.role;
  }
  if (typeof req.body.isActive === 'boolean') {
    user.isActive = req.body.isActive;
  }
  await user.save();

  await recordAudit({
    institutionId: req.user!.institutionId,
    actorId: req.user!.userId,
    actorRole: req.user!.role,
    action: 'USER_ACCESS_UPDATED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    details: { role: user.role, isActive: user.isActive },
  });
  sendSuccess(res, user, 'User updated');
});

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const logs = await AuditLog.find({ institutionId: req.user!.institutionId })
    .populate('actorId', 'fullName email role')
    .sort({ createdAt: -1 })
    .limit(100);
  sendSuccess(res, logs);
});
