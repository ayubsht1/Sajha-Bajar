import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireOwnerOrAdmin } from '../middleware/auth.js';

export const accountRouter = Router();

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one profile field is required.');

const addressSchema = z.object({
  label: z.string().trim().min(1).max(100),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30),
  province: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  streetAddress: z.string().trim().min(5).max(300),
  postalCode: z.string().trim().max(20).optional(),
  isDefault: z.boolean().optional(),
});

const addressUpdateSchema = addressSchema.partial();
const addressIdSchema = z.object({ addressId: z.string().uuid() });

function publicUser(user: { id: string; name: string; email: string; phone: string; role: 'CUSTOMER' | 'VENDOR' | 'ADMIN'; status: 'ACTIVE' | 'SUSPENDED' }) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, status: user.status };
}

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

    accountRouter.patch('/me', requireAuth, async (req, res, next) => {
      const parsed = profileSchema.safeParse(req.body);
      if (!parsed.success) {
        next(new ApiError(400, 'VALIDATION_ERROR', 'Profile validation failed.'));
        return;
      }
      try {
        const user = await prisma.user.update({
          where: { id: req.auth!.userId },
          data: parsed.data,
        });
        res.json({ data: publicUser(user) });
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
          next(new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.'));
          return;
        }
        next(error);
      }
    });

    accountRouter.get('/addresses', requireAuth, async (req, res, next) => {
      try {
        const addresses = await prisma.address.findMany({
          where: { userId: req.auth!.userId },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        });
        res.json({ data: addresses });
      } catch (error) {
        next(error);
      }
    });

    accountRouter.post('/addresses', requireAuth, async (req, res, next) => {
      const parsed = addressSchema.safeParse(req.body);
      if (!parsed.success) {
        next(new ApiError(400, 'VALIDATION_ERROR', 'Address validation failed.'));
        return;
      }
      try {
        const address = await prisma.$transaction(async (tx) => {
          if (parsed.data.isDefault) {
            await tx.address.updateMany({ where: { userId: req.auth!.userId }, data: { isDefault: false } });
          }
          return tx.address.create({ data: { ...parsed.data, userId: req.auth!.userId } });
        });
        res.status(201).json({ data: address });
      } catch (error) {
        next(error);
      }
    });

    accountRouter.patch('/addresses/:addressId', requireAuth, async (req, res, next) => {
      const params = addressIdSchema.safeParse(req.params);
      const parsed = addressUpdateSchema.safeParse(req.body);
      if (!params.success || !parsed.success) {
        next(new ApiError(400, 'VALIDATION_ERROR', 'Address validation failed.'));
        return;
      }
      try {
        const address = await prisma.$transaction(async (tx) => {
          const existing = await tx.address.findFirst({ where: { id: params.data.addressId, userId: req.auth!.userId } });
          if (!existing) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
          if (parsed.data.isDefault) {
            await tx.address.updateMany({ where: { userId: req.auth!.userId }, data: { isDefault: false } });
          }
          return tx.address.update({ where: { id: existing.id }, data: parsed.data });
        });
        res.json({ data: address });
      } catch (error) {
        next(error);
      }
    });

    accountRouter.delete('/addresses/:addressId', requireAuth, async (req, res, next) => {
      const params = addressIdSchema.safeParse(req.params);
      if (!params.success) {
        next(new ApiError(400, 'VALIDATION_ERROR', 'A valid address id is required.'));
        return;
      }
      try {
        const removed = await prisma.address.deleteMany({ where: { id: params.data.addressId, userId: req.auth!.userId } });
        if (removed.count === 0) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
        res.status(204).send();
      } catch (error) {
        next(error);
      }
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
