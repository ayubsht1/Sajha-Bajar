import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { storeProfileSchema } from './vendor.route.js';

export const adminRouter = Router();

const vendorListSchema = z.object({
  applicationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  status: z.enum(['ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED']).optional(),
});

const vendorIdSchema = z.object({
  vendorId: z.string().uuid(),
});

const rejectionSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
});

const platformSettingsSchema = z.object({
  platformName: z.string().trim().min(2).max(100),
  supportEmail: z.string().trim().email().max(254),
  supportPhone: z.string().trim().min(6).max(30),
  defaultCommissionRate: z.number().min(0).max(100),
  defaultShippingFee: z.number().min(0).max(10000000),
  freeShippingThreshold: z.number().min(0).max(100000000),
  announcementText: z.string().trim().max(1000),
  showAnnouncement: z.boolean().default(true),
  allowNewVendorRegistrations: z.boolean().default(true),
});

adminRouter.get('/customers', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const customers = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true },
    });
    res.json({ data: customers });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/customers/:userId/status', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  const userId = z.string().uuid().safeParse(req.params.userId);
  const status = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }).safeParse(req.body);
  if (!userId.success || !status.success) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Customer status validation failed.'));
    return;
  }
  try {
    const user = await prisma.user.findFirst({ where: { id: userId.data, role: 'CUSTOMER' } });
    if (!user) throw new ApiError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { status: status.data.status },
    });
    res.json({ data: { id: updated.id, name: updated.name, status: updated.status } });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/settings', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const settings = await prisma.platformSettings.findUnique({ where: { id: 'platform' } });
    if (!settings) {
      next(new ApiError(404, 'SETTINGS_NOT_CONFIGURED', 'Platform settings have not been configured.'));
      return;
    }
    res.json({
      data: {
        ...settings,
        defaultCommissionRate: settings.defaultCommissionRate.toNumber(),
        defaultShippingFee: settings.defaultShippingFee.toNumber(),
        freeShippingThreshold: settings.freeShippingThreshold.toNumber(),
      },
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.put(
  '/settings',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(platformSettingsSchema),
  async (_req, res, next) => {
    try {
      const input = res.locals.validatedRequest as z.infer<typeof platformSettingsSchema>;
      const settings = await prisma.platformSettings.upsert({
        where: { id: 'platform' },
        create: { id: 'platform', ...input },
        update: input,
      });
      res.json({
        data: {
          ...settings,
          defaultCommissionRate: settings.defaultCommissionRate.toNumber(),
          defaultShippingFee: settings.defaultShippingFee.toNumber(),
          freeShippingThreshold: settings.freeShippingThreshold.toNumber(),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.get(
  '/vendors',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorListSchema, 'query'),
  async (req, res, next) => {
    try {
      const query = res.locals.validatedRequest as z.infer<typeof vendorListSchema>;
      const vendors = await prisma.vendor.findMany({
        where: {
          ...(query.status ? { status: query.status } : {}),
          ...(query.applicationStatus ? { applicationStatus: query.applicationStatus } : {}),
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          ownerId: true,
          name: true,
          email: true,
          status: true,
          applicationStatus: true,
          rejectionReason: true,
          approvedAt: true,
          businessType: true,
          businessAddress: true,
          province: true,
          district: true,
          city: true,
          createdAt: true,
        },
      });
      res.json({ data: vendors });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.get(
  '/vendors/:vendorId',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorIdSchema, 'params'),
  async (_req, res, next) => {
    try {
      const { vendorId } = res.locals.validatedRequest as z.infer<typeof vendorIdSchema>;
      const vendor = await prisma.vendor.findUnique({
        where: { id: vendorId },
        select: {
          id: true,
          ownerId: true,
          slug: true,
          name: true,
          tagline: true,
          description: true,
          businessType: true,
          registrationNumber: true,
          businessAddress: true,
          province: true,
          district: true,
          postalCode: true,
          city: true,
          logoInitials: true,
          logoUrl: true,
          bannerUrl: true,
          email: true,
          phone: true,
          status: true,
          applicationStatus: true,
          rejectionReason: true,
          approvedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!vendor) {
        next(new ApiError(404, 'VENDOR_NOT_FOUND', 'Vendor not found.'));
        return;
      }
      res.json({ data: vendor });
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
      if (vendor.applicationStatus !== 'PENDING') {
        next(new ApiError(409, 'APPLICATION_NOT_PENDING', 'Only pending vendor applications can be approved.'));
        return;
      }

      const approved = await prisma.$transaction(async (tx) => {
        const updatedVendor = await tx.vendor.update({
          where: { id: vendor.id },
          data: {
            status: 'ACTIVE',
            applicationStatus: 'APPROVED',
            approvedAt: new Date(),
            rejectionReason: null,
          },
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

      res.json({
        data: {
          id: approved.id,
          status: approved.status,
          applicationStatus: approved.applicationStatus,
          approvedAt: approved.approvedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.post(
  '/vendors/:vendorId/reject',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorIdSchema, 'params'),
  validateRequest(rejectionSchema),
  async (req, res, next) => {
    try {
      const { vendorId } = res.locals.validatedRequests.params as z.infer<typeof vendorIdSchema>;
      const { reason } = res.locals.validatedRequest as z.infer<typeof rejectionSchema>;
      const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) {
        next(new ApiError(404, 'VENDOR_NOT_FOUND', 'Vendor not found.'));
        return;
      }
      if (vendor.applicationStatus !== 'PENDING') {
        next(new ApiError(409, 'APPLICATION_NOT_PENDING', 'Only pending vendor applications can be rejected.'));
        return;
      }
      const rejected = await prisma.$transaction(async (tx) => {
        const updatedVendor = await tx.vendor.update({
          where: { id: vendor.id },
          data: {
            status: 'SUSPENDED',
            applicationStatus: 'REJECTED',
            rejectionReason: reason,
            approvedAt: null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: req.auth!.userId,
            action: 'VENDOR_APPLICATION_REJECTED',
            entityType: 'Vendor',
            entityId: vendor.id,
            details: { reason },
          },
        });
        return updatedVendor;
      });
      res.json({
        data: {
          id: rejected.id,
          applicationStatus: rejected.applicationStatus,
          rejectionReason: rejected.rejectionReason,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.patch(
  '/vendors/:vendorId',
  requireAuth,
  requireRole('ADMIN'),
  validateRequest(vendorIdSchema, 'params'),
  validateRequest(storeProfileSchema),
  async (_req, res, next) => {
    try {
      const { vendorId } = res.locals.validatedRequests.params as z.infer<typeof vendorIdSchema>;
      const updates = res.locals.validatedRequest as z.infer<typeof storeProfileSchema>;
      const existing = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!existing) {
        next(new ApiError(404, 'VENDOR_NOT_FOUND', 'Vendor not found.'));
        return;
      }
      const vendor = await prisma.vendor.update({
        where: { id: vendorId },
        data: updates,
      });
      res.json({ data: { id: vendor.id, name: vendor.name, status: vendor.status, updatedAt: vendor.updatedAt } });
    } catch (error) {
      next(error);
    }
  }
);
