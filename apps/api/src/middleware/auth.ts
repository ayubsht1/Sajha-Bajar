import type { RequestHandler } from 'express';
import type { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from './api-error.js';
import { verifyAccessToken } from '../lib/auth-tokens.js';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  try {
    const payload = verifyAccessToken(authorization.slice(7));
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, status: true },
    });
    const session = await prisma.authSession.findUnique({
      where: { id: payload.sessionId },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    if (!user) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'The authenticated user no longer exists.'));
      return;
    }
    if (
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      next(new ApiError(401, 'SESSION_REVOKED', 'The authentication session is no longer active.'));
      return;
    }
    if (user.status !== 'ACTIVE') {
      next(new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.'));
      return;
    }
    req.auth = { userId: user.id, role: user.role, status: user.status };
    next();
  } catch (error) {
    if (error instanceof Error && error.name === 'TokenExpiredError') {
      next(new ApiError(401, 'ACCESS_TOKEN_EXPIRED', 'The access token has expired.'));
      return;
    }
    if (
      error instanceof Error &&
      (error.name === 'JsonWebTokenError' || error.message === 'INVALID_ACCESS_TOKEN')
    ) {
      next(new ApiError(401, 'INVALID_ACCESS_TOKEN', 'The access token is invalid.'));
      return;
    }
    next(error);
  }
};

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }
    if (!roles.includes(req.auth.role)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export function requireOwnerOrAdmin(userIdParam = 'userId'): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }
    if (req.auth.role !== 'ADMIN' && req.auth.userId !== req.params[userIdParam]) {
      next(new ApiError(403, 'FORBIDDEN', 'You cannot access another user account.'));
      return;
    }
    next();
  };
}
