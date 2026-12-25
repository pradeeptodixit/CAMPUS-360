import crypto from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AuthPayload } from '../types/index.js';

export interface RefreshTokenPayload extends AuthPayload {
  jti: string;
  familyId: string;
}

export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const hashToken = (rawToken: string): string =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export const signAccessToken = (payload: AuthPayload): string => {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'campus360',
    audience: 'campus360-users',
  });
};

export const verifyAccessToken = (token: string): AuthPayload => {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: 'campus360',
    audience: 'campus360-users',
  }) as AuthPayload;
};

export const signRefreshToken = (
  payload: AuthPayload,
  options?: { familyId?: string; jti?: string; expiresIn?: SignOptions['expiresIn'] }
): { token: string; jti: string; familyId: string; expiresAt: Date } => {
  const jti = options?.jti || crypto.randomUUID();
  const familyId = options?.familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const token = jwt.sign(
    { ...payload, jti, familyId },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: (options?.expiresIn || '30d') as SignOptions['expiresIn'],
      issuer: 'campus360',
      audience: 'campus360-refresh',
    }
  );

  return { token, jti, familyId, expiresAt };
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'campus360',
    audience: 'campus360-refresh',
  }) as Partial<RefreshTokenPayload>;

  if (!decoded.userId || !decoded.jti || !decoded.familyId) {
    throw new Error('Malformed refresh token claims');
  }
  return decoded as RefreshTokenPayload;
};
