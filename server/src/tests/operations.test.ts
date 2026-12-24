import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Campus Operations — Wallet, Queues, Rooms, Feedback & Emergency', () => {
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

  it('redeems non-financial campus wallet credits and blocks overdraft', async () => {
    const before = await request(app).get('/api/v1/wallet').set('Authorization', `Bearer ${studentToken}`);
    expect(before.status).toBe(200);
    const bal = before.body.data.balance;

    const tooMuch = await request(app)
      .post('/api/v1/wallet/redeem')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ rewardLabel: 'Too Expensive Perk', points: bal + 1000 });
    expect(tooMuch.status).toBe(400);

    const ok = await request(app)
      .post('/api/v1/wallet/redeem')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ rewardLabel: 'Library Pod Voucher', points: 25 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.balance).toBe(bal - 25);
  });

  it('books and cancels a service queue token with wait estimate', async () => {
    const created = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ serviceName: 'IT Support', purpose: 'Laptop Wi-Fi setup' });
    expect(created.status).toBe(201);
    expect(created.body.data.estimatedWaitMinutes).toBeGreaterThan(0);

    const cancel = await request(app)
      .patch(`/api/v1/queues/${created.body.data._id}/status`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'CANCELLED' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');
  });

  it('returns Campus Digital Twin mapped rooms', async () => {
    const res = await request(app).get('/api/v1/rooms').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(5);
    expect(typeof res.body.data[0].latitude).toBe('number');
  });

  it('supports Feedback duplicate-vote toggle and Emergency acknowledgment', async () => {
    const idea = await request(app)
      .post('/api/v1/feedback')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Add shaded bicycle racks near Turing Block',
        description: 'Encourages sustainable student commuting during summer.',
        category: 'INFRASTRUCTURE',
      });
    expect(idea.status).toBe(201);

    const unvote = await request(app)
      .post(`/api/v1/feedback/${idea.body.data._id}/vote`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(unvote.body.data.votes).toBe(0);

    const alertRes = await request(app)
      .post('/api/v1/emergency')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Scheduled Power Check',
        message: 'Backup generator test on Saturday.',
        severity: 'INFO',
        instructions: ['No action required'],
        contacts: [],
      });
    expect(alertRes.status).toBe(201);

    const ack = await request(app)
      .post(`/api/v1/emergency/${alertRes.body.data._id}/acknowledge`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(ack.status).toBe(200);
    expect(ack.body.data.acknowledged).toBe(true);
  });
});
