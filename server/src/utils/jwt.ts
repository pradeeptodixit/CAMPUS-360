import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AuthPayload } from '../types/index.js';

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

export const signRefreshToken = (payload: AuthPayload): string => {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: '30d',
    issuer: 'campus360',
    audience: 'campus360-refresh',
  });
};

export const verifyRefreshToken = (token: string): AuthPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'campus360',
    audience: 'campus360-refresh',
  }) as AuthPayload;
};
