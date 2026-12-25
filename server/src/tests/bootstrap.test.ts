import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Department, Institution, User } from '../models/index.js';
import { bootstrapInstitution } from '../services/bootstrapService.js';

describe('Production Bootstrap Idempotency & Conflict Handling', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_IN_MEMORY_DB = 'true';
    await connectDatabase();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Institution.deleteMany({});
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('provisions institution, default department, and Super Admin idempotently on repeated runs', async () => {
    const first = await bootstrapInstitution({
      nodeEnv: 'production',
      institutionCode: 'INST1',
      institutionName: 'Primary University',
      adminEmail: 'super@primary.edu',
      adminPassword: 'VeryStrongProdPassword#2026!',
    });
    expect(first.institutionCreated).toBe(true);
    expect(first.departmentCreated).toBe(true);
    expect(first.superAdminCreated).toBe(true);

    const beforeUser = await User.findById(first.superAdminId).select('+passwordHash');
    const second = await bootstrapInstitution({
      nodeEnv: 'production',
      institutionCode: 'INST1',
      institutionName: 'Primary University',
      adminEmail: 'super@primary.edu',
      adminPassword: 'DifferentPassword#2026!',
    });
    expect(second.institutionCreated).toBe(false);
    expect(second.departmentCreated).toBe(false);
    expect(second.superAdminCreated).toBe(false);

    const afterUser = await User.findById(first.superAdminId).select('+passwordHash');
    expect(afterUser?.passwordHash).toBe(beforeUser?.passwordHash);
  });

  it('does NOT skip provisioning when an unrelated SUPER_ADMIN already exists', async () => {
    const otherInst = await Institution.create({ name: 'Other Uni', code: 'OTHER' });
    const otherDept = await Department.create({ institutionId: otherInst._id, name: 'Gen', code: 'GEN' });
    await User.create({
      institutionId: otherInst._id,
      departmentId: otherDept._id,
      fullName: 'Other Super Admin',
      email: 'other.super@other.edu',
      passwordHash: await bcrypt.hash('OtherStrongPass#2026!', 10),
      institutionalId: 'OTH-ADM-1',
      role: 'SUPER_ADMIN',
    });

    const result = await bootstrapInstitution({
      nodeEnv: 'production',
      institutionCode: 'TARGET',
      institutionName: 'Target University',
      adminEmail: 'target.super@target.edu',
      adminPassword: 'TargetStrongPass#2026!',
    });

    expect(result.institutionCreated).toBe(true);
    expect(result.departmentCreated).toBe(true);
    expect(result.superAdminCreated).toBe(true);
    expect(await Institution.countDocuments({ code: 'TARGET' })).toBe(1);
    expect(await User.countDocuments({ email: 'target.super@target.edu', role: 'SUPER_ADMIN' })).toBe(1);
  });

  it('creates missing default department when institution already exists without departments', async () => {
    const inst = await Institution.create({ name: 'No Dept Uni', code: 'NODEPT' });

    const res = await bootstrapInstitution({
      nodeEnv: 'production',
      institutionCode: 'NODEPT',
      institutionName: 'No Dept Uni',
      adminEmail: 'admin@nodept.edu',
      adminPassword: 'NoDeptStrongPass#2026!',
    });

    expect(res.institutionId).toBe(inst._id.toString());
    expect(res.institutionCreated).toBe(false);
    expect(res.departmentCreated).toBe(true);
    expect(res.superAdminCreated).toBe(true);
  });

  it('throws explicit conflict error when configured admin email belongs to a non-SUPER_ADMIN account', async () => {
    const inst = await Institution.create({ name: 'Conflict Uni', code: 'CONF' });
    const dept = await Department.create({ institutionId: inst._id, name: 'Admin', code: 'ADMIN' });
    await User.create({
      institutionId: inst._id,
      departmentId: dept._id,
      fullName: 'Existing Student',
      email: 'admin@conf.edu',
      passwordHash: await bcrypt.hash('StudentPass#2026!', 10),
      institutionalId: 'STU-99',
      role: 'STUDENT',
    });

    await expect(
      bootstrapInstitution({
        nodeEnv: 'production',
        institutionCode: 'CONF',
        institutionName: 'Conflict Uni',
        adminEmail: 'admin@conf.edu',
        adminPassword: 'AdminStrongPass#2026!',
      })
    ).rejects.toThrow(/non-SUPER_ADMIN account/);

    const unchanged = await User.findOne({ email: 'admin@conf.edu' });
    expect(unchanged?.role).toBe('STUDENT');
  });

  it('refuses default or missing password in production mode', async () => {
    await expect(
      bootstrapInstitution({
        nodeEnv: 'production',
        institutionCode: 'EMPTY',
        institutionName: 'Empty Uni',
        adminEmail: 'admin@empty.edu',
        adminPassword: '',
      })
    ).rejects.toThrow(/BOOTSTRAP_ADMIN_PASSWORD/);

    await expect(
      bootstrapInstitution({
        nodeEnv: 'production',
        institutionCode: 'EMPTY',
        institutionName: 'Empty Uni',
        adminEmail: 'admin@empty.edu',
        adminPassword: 'Campus360@LocalDev2026!',
      })
    ).rejects.toThrow(/BOOTSTRAP_ADMIN_PASSWORD/);
  });
});
