import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { validateEnv } from '../config/env.js';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';
import { Course, EmergencyAlert, Institution, Project, ProjectTask, User } from '../models/index.js';
import { bootstrapInstitution } from '../services/bootstrapService.js';

describe('Production Security Configuration & Authorization Hardening', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('fails closed in production when secrets or MONGODB_URI are missing or weak', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: '',
      })
    ).toThrow(/Production environment security check failed/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/campus360',
        JWT_SECRET: 'short-secret',
        JWT_REFRESH_SECRET: 'short-secret',
      })
    ).toThrow(/Production environment security check failed/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/campus360',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2',
        JWT_REFRESH_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2',
      })
    ).toThrow(/distinct/);
  });

  it('defaults AUTO_SEED_DEMO and ENABLE_DEMO_LOGIN_HELPER to false in production', () => {
    const prod = validateEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/campus360',
      JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0',
      JWT_REFRESH_SECRET: 'z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3i2h1g0',
    });
    expect(prod.AUTO_SEED_DEMO).toBe(false);
    expect(prod.ENABLE_DEMO_LOGIN_HELPER).toBe(false);
    expect(prod.BOOTSTRAP_ADMIN_PASSWORD).toBe('');
  });

  it('rejects production demo credentials unless ISOLATED_EVAL_ENV=true and non-default demo password are set', () => {
    const baseProd = {
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/campus360',
      JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0',
      JWT_REFRESH_SECRET: 'z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3i2h1g0',
    };

    expect(() => validateEnv({ ...baseProd, AUTO_SEED_DEMO: 'true' })).toThrow(/ISOLATED_EVAL_ENV/);
    expect(() => validateEnv({ ...baseProd, ENABLE_DEMO_LOGIN_HELPER: 'true' })).toThrow(/ISOLATED_EVAL_ENV/);
    expect(() =>
      validateEnv({ ...baseProd, AUTO_SEED_DEMO: 'true', ISOLATED_EVAL_ENV: 'true' })
    ).toThrow(/DEMO_ACCOUNT_PASSWORD/);
    expect(() =>
      validateEnv({ ...baseProd, BOOTSTRAP_ADMIN_PASSWORD: 'Campus360@Admin2026' })
    ).toThrow(/BOOTSTRAP_ADMIN_PASSWORD/);

    const allowedEval = validateEnv({
      ...baseProd,
      AUTO_SEED_DEMO: 'true',
      ENABLE_DEMO_LOGIN_HELPER: 'true',
      ISOLATED_EVAL_ENV: 'true',
      DEMO_ACCOUNT_PASSWORD: 'UniqueIsolatedEvalPass#2026!',
    });
    expect(allowedEval.ISOLATED_EVAL_ENV).toBe(true);
    expect(allowedEval.DEMO_ACCOUNT_PASSWORD).toBe('UniqueIsolatedEvalPass#2026!');
  });

  it('never exposes SUPER_ADMIN or bootstrap password in /public/demo-config', async () => {
    const res = await request(app).get('/api/v1/public/demo-config');
    expect(res.status).toBe(200);
    const json = JSON.stringify(res.body);
    expect(json).not.toContain('SUPER_ADMIN');
    expect(json).not.toContain('Campus360@Admin2026');
    expect(json).not.toContain('Campus360@LocalDev2026!');
  });

  it('prevents ADMIN from escalating a user to SUPER_ADMIN or disabling a SUPER_ADMIN', async () => {
    const adminToken = await loginAs('campusadmin@campus360.edu', 'Campus360@Demo2026');
    const student = await User.findOne({ email: 'student@campus360.edu' });
    const superAdmin = await User.findOne({ role: 'SUPER_ADMIN' });

    const escalate = await request(app)
      .patch(`/api/v1/admin/users/${student!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'SUPER_ADMIN' });
    expect(escalate.status).toBe(403);

    const disableSA = await request(app)
      .patch(`/api/v1/admin/users/${superAdmin!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(disableSA.status).toBe(403);
  });

  it('blocks non-member student from mutating a task in another team’s private project', async () => {
    const ownerToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    const outsiderToken = await loginAs('diya.student@campus360.edu', 'Campus360@Demo2026');

    const proj = await Project.create({
      institutionId: (await Institution.findOne())!._id,
      ownerId: (await User.findOne({ email: 'student@campus360.edu' }))!._id,
      title: 'Team-Only Audit Project',
      description: 'Verifies task mutation authorization guard.',
      visibility: 'TEAM_ONLY',
      members: [{ userId: (await User.findOne({ email: 'student@campus360.edu' }))!._id, role: 'LEAD', joinedAt: new Date() }],
    });
    const task = await ProjectTask.create({
      institutionId: proj.institutionId,
      projectId: proj._id,
      title: 'Confidential task',
      status: 'TODO',
    });

    const attack = await request(app)
      .patch(`/api/v1/projects/tasks/${task._id}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ status: 'DONE' });
    expect(attack.status).toBe(403);

    const legit = await request(app)
      .patch(`/api/v1/projects/tasks/${task._id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'DONE' });
    expect(legit.status).toBe(200);
  });

  it('enforces queue privacy so students only receive their own tokens plus aggregate counts', async () => {
    const stu1Token = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    const res = await request(app).get('/api/v1/queues').set('Authorization', `Bearer ${stu1Token}`);
    expect(res.status).toBe(200);
    const stu1 = await User.findOne({ email: 'student@campus360.edu' });
    for (const token of res.body.data.tokens) {
      expect(token.userId._id.toString()).toBe(stu1!._id.toString());
    }
    expect(Array.isArray(res.body.data.summary)).toBe(true);
  });

  it('marks seeded emergency notices explicitly as DEMO_RECORD and fictional', async () => {
    const alerts = await EmergencyAlert.find({ isActive: true });
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].isDemo).toBe(true);
    expect(alerts[0].verificationStatus).toBe('DEMO_RECORD');
    expect(alerts[0].contacts[0].isFictionalDemo).toBe(true);
  });

  it('bootstrapInstitution() creates ZERO fake demo data when DB is empty', async () => {
    await Course.deleteMany({});
    await EmergencyAlert.deleteMany({});
    await User.deleteMany({});
    await Institution.deleteMany({});

    await bootstrapInstitution();

    expect(await Institution.countDocuments()).toBe(1);
    expect(await User.countDocuments()).toBe(1);
    expect(await User.countDocuments({ role: 'SUPER_ADMIN' })).toBe(1);
    expect(await Course.countDocuments()).toBe(0);
    expect(await EmergencyAlert.countDocuments()).toBe(0);
  });
});
