import crypto from 'node:crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  sessionId: string;
  role: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  type: 'access';
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string;
  sessionId: string;
  type: 'refresh';
}

export function createAccessToken(
  userId: string,
  role: AccessTokenPayload['role'],
  sessionId: string
) {
  return jwt.sign(
    { sub: userId, sessionId, role, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL_SECONDS }
  );
}

export function createRefreshToken(userId: string, sessionId: string) {
  return jwt.sign(
    { sub: userId, sessionId, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.REFRESH_TOKEN_TTL_SECONDS }
  );
}

export function verifyAccessToken(token: string) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (typeof payload === 'string' || payload.type !== 'access') {
    throw new Error('INVALID_ACCESS_TOKEN');
  }
  return payload as AccessTokenPayload;
}

export function verifyRefreshToken(token: string) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (typeof payload === 'string' || payload.type !== 'refresh') {
    throw new Error('INVALID_REFRESH_TOKEN');
  }
  return payload as RefreshTokenPayload;
}

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
