import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb } from './setup.js';
import { RefreshSession, User } from '../models/index.js';
import { hashToken, signRefreshToken } from '../utils/jwt.js';

const extractCookie = (res: request.Response, name: string): string => {
  const cookies = (res.headers['set-cookie'] as unknown as string[] | undefined) || [];
  const found = cookies.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0] : '';
};

describe('Refresh-Token Rotation, Revocation & Reuse Detection', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('issues HttpOnly refresh cookie without exposing refreshToken in JSON body and rotates on refresh', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'student@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.refreshToken).toBeUndefined();
    expect(loginRes.body.data.token).toBeTruthy();

    const rawSetCookies = (loginRes.headers['set-cookie'] as unknown as string[]) || [];
    const refreshHeader = rawSetCookies.find((c) => c.startsWith('campus360_refresh='));
    expect(refreshHeader).toContain('HttpOnly');

    const cookie1 = extractCookie(loginRes, 'campus360_refresh');
    expect(cookie1).toBeTruthy();

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshToken).toBeUndefined();
    expect(refreshRes.body.data.token).toBeTruthy();

    const cookie2 = extractCookie(refreshRes, 'campus360_refresh');
    expect(cookie2).toBeTruthy();
    expect(cookie2).not.toBe(cookie1);
  });

  it('detects refresh-token reuse and revokes the entire session family', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'faculty@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    const cookie1 = extractCookie(loginRes, 'campus360_refresh');

    const rotRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(rotRes.status).toBe(200);
    const cookie2 = extractCookie(rotRes, 'campus360_refresh');

    // Attacker replays old rotated token cookie1
    const reuseAttempt = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(reuseAttempt.status).toBe(401);

    // Entire family must now be revoked, so even cookie2 is rejected
    const afterReuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie2]);
    expect(afterReuse.status).toBe(401);
  });

  it('invalidates the active refresh session server-side on logout', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'diya.student@campus360.edu',
      password: 'Campus360@Demo2026',
    });
    const cookie = extractCookie(loginRes, 'campus360_refresh');

    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', [cookie]);
    expect(logoutRes.status).toBe(200);

    // Presenting the saved refresh cookie after logout must fail
    const postLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie]);
    expect(postLogout.status).toBe(401);
  });

  it('rejects expired and invalid refresh tokens', async () => {
    const invalidRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', ['campus360_refresh=not-a-valid-jwt']);
    expect(invalidRes.status).toBe(401);

    const user = await User.findOne({ email: 'student@campus360.edu' });
    const expired = signRefreshToken(
      {
        userId: user!._id.toString(),
        institutionId: user!.institutionId.toString(),
        role: user!.role,
        email: user!.email,
      },
      { expiresIn: '1ms' }
    );
    await RefreshSession.create({
      userId: user!._id,
      institutionId: user!.institutionId,
      jti: expired.jti,
      familyId: expired.familyId,
      tokenHash: hashToken(expired.token),
      expiresAt: new Date(Date.now() - 1000),
    });

    await new Promise((r) => setTimeout(r, 20));
    const expRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`campus360_refresh=${expired.token}`]);
    expect(expRes.status).toBe(401);
  });
});
