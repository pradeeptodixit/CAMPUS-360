import bcrypt from 'bcryptjs';
import { AuditLog, Department, Institution, User } from '../models/index.js';
import { env } from '../config/env.js';

/**
 * Production-safe institution & Super Admin bootstrap.
 * Creates ONLY the configured primary institution, a default General department
 * (if none exists), and the configured Super Admin account when no Super Admin
 * exists yet. NEVER seeds fake students, courses, tickets, or emergency alerts.
 */
export const bootstrapInstitution = async (): Promise<void> => {
  const existingSuperAdmin = await User.findOne({ role: 'SUPER_ADMIN' });
  if (existingSuperAdmin) {
    return;
  }

  let institution = await Institution.findOne({ code: env.BOOTSTRAP_INSTITUTION_CODE });
  if (!institution) {
    institution = await Institution.create({
      name: env.BOOTSTRAP_INSTITUTION_NAME,
      code: env.BOOTSTRAP_INSTITUTION_CODE,
      tagline: 'One Campus. One Intelligence. One Connected Future.',
    });
  }

  let defaultDept = await Department.findOne({ institutionId: institution._id });
  if (!defaultDept) {
    defaultDept = await Department.create({
      institutionId: institution._id,
      name: 'Administration',
      code: 'ADMIN',
      description: 'Primary institutional administration office.',
      building: 'Main Campus',
    });
  }

  const adminEmail = env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const existingUser = await User.findOne({ email: adminEmail });
  if (!existingUser) {
    if (env.NODE_ENV === 'production' && !process.env.BOOTSTRAP_ADMIN_PASSWORD) {
      throw new Error(
        'BOOTSTRAP_ADMIN_PASSWORD must be configured to provision the initial Super Admin in production.'
      );
    }

    const passwordHash = await bcrypt.hash(env.BOOTSTRAP_ADMIN_PASSWORD, 12);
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
    });

    await AuditLog.create({
      institutionId: institution._id,
      actorId: superAdmin._id,
      actorRole: superAdmin.role,
      action: 'SUPER_ADMIN_BOOTSTRAPPED',
      resourceType: 'User',
      resourceId: superAdmin._id.toString(),
      details: { institutionCode: institution.code, demoData: false },
    });

    console.log(`[BOOTSTRAP] Provisioned initial institution (${institution.code}) and Super Admin (${adminEmail}).`);
  }
};
