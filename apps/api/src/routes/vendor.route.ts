import crypto from 'node:crypto';
import express from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { saveUploadedImage } from '../lib/media-storage.js';

export const vendorRouter = Router();
export const publicStoresRouter = Router();

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(150),
  tagline: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10).max(2000),
  businessType: z.string().trim().min(2).max(100),
  registrationNumber: z.string().trim().max(100).optional(),
  businessAddress: z.string().trim().min(5).max(300),
  province: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().max(20).optional(),
  city: z.string().trim().min(2).max(100),
  logoInitials: z.string().trim().min(1).max(5),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(7).max(30),
});

export const storeProfileSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  tagline: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  businessType: z.string().trim().min(2).max(100).optional(),
  registrationNumber: z.string().trim().max(100).nullable().optional(),
  businessAddress: z.string().trim().min(5).max(300).optional(),
  province: z.string().trim().min(2).max(100).optional(),
  district: z.string().trim().min(2).max(100).optional(),
  postalCode: z.string().trim().max(20).nullable().optional(),
  city: z.string().trim().min(2).max(100).optional(),
  logoInitials: z.string().trim().min(1).max(5).optional(),
  logoUrl: z.string().url().nullable().optional(),
  bannerUrl: z.string().url().nullable().optional(),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one store field is required.');

const mediaParamsSchema = z.object({
  kind: z.enum(['logo', 'banner']),
});
const bankDetailsSchema = z.object({
  bankName: z.string().trim().min(2).max(150),
  accountHolderName: z.string().trim().min(2).max(150),
  accountNumber: z.string().trim().min(2).max(100),
  branchName: z.string().trim().min(2).max(150),
  paymentNote: z.string().trim().max(1000).nullable().optional(),
  enabled: z.boolean(),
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

function storeResponse(vendor: {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  businessType: string | null;
  registrationNumber: string | null;
  businessAddress: string | null;
  province: string | null;
  district: string | null;
  postalCode: string | null;
  city: string;
  logoInitials: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  email: string;
  phone: string;
  status: string;
  applicationStatus: string;
  rejectionReason: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: vendor.id,
    ownerId: vendor.ownerId,
    slug: vendor.slug,
    name: vendor.name,
    tagline: vendor.tagline,
    description: vendor.description,
    businessType: vendor.businessType,
    registrationNumber: vendor.registrationNumber,
    businessAddress: vendor.businessAddress,
    province: vendor.province,
    district: vendor.district,
    postalCode: vendor.postalCode,
    city: vendor.city,
    logoInitials: vendor.logoInitials,
    logoUrl: vendor.logoUrl,
    bannerUrl: vendor.bannerUrl,
    email: vendor.email,
    phone: vendor.phone,
    status: vendor.status,
    applicationStatus: vendor.applicationStatus,
    rejectionReason: vendor.rejectionReason,
    approvedAt: vendor.approvedAt,
    createdAt: vendor.createdAt,
    updatedAt: vendor.updatedAt,
  };
}

async function findApprovedOwnerVendor(userId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { ownerId: userId } });
  if (!vendor || vendor.applicationStatus !== 'APPROVED' || vendor.status !== 'ACTIVE') {
    throw new ApiError(403, 'VENDOR_NOT_APPROVED', 'An approved active vendor account is required.');
  }

  publicStoresRouter.get('/', async (_req, res, next) => {
    try {
      const vendors = await prisma.vendor.findMany({
        where: { status: 'ACTIVE', applicationStatus: 'APPROVED' },
        orderBy: [{ featured: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          ownerId: true,
          slug: true,
          name: true,
          tagline: true,
          description: true,
          city: true,
          province: true,
          district: true,
          logoInitials: true,
          logoUrl: true,
          bannerUrl: true,
          email: true,
          phone: true,
          status: true,
          rating: true,
          reviewCount: true,
          featured: true,
          commissionRate: true,
          createdAt: true,
          _count: { select: { products: true } },
        },
      });
      res.json({
        data: vendors.map((vendor) => ({
          ...vendor,
          rating: vendor.rating.toNumber(),
          commissionRate: vendor.commissionRate?.toNumber() ?? null,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  publicStoresRouter.get('/:slug', async (req, res, next) => {
    try {
      const vendor = await prisma.vendor.findFirst({
        where: { slug: req.params.slug, status: 'ACTIVE', applicationStatus: 'APPROVED' },
        include: {
          products: {
            where: { status: 'ACTIVE', category: { active: true }, OR: [{ stock: { gt: 0 } }, { variants: { some: { active: true, stock: { gt: 0 } } } }] },
            include: {
              images: { orderBy: { position: 'asc' } },
              variants: { where: { active: true, stock: { gt: 0 } }, orderBy: { createdAt: 'asc' } },
              category: { select: { id: true, name: true, slug: true } },
              vendor: { select: { id: true, slug: true, name: true, city: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      });
      if (!vendor) throw new ApiError(404, 'STORE_NOT_FOUND', 'Store not found.');
      res.json({
        data: {
          ...vendor,
          rating: vendor.rating.toNumber(),
          commissionRate: vendor.commissionRate?.toNumber() ?? null,
          products: vendor.products.map((product) => ({
            ...product,
            price: product.price.toNumber(),
            compareAtPrice: product.compareAtPrice?.toNumber() ?? null,
            rating: product.rating.toNumber(),
            variants: product.variants.map((variant) => ({
              ...variant,
              price: variant.price.toNumber(),
              compareAtPrice: variant.compareAtPrice?.toNumber() ?? null,
            })),
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  });
  return vendor;
}

vendorRouter.post(
  '/applications',
  requireAuth,
  requireRole('CUSTOMER'),
  validateRequest(applicationSchema),
  async (req, res, next) => {
    try {
      const input = res.locals.validatedRequest as z.infer<typeof applicationSchema>;
      const existing = await prisma.vendor.findUnique({ where: { ownerId: req.auth!.userId } });
      if (existing) {
        next(new ApiError(409, 'VENDOR_APPLICATION_EXISTS', 'A vendor application already exists.'));
        return;
      }

      const vendor = await prisma.vendor.create({
        data: {
          ownerId: req.auth!.userId,
          slug: slugify(input.name),
          ...input,
          status: 'PENDING_APPROVAL',
          applicationStatus: 'PENDING',
        },
      });
      res.status(201).json({
        data: {
          id: vendor.id,
          name: vendor.name,
          applicationStatus: vendor.applicationStatus,
          createdAt: vendor.createdAt,
        },
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        next(new ApiError(409, 'VENDOR_APPLICATION_EXISTS', 'A vendor application already exists.'));
        return;
      }
      next(error);
    }
  }
);

vendorRouter.get('/applications/me', requireAuth, async (req, res, next) => {
  try {
    const vendor = await prisma.vendor.findUnique({
      where: { ownerId: req.auth!.userId },
      select: {
        id: true,
        name: true,
        applicationStatus: true,
        rejectionReason: true,
        approvedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!vendor) {
      next(new ApiError(404, 'VENDOR_APPLICATION_NOT_FOUND', 'No vendor application exists for this account.'));
      return;
    }
    res.json({ data: vendor });
  } catch (error) {
    next(error);
  }
});

vendorRouter.get('/me', requireAuth, requireRole('VENDOR'), async (req, res, next) => {
  try {
    const vendor = await findApprovedOwnerVendor(req.auth!.userId);
    res.json({ data: storeResponse(vendor) });
  } catch (error) {
    next(error);
  }
});

vendorRouter.get('/me/bank-details', requireAuth, requireRole('VENDOR'), async (req, res, next) => {
  try {
    const vendor = await findApprovedOwnerVendor(req.auth!.userId);
    const bankDetails = await prisma.vendorBankDetails.findUnique({ where: { vendorId: vendor.id } });
    res.json({ data: bankDetails });
  } catch (error) {
    next(error);
  }
});

vendorRouter.put(
  '/me/bank-details',
  requireAuth,
  requireRole('VENDOR'),
  validateRequest(bankDetailsSchema),
  async (req, res, next) => {
    try {
      const vendor = await findApprovedOwnerVendor(req.auth!.userId);
      const input = res.locals.validatedRequest as z.infer<typeof bankDetailsSchema>;
      const bankDetails = await prisma.vendorBankDetails.upsert({
        where: { vendorId: vendor.id },
        create: { ...input, vendorId: vendor.id },
        update: input,
      });
      res.json({ data: bankDetails });
    } catch (error) {
      next(error);
    }
  }
);

vendorRouter.put(
  '/me/bank-details/qr',
  requireAuth,
  requireRole('VENDOR'),
  express.raw({ type: () => true, limit: '5mb' }),
  async (req, res, next) => {
    try {
      const vendor = await findApprovedOwnerVendor(req.auth!.userId);
      if (!Buffer.isBuffer(req.body)) throw new ApiError(400, 'INVALID_IMAGE', 'Upload a PNG, JPEG, or WebP QR image.');
      const existing = await prisma.vendorBankDetails.findUnique({
        where: { vendorId: vendor.id },
        select: { id: true },
      });
      if (!existing) throw new ApiError(409, 'BANK_DETAILS_REQUIRED', 'Save bank details before uploading the QR code.');
      const url = await saveUploadedImage(
        req.body,
        req.get('content-type')?.split(';')[0]?.trim(),
        'vendors',
        'bank-qr'
      );
      const bankDetails = await prisma.vendorBankDetails.updateMany({
        where: { vendorId: vendor.id },
        data: { qrCodeUrl: url },
      });
      if (bankDetails.count !== 1) throw new ApiError(409, 'BANK_DETAILS_REQUIRED', 'Bank details changed during the QR upload.');
      res.status(201).json({ data: { qrCodeUrl: url } });
    } catch (error) {
      next(error);
    }
  }
);

vendorRouter.delete('/me/bank-details/qr', requireAuth, requireRole('VENDOR'), async (req, res, next) => {
  try {
    const vendor = await findApprovedOwnerVendor(req.auth!.userId);
    const result = await prisma.vendorBankDetails.updateMany({
      where: { vendorId: vendor.id },
      data: { qrCodeUrl: null },
    });
    if (result.count !== 1) throw new ApiError(404, 'BANK_DETAILS_NOT_FOUND', 'Save bank details before removing the QR code.');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

vendorRouter.patch(
  '/me',
  requireAuth,
  requireRole('VENDOR'),
  validateRequest(storeProfileSchema),
  async (req, res, next) => {
    try {
      const vendor = await findApprovedOwnerVendor(req.auth!.userId);
      const input = res.locals.validatedRequest as z.infer<typeof storeProfileSchema>;
      const updated = await prisma.vendor.update({
        where: { id: vendor.id, ownerId: req.auth!.userId },
        data: input,
      });
      res.json({ data: storeResponse(updated) });
    } catch (error) {
      next(error);
    }
  }
);

vendorRouter.put(
  '/me/media/:kind',
  requireAuth,
  requireRole('VENDOR'),
  validateRequest(mediaParamsSchema, 'params'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
  async (req, res, next) => {
    try {
      const vendor = await findApprovedOwnerVendor(req.auth!.userId);
      const contentType = req.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (!Buffer.isBuffer(req.body)) {
        next(new ApiError(400, 'INVALID_IMAGE', 'Upload a non-empty PNG, JPEG, or WebP image.'));
        return;
      }

      const { kind } = res.locals.validatedRequest as z.infer<typeof mediaParamsSchema>;
      const fileUrl = await saveUploadedImage(req.body, contentType, 'vendors', `${vendor.id}-${kind}`);
      const field = kind === 'logo' ? 'logoUrl' : 'bannerUrl';
      const updated = await prisma.vendor.update({
        where: { id: vendor.id, ownerId: req.auth!.userId },
        data: { [field]: fileUrl },
      });
      res.status(201).json({ data: { kind, url: fileUrl, store: storeResponse(updated) } });
    } catch (error) {
      next(error);
    }
  }
);
