import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Events Capacity, Waitlist, QR Check-In & Certificates', () => {
  let studentToken = '';
  let student2Token = '';
  let facultyToken = '';
  let eventId = '';
  let qrCode = '';

  beforeAll(async () => {
    await setupTestDb();
    studentToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    student2Token = await loginAs('diya.student@campus360.edu', 'Campus360@Demo2026');
    facultyToken = await loginAs('faculty@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('enforces single-seat capacity and waitlists subsequent registrants atomically', async () => {
    const createRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        title: 'Exclusive Systems Lab (1 Seat)',
        description: 'Testing atomic capacity reservation and waitlist overflow.',
        category: 'Workshop',
        venue: 'Lab R-1',
        startDate: new Date(Date.now() + 3 * 86400000).toISOString(),
        endDate: new Date(Date.now() + 4 * 86400000).toISOString(),
        registrationDeadline: new Date(Date.now() + 2 * 86400000).toISOString(),
        capacity: 1,
        creditPoints: 30,
        issueCertificate: true,
      });
    expect(createRes.status).toBe(201);
    eventId = createRes.body.data._id;
    qrCode = createRes.body.data.qrCheckInCode;

    const r1 = await request(app)
      .post(`/api/v1/events/${eventId}/register`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(r1.status).toBe(201);
    expect(r1.body.data.status).toBe('REGISTERED');

    const r2 = await request(app)
      .post(`/api/v1/events/${eventId}/register`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(r2.status).toBe(201);
    expect(r2.body.data.status).toBe('WAITLISTED');
  });

  it('rejects invalid QR code and issues certificate on valid check-in', async () => {
    const badQr = await request(app)
      .post(`/api/v1/events/${eventId}/check-in`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ qrCode: 'INVALID-CODE' });
    expect(badQr.status).toBe(400);

    const ok = await request(app)
      .post(`/api/v1/events/${eventId}/check-in`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ qrCode });
    expect(ok.status).toBe(200);
    expect(ok.body.data.certificate.verificationCode).toBeTruthy();

    const verify = await request(app).get(
      `/api/v1/certificates/verify/${ok.body.data.certificate.verificationCode}`
    );
    expect(verify.status).toBe(200);
    expect(verify.body.data.verified).toBe(true);
  });
});
