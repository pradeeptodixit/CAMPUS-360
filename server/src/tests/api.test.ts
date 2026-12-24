import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb } from './setup.js';

describe('CAMPUS360 Core API, Auth, RBAC & Workflows', () => {
  let studentToken = '';
  let facultyToken = '';
  let adminToken = '';

  beforeAll(async () => {
    await setupTestDb();
    const sRes = await request(app).post('/api/v1/auth/login').send({
      email: 'student@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    studentToken = sRes.body.data.token;

    const fRes = await request(app).post('/api/v1/auth/login').send({
      email: 'faculty@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    facultyToken = fRes.body.data.token;

    const aRes = await request(app).post('/api/v1/auth/login').send({
      email: 'campusadmin@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    adminToken = aRes.body.data.token;
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('serves live health status with creator attribution', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
    expect(res.body.creator).toBe('Pradeepto Dixit');
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/v1/dashboard');
    expect(res.status).toBe(401);
  });

  it('enforces STUDENT-only role on public registration even if ADMIN is requested', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test Privilege Escalation',
      email: 'escalate@campus360.edu',
      password: 'StrongPassword@123',
      role: 'SUPER_ADMIN',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('STUDENT');
  });

  it('prevents students from accessing admin audit logs', async () => {
    const res = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('allows admins to retrieve audit logs', async () => {
    const res = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('returns role-tailored dashboard data from MongoDB', async () => {
    const stu = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${studentToken}`);
    expect(stu.status).toBe(200);
    expect(stu.body.data.role).toBe('STUDENT');
    expect(stu.body.data.stats.enrolledCourses).toBeGreaterThan(0);

    const fac = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${facultyToken}`);
    expect(fac.status).toBe(200);
    expect(fac.body.data.role).toBe('FACULTY');
  });

  it('detects timetable scheduling conflicts deterministically and suggests alternatives', async () => {
    const scheds = await request(app).get('/api/v1/schedules').set('Authorization', `Bearer ${facultyToken}`);
    const existing = scheds.body.data[0];

    const res = await request(app)
      .post('/api/v1/schedules/check-conflicts')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: existing.departmentId._id,
        roomId: existing.roomId._id,
        facultyId: existing.facultyId._id,
        dayOfWeek: existing.dayOfWeek,
        startMinutes: existing.startMinutes,
        endMinutes: existing.endMinutes,
        semester: existing.semester,
        section: existing.section,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.conflicts.length).toBeGreaterThan(0);
    expect(res.body.data.suggestions.length).toBeGreaterThan(0);
  });

  it('prevents duplicate event registration and enforces certificate public verification', async () => {
    const evs = await request(app).get('/api/v1/events').set('Authorization', `Bearer ${studentToken}`);
    const workshop = evs.body.data.find((e: { category: string }) => e.category === 'Workshop');

    const first = await request(app)
      .post(`/api/v1/events/${workshop._id}/register`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post(`/api/v1/events/${workshop._id}/register`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(dup.status).toBe(409);

    const verify = await request(app).get('/api/v1/certificates/verify/C360-2026-AITS-8841');
    expect(verify.status).toBe(200);
    expect(verify.body.data.verified).toBe(true);
  });

  it('returns explainable Success Radar and Campus Pulse analytics', async () => {
    const radar = await request(app)
      .get('/api/v1/intelligence/radar')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(radar.status).toBe(200);
    expect(radar.body.data.indicators.length).toBeGreaterThan(0);

    const pulse = await request(app)
      .get('/api/v1/intelligence/pulse')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pulse.status).toBe(200);
    expect(pulse.body.data.privacyNote).toContain('minimum cohort threshold');
  });

  it('grounds Knowledge Assistant strictly on verified institutional docs', async () => {
    const grounded = await request(app)
      .post('/api/v1/knowledge/ask')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ question: 'What is the attendance regulation?' });
    expect(grounded.status).toBe(200);
    expect(grounded.body.data.grounded).toBe(true);

    const unknown = await request(app)
      .post('/api/v1/knowledge/ask')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ question: 'Zebra quantum submarine policy?' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.grounded).toBe(false);
  });

  it('supports Smart Helpdesk ticket creation and prevents student self-resolution', async () => {
    const created = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Lab chair adjustment needed',
        description: 'Workstation 12 chair hydraulic is broken.',
        category: 'LABORATORY',
        priority: 'LOW',
        locationLabel: 'R-LAB1',
      });
    expect(created.status).toBe(201);

    const forbiddenAttempt = await request(app)
      .patch(`/api/v1/tickets/${created.body.data._id}/status`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'RESOLVED' });
    expect(forbiddenAttempt.status).toBe(403);
  });

  it('prevents users from self-verifying skills in Skill Passport', async () => {
    const res = await request(app)
      .post('/api/v1/passport/skills')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        name: 'Rust Systems',
        category: 'TECHNICAL',
        proficiency: 'BEGINNER',
        verificationStatus: 'VERIFIED',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.verificationStatus).toBe('SELF_REPORTED');
  });

  it('executes permission-aware global search', async () => {
    const res = await request(app)
      .get('/api/v1/search?q=MongoDB')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.resources.length).toBeGreaterThan(0);
  });
});
