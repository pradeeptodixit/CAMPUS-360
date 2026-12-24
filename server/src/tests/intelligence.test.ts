import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Intelligence Transparency & Privacy Threshold Enforcement', () => {
  let studentToken = '';
  let adminToken = '';

  beforeAll(async () => {
    await setupTestDb();
    studentToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    adminToken = await loginAs('campusadmin@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('includes supportive non-punitive disclaimer and explanations in Success Radar', async () => {
    const res = await request(app)
      .get('/api/v1/intelligence/radar')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.disclaimer).toContain('Not an automated grade');
    for (const ind of res.body.data.indicators) {
      expect(ind.explanation.length).toBeGreaterThan(10);
    }
  });

  it('suppresses small-cohort member counts in Campus Pulse analytics', async () => {
    const res = await request(app)
      .get('/api/v1/intelligence/pulse')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const suppressedDept = res.body.data.departmentActivity.find((d: { suppressed: boolean }) => d.suppressed);
    expect(suppressedDept).toBeTruthy();
    expect(suppressedDept.members).toBeNull();
  });

  it('returns transparent recommendation reasons in Opportunity Engine', async () => {
    const res = await request(app)
      .get('/api/v1/intelligence/opportunities')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.transparencyNote).toContain('deterministic matching');
  });
});
