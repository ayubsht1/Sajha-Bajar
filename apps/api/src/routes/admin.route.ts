import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const adminRouter = Router();

const vendorListSchema = z.object({
  status: z.enum(['ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED']).optional(),
});

const vendorIdSchema = z.object({
  vendorId: z.string().uuid(),
});

adminRouter.get(
  '/vendors',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorListSchema, 'query'),
  async (req, res, next) => {
    try {
      const query = res.locals.validatedRequest as z.infer<typeof vendorListSchema>;
      const vendors = await prisma.vendor.findMany({
        where: query.status ? { status: query.status } : undefined,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          ownerId: true,
          name: true,
          email: true,
          status: true,
          createdAt: true,
        },
      });
      res.json({ data: vendors });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.post(
  '/vendors/:vendorId/approve',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorIdSchema, 'params'),
  async (req, res, next) => {
    try {
      const { vendorId } = res.locals.validatedRequest as z.infer<typeof vendorIdSchema>;
      const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) {
        next(new ApiError(404, 'VENDOR_NOT_FOUND', 'Vendor not found.'));
        return;
      }
      if (vendor.status === 'ACTIVE') {
        next(new ApiError(409, 'VENDOR_ALREADY_APPROVED', 'This vendor is already approved.'));
        return;
      }

      const approved = await prisma.$transaction(async (tx) => {
        const updatedVendor = await tx.vendor.update({
          where: { id: vendor.id },
          data: { status: 'ACTIVE' },
        });
        await tx.user.update({
          where: { id: vendor.ownerId },
          data: { role: 'VENDOR' },
        });
        await tx.auditLog.create({
          data: {
            actorId: req.auth!.userId,
            action: 'VENDOR_APPROVED',
            entityType: 'Vendor',
            entityId: vendor.id,
            details: { previousStatus: vendor.status, newStatus: 'ACTIVE' },
          },
        });
        return updatedVendor;
      });

      res.json({ data: { id: approved.id, status: approved.status } });
    } catch (error) {
      next(error);
    }
  }
);
