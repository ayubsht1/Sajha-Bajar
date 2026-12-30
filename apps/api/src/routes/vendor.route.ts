import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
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
      const imageTypes: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      };
      const extension = contentType ? imageTypes[contentType] : undefined;
      if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        next(new ApiError(400, 'INVALID_IMAGE', 'Upload a non-empty PNG, JPEG, or WebP image.'));
        return;
      }

      const { kind } = res.locals.validatedRequest as z.infer<typeof mediaParamsSchema>;
      const signatureMatches =
        (contentType === 'image/png' &&
          req.body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
        (contentType === 'image/jpeg' &&
          req.body.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ||
        (contentType === 'image/webp' &&
          req.body.toString('ascii', 0, 4) === 'RIFF' &&
          req.body.toString('ascii', 8, 12) === 'WEBP');
      if (!signatureMatches) {
        next(new ApiError(400, 'INVALID_IMAGE', 'The uploaded file does not match its image content type.'));
        return;
      }

      const fileName = `${vendor.id}-${kind}-${crypto.randomUUID()}.${extension}`;
      const uploadDirectory = fileURLToPath(new URL('../../uploads/vendors/', import.meta.url));
      await mkdir(uploadDirectory, { recursive: true });
      await writeFile(path.join(uploadDirectory, fileName), req.body, { flag: 'wx' });
      const fileUrl = `/uploads/vendors/${fileName}`;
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
