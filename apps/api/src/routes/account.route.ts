import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireOwnerOrAdmin } from '../middleware/auth.js';

export const accountRouter = Router();

accountRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user) {
      next(new ApiError(404, 'USER_NOT_FOUND', 'User not found.'));
      return;
    }
    res.json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
      },
    });
  } catch (error) {
    next(error);
  }
});

accountRouter.get('/:userId', requireAuth, requireOwnerOrAdmin('userId'), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
      },
    });
    if (!user) {
      next(new ApiError(404, 'USER_NOT_FOUND', 'User not found.'));
      return;
    }
    res.json({ data: user });
  } catch (error) {
    next(error);
  }
});
