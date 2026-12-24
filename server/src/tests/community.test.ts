import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Campus Community Q&A, Upvotes, Replies & Moderation', () => {
  let studentToken = '';
  let adminToken = '';
  let discussionId = '';

  beforeAll(async () => {
    await setupTestDb();
    studentToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    adminToken = await loginAs('campusadmin@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('creates a discussion, toggles upvote, posts reply, and supports moderation', async () => {
    const created = await request(app)
      .post('/api/v1/discussions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'How to profile MongoDB aggregation stages?',
        content: 'Sharing tips for using explain(executionStats) effectively.',
        category: 'Programming',
        type: 'QUESTION',
      });
    expect(created.status).toBe(201);
    discussionId = created.body.data._id;

    const up1 = await request(app)
      .post(`/api/v1/discussions/${discussionId}/upvote`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(up1.body.data.upvotes).toBe(1);

    const up2 = await request(app)
      .post(`/api/v1/discussions/${discussionId}/upvote`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(up2.body.data.upvotes).toBe(0);

    const reply = await request(app)
      .post(`/api/v1/discussions/${discussionId}/comments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ content: 'Pass { executionStats: true } to aggregate explain().', isAnswer: true });
    expect(reply.status).toBe(201);
    expect(reply.body.data.isAnswer).toBe(true);

    const denyMod = await request(app)
      .patch(`/api/v1/discussions/${discussionId}/moderate`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ moderationStatus: 'HIDDEN' });
    expect(denyMod.status).toBe(403);

    const mod = await request(app)
      .patch(`/api/v1/discussions/${discussionId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'ACTIVE', isPinned: true });
    expect(mod.status).toBe(200);
    expect(mod.body.data.isPinned).toBe(true);
  });
});
