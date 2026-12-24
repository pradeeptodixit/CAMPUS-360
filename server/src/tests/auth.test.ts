import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Authentication, Profile & Privacy Export', () => {
  let studentToken = '';

  beforeAll(async () => {
    await setupTestDb();
    studentToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('rejects invalid password login with 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'student@campus360.edu',
      password: 'WrongPassword!',
    });
    expect(res.status).toBe(401);
  });

  it('never leaks passwordHash in authenticated profile responses', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it('updates privacy and accessibility preferences persistently', async () => {
    const res = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        headline: 'Verified Full-Stack Learner',
        accessibilityPreferences: { language: 'hi', highContrast: true, fontScale: 1.1, reducedMotion: true },
        privacySettings: { showEmailPublic: false, profilePublic: true },
      });
    expect(res.status).toBe(200);
    expect(res.body.data.accessibilityPreferences.language).toBe('hi');
    expect(res.body.data.headline).toBe('Verified Full-Stack Learner');
  });

  it('exports personal data JSON with CAMPUS360 creator attribution', async () => {
    const res = await request(app)
      .get('/api/v1/privacy/export')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.product).toContain('Pradeepto Dixit');
    expect(res.body.data.profile.email).toBe('student@campus360.edu');
  });
});
