import bcrypt from 'bcryptjs';
import { AuditLog, Department, Institution, User } from '../models/index.js';
import { env, isDisallowedDefaultPassword } from '../config/env.js';

export interface BootstrapOptions {
  nodeEnv?: 'development' | 'test' | 'production';
  institutionName?: string;
  institutionCode?: string;
  adminEmail?: string;
  adminPassword?: string;
}

export interface BootstrapResult {
  institutionId: string;
  institutionCreated: boolean;
  departmentId: string;
  departmentCreated: boolean;
  superAdminId: string;
  superAdminCreated: boolean;
}

/**
 * Production-safe, independently idempotent bootstrap.
 * 1. Ensures the configured institution exists (regardless of unrelated SUPER_ADMIN accounts).
 * 2. Ensures at least one department exists within that institution.
 * 3. Ensures the configured bootstrap admin email belongs to a SUPER_ADMIN:
 *    - If email exists with a NON-SUPER_ADMIN role, throws an explicit conflict error.
 *    - If email exists with SUPER_ADMIN role, preserves it without resetting credentials.
 *    - If email does not exist, provisions it requiring an explicit non-default password in production.
 * NEVER seeds demo students, courses, tickets, or emergency notices.
 */
export const bootstrapInstitution = async (opts: BootstrapOptions = {}): Promise<BootstrapResult> => {
  const nodeEnv = opts.nodeEnv ?? env.NODE_ENV;
  const instCode = (opts.institutionCode ?? env.BOOTSTRAP_INSTITUTION_CODE).trim().toUpperCase();
  const instName = (opts.institutionName ?? env.BOOTSTRAP_INSTITUTION_NAME).trim();
  const adminEmail = (opts.adminEmail ?? env.BOOTSTRAP_ADMIN_EMAIL).trim().toLowerCase();
  const adminPassword = opts.adminPassword !== undefined ? opts.adminPassword : env.BOOTSTRAP_ADMIN_PASSWORD;

  // Step 1: Independently ensure configured Institution exists
  let institution = await Institution.findOne({ code: instCode });
  let institutionCreated = false;
  if (!institution) {
    institution = await Institution.create({
      name: instName,
      code: instCode,
      tagline: 'One Campus. One Intelligence. One Connected Future.',
    });
    institutionCreated = true;
  }

  // Step 2: Independently ensure at least one Department exists for this Institution
  let defaultDept = await Department.findOne({ institutionId: institution._id });
  let departmentCreated = false;
  if (!defaultDept) {
    defaultDept = await Department.create({
      institutionId: institution._id,
      name: 'Administration',
      code: 'ADMIN',
      description: 'Primary institutional administration office.',
      building: 'Main Campus',
    });
    departmentCreated = true;
  }

  // Step 3: Independently ensure configured Super Admin account exists safely
  const existingUser = await User.findOne({ email: adminEmail });
  let superAdminCreated = false;
  let superAdminId = '';

  if (existingUser) {
    if (existingUser.role !== 'SUPER_ADMIN') {
      throw new Error(
        `Bootstrap conflict: configured administrator email (${adminEmail}) already belongs to a non-SUPER_ADMIN account (role: ${existingUser.role}).`
      );
    }
    superAdminId = existingUser._id.toString();
  } else {
    if (nodeEnv === 'production' && isDisallowedDefaultPassword(adminPassword)) {
      throw new Error(
        'BOOTSTRAP_ADMIN_PASSWORD must be explicitly configured (>= 12 chars, non-default) to provision the Super Admin in production.'
      );
    }
    if (!adminPassword || adminPassword.length < 8) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be provided and at least 8 characters long.');
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const superAdmin = await User.create({
      institutionId: institution._id,
      departmentId: defaultDept._id,
      fullName: 'Institution Super Administrator',
      email: adminEmail,
      passwordHash,
      institutionalId: 'ADM-0001',
      role: 'SUPER_ADMIN',
      designation: 'Super Administrator',
      headline: 'Institutional Governance',
      bio: 'Initial provisioned administrator account. Rotate password immediately after first login.',
      isEmailVerified: true,
      isDemoAccount: false,
    });

    superAdminId = superAdmin._id.toString();
    superAdminCreated = true;

    await AuditLog.create({
      institutionId: institution._id,
      actorId: superAdmin._id,
      actorRole: superAdmin.role,
      action: 'SUPER_ADMIN_BOOTSTRAPPED',
      resourceType: 'User',
      resourceId: superAdminId,
      details: { institutionCode: institution.code, demoData: false },
    });

    console.log(`[BOOTSTRAP] Provisioned institution (${institution.code}) and Super Admin (${adminEmail}).`);
  }

  return {
    institutionId: institution._id.toString(),
    institutionCreated,
    departmentId: defaultDept._id.toString(),
    departmentCreated,
    superAdminId,
    superAdminCreated,
  };
};
