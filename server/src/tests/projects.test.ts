import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Collaborative Project Studio & Security Isolation', () => {
  let student1Token = '';
  let student2Token = '';
  let privateProjectId = '';

  beforeAll(async () => {
    await setupTestDb();
    student1Token = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    student2Token = await loginAs('diya.student@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('blocks unauthorized users from reading or joining private TEAM_ONLY projects', async () => {
    const created = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Private Research Prototype',
        description: 'Strictly team-only workspace verifying authorization checks.',
        category: 'Research',
        visibility: 'TEAM_ONLY',
        requiredSkills: ['TypeScript'],
      });
    expect(created.status).toBe(201);
    privateProjectId = created.body.data._id;

    const readAttempt = await request(app)
      .get(`/api/v1/projects/${privateProjectId}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(readAttempt.status).toBe(403);

    const joinAttempt = await request(app)
      .post(`/api/v1/projects/${privateProjectId}/join`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(joinAttempt.status).toBe(403);
  });

  it('recomputes project progressPercent when tasks transition to DONE', async () => {
    const taskRes = await request(app)
      .post(`/api/v1/projects/${privateProjectId}/tasks`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ title: 'Write architecture notes', priority: 'HIGH' });
    expect(taskRes.status).toBe(201);

    const doneRes = await request(app)
      .patch(`/api/v1/projects/tasks/${taskRes.body.data._id}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ status: 'DONE' });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.data.progressPercent).toBe(100);
  });
});
