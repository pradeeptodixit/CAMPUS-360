import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Academic Intelligence Hub — Courses, Assignments & Grading', () => {
  let studentToken = '';
  let facultyToken = '';
  let assignmentId = '';
  let submissionId = '';

  beforeAll(async () => {
    await setupTestDb();
    studentToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    facultyToken = await loginAs('faculty@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('lists courses with faculty and enrollment metadata', async () => {
    const res = await request(app)
      .get('/api/v1/courses')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(4);
  });

  it('allows faculty to publish an assignment and student to submit it', async () => {
    const courses = await request(app).get('/api/v1/courses').set('Authorization', `Bearer ${facultyToken}`);
    const courseId = courses.body.data[0]._id;

    const asn = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        courseId,
        title: 'API Security Threat Modeling Memo',
        description: 'Document top 5 threats and implemented mitigations.',
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        maxScore: 50,
      });
    expect(asn.status).toBe(201);
    assignmentId = asn.body.data._id;

    const sub = await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ content: 'Submitted full threat model covering JWT, RBAC, NoSQL injection, CORS, and rate limiting.' });
    expect(sub.status).toBe(201);
    submissionId = sub.body.data._id;
  });

  it('prevents students from listing all submissions or self-grading', async () => {
    const listRes = await request(app)
      .get(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(listRes.status).toBe(403);

    const gradeRes = await request(app)
      .patch(`/api/v1/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ score: 50 });
    expect(gradeRes.status).toBe(403);
  });

  it('rejects score above maxScore and persists valid faculty grade', async () => {
    const invalid = await request(app)
      .patch(`/api/v1/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ score: 999 });
    expect(invalid.status).toBe(400);

    const valid = await request(app)
      .patch(`/api/v1/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ score: 48, feedback: 'Thorough and practical threat analysis.' });
    expect(valid.status).toBe(200);
    expect(valid.body.data.status).toBe('GRADED');
    expect(valid.body.data.score).toBe(48);
  });
});
