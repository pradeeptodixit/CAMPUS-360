import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';
import { Institution, Department, User } from '../models/index.js';
import bcrypt from 'bcryptjs';

describe('Multi-Institution Tenant Isolation & Security Defenses', () => {
  let tokenA = '';
  let tokenB = '';
  let deptACode = '';

  beforeAll(async () => {
    await setupTestDb();
    tokenA = await loginAs('campusadmin@campus360.edu', 'Campus360@Demo2026');

    // Create isolated second institution
    const instB = await Institution.create({
      name: 'Second Isolated University',
      code: 'SIU',
    });
    const deptB = await Department.create({
      institutionId: instB._id,
      name: 'Mechanical Engineering',
      code: 'MECH',
    });
    await User.create({
      institutionId: instB._id,
      departmentId: deptB._id,
      fullName: 'Isolated Admin',
      email: 'admin@siu.edu',
      passwordHash: await bcrypt.hash('StrongPass@2026', 10),
      institutionalId: 'SIU-ADM-01',
      role: 'ADMIN',
    });

    tokenB = await loginAs('admin@siu.edu', 'StrongPass@2026');
    const deptsA = await request(app).get('/api/v1/departments').set('Authorization', `Bearer ${tokenA}`);
    deptACode = deptsA.body.data[0].code;
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('prevents Institution B admin from viewing Institution A departments, users, or tickets', async () => {
    const deptsB = await request(app).get('/api/v1/departments').set('Authorization', `Bearer ${tokenB}`);
    expect(deptsB.status).toBe(200);
    expect(deptsB.body.data.every((d: { code: string }) => d.code !== deptACode)).toBe(true);

    const usersB = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${tokenB}`);
    expect(usersB.status).toBe(200);
    expect(usersB.body.data.length).toBe(1);
    expect(usersB.body.data[0].email).toBe('admin@siu.edu');

    const ticketsB = await request(app).get('/api/v1/tickets').set('Authorization', `Bearer ${tokenB}`);
    expect(ticketsB.status).toBe(200);
    expect(ticketsB.body.data.length).toBe(0);
  });

  it('defensively sanitizes MongoDB operator payloads in login endpoint', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: { $ne: null },
      password: { $ne: null },
    });
    expect(res.status).toBe(400);
  });
});
