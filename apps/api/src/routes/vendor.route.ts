import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const vendorRouter = Router();

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(150),
  tagline: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10).max(2000),
  city: z.string().trim().min(2).max(100),
  logoInitials: z.string().trim().min(1).max(5),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(7).max(30),
});

function slugify(value: string) {
  const slug = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'vendor'}-${crypto.randomUUID().slice(0, 8)}`;
}

vendorRouter.post(
  '/applications',
  requireAuth,
  requireRole('CUSTOMER', 'VENDOR'),
  validateRequest(applicationSchema),
  async (req, res, next) => {
    try {
      const existing = await prisma.vendor.findUnique({ where: { ownerId: req.auth!.userId } });
      if (existing) {
        next(new ApiError(409, 'VENDOR_APPLICATION_EXISTS', 'A vendor application already exists.'));
        return;
      }

      const input = res.locals.validatedRequest as z.infer<typeof applicationSchema>;
      const vendor = await prisma.vendor.create({
        data: {
          ownerId: req.auth!.userId,
          slug: slugify(input.name),
          name: input.name,
          tagline: input.tagline,
          description: input.description,
          city: input.city,
          logoInitials: input.logoInitials,
          email: input.email,
          phone: input.phone,
          status: 'PENDING_APPROVAL',
        },
      });
      res.status(201).json({
        data: {
          id: vendor.id,
          name: vendor.name,
          status: vendor.status,
          createdAt: vendor.createdAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

vendorRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerId: req.auth!.userId } });
    if (!vendor) {
      next(new ApiError(404, 'VENDOR_NOT_FOUND', 'No vendor application exists for this account.'));
      return;
    }
    if (vendor.status !== 'ACTIVE' || req.auth!.role !== 'VENDOR') {
      next(new ApiError(403, 'VENDOR_NOT_APPROVED', 'This vendor account is not approved.'));
      return;
    }
    res.json({
      data: {
        id: vendor.id,
        slug: vendor.slug,
        name: vendor.name,
        status: vendor.status,
      },
    });
  } catch (error) {
    next(error);
  }
});
