import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyRefreshToken,
} from '../lib/auth-tokens.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  phone: z.string().trim().min(7).max(30),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

function refreshCookieOptions() {
  const secure = env.COOKIE_SECURE === undefined
    ? env.NODE_ENV === 'production'
    : env.COOKIE_SECURE === 'true';
  return {
    httpOnly: true,
    secure,
    sameSite: (env.COOKIE_SAME_SITE ?? (env.NODE_ENV === 'production' ? 'none' : 'lax')) as 'lax' | 'strict' | 'none',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_SECONDS * 1000,
  };
}

function clearRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE === 'true' || (env.COOKIE_SECURE === undefined && env.NODE_ENV === 'production'),
    sameSite: (env.COOKIE_SAME_SITE ?? (env.NODE_ENV === 'production' ? 'none' : 'lax')) as 'lax' | 'strict' | 'none',
    path: '/api/v1/auth',
  };
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

authRouter.post('/register', validateRequest(registerSchema), async (req, res, next) => {
  try {
    const input = res.locals.validatedRequest as z.infer<typeof registerSchema>;
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone,
          role: 'CUSTOMER',
          status: 'ACTIVE',
        },
      });
      res.status(201).json({ data: publicUser(user) });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        next(new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.'));
        return;
      }
      next(error);
    }
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', validateRequest(loginSchema), async (req, res, next) => {
  try {
    const input = res.locals.validatedRequest as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      next(new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.'));
      return;
    }
    if (user.status !== 'ACTIVE') {
      next(new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.'));
      return;
    }

    const session = await prisma.authSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(crypto.randomUUID()),
        expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_SECONDS * 1000),
      },
    });
    const refreshToken = createRefreshToken(user.id, session.id);
    await prisma.authSession.update({
      where: { id: session.id },
      data: { tokenHash: hashToken(refreshToken) },
    });

    res.cookie('refreshToken', refreshToken, refreshCookieOptions());
    res.json({
      data: {
        user: publicUser(user),
        accessToken: createAccessToken(user.id, user.role, session.id),
        expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (!refreshToken) {
      next(new ApiError(401, 'REFRESH_TOKEN_MISSING', 'A refresh token is required.'));
      return;
    }

    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = hashToken(refreshToken);
    const existing = await prisma.authSession.findUnique({ where: { tokenHash } });
    if (
      !existing ||
      existing.id !== payload.sessionId ||
      existing.userId !== payload.sub ||
      existing.revokedAt ||
      existing.expiresAt <= new Date()
    ) {
      next(new ApiError(401, 'REFRESH_TOKEN_REVOKED', 'The refresh token is invalid or revoked.'));
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.authSession.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
      const user = await tx.user.findUnique({ where: { id: existing.userId } });
      if (!user || user.status !== 'ACTIVE') return { user: null };

      const replacement = await tx.authSession.create({
        data: {
          userId: existing.userId,
          tokenHash: hashToken(crypto.randomUUID()),
          expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_SECONDS * 1000),
        },
      });

      const replacementRefreshToken = createRefreshToken(user.id, replacement.id);
      await tx.authSession.update({
        where: { id: replacement.id },
        data: { tokenHash: hashToken(replacementRefreshToken) },
      });
      return { replacement, user, replacementRefreshToken };
    });

    if (!result.user) {
      res.clearCookie('refreshToken', clearRefreshCookieOptions());
      next(new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended or unavailable.'));
      return;
    }

    res.cookie('refreshToken', result.replacementRefreshToken, refreshCookieOptions());
    res.json({
      data: {
        user: publicUser(result.user),
        accessToken: createAccessToken(result.user.id, result.user.role, result.replacement.id),
        expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TokenExpiredError') {
      next(new ApiError(401, 'REFRESH_TOKEN_EXPIRED', 'The refresh token has expired.'));
      return;
    }
    if (error instanceof Error && error.name === 'JsonWebTokenError') {
      next(new ApiError(401, 'INVALID_REFRESH_TOKEN', 'The refresh token is invalid.'));
      return;
    }
    next(error);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (refreshToken) {
      await prisma.authSession.updateMany({
        where: { tokenHash: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.clearCookie('refreshToken', clearRefreshCookieOptions());
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user) {
      next(new ApiError(404, 'USER_NOT_FOUND', 'User not found.'));
      return;
    }
    res.json({ data: publicUser(user) });
  } catch (error) {
    next(error);
  }
});
