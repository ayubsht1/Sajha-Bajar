import { Prisma } from '@prisma/client';
import express, { Router } from 'express';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  deletePrivatePaymentReceipt,
  readPrivatePaymentReceipt,
  savePrivatePaymentReceipt,
} from '../lib/media-storage.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const customerPaymentsRouter = Router();
export const vendorPaymentsRouter = Router();
export const adminPaymentsRouter = Router();

const vendorOrderParamsSchema = z.object({ vendorOrderId: z.string().uuid() });
const receiptParamsSchema = z.object({ receiptId: z.string().uuid() });
const reviewSchema = z.object({
  action: z.enum(['verify', 'reject']),
  reason: z.string().trim().min(3).max(1000).optional(),
}).refine((input) => input.action !== 'reject' || Boolean(input.reason), {
  message: 'A rejection reason is required.',
  path: ['reason'],
});
const refundSchema = z.object({ reason: z.string().trim().min(3).max(1000) });
const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['UNPAID', 'PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'REFUNDED']).optional(),
});
const receiptHeaderSchema = z.object({
  referenceNumber: z.string().trim().min(1).max(120),
  paymentAmount: z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
  transactionDate: z.string().datetime({ offset: true }),
  note: z.string().trim().max(1000).optional(),
  fileName: z.string().trim().min(1).max(180),
});
const rawImage = express.raw({ type: () => true, limit: '5mb' });

function receiptDto(receipt: {
  id: string;
  vendorOrderId: string;
  fileName: string;
  referenceNumber: string;
  paymentAmount: Prisma.Decimal | null;
  transactionDate: Date | null;
  note: string | null;
  status: string;
  submittedAt: Date;
  verifiedAt: Date | null;
  rejectionReason: string | null;
  storageKey: string | null;
}) {
  return {
    id: receipt.id,
    vendorOrderId: receipt.vendorOrderId,
    fileName: receipt.fileName,
    referenceNumber: receipt.referenceNumber,
    paymentAmount: receipt.paymentAmount?.toNumber() ?? null,
    transactionDate: receipt.transactionDate,
    note: receipt.note,
    status: receipt.status,
    submittedAt: receipt.submittedAt,
    verifiedAt: receipt.verifiedAt,
    rejectionReason: receipt.rejectionReason,
    fileUrl: receipt.storageKey ? `/api/v1/orders/payment-receipts/${receipt.id}/file` : null,
  };
}

async function approvedVendorId(userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true, status: true, applicationStatus: true },
  });
  if (!vendor || vendor.status !== 'ACTIVE' || vendor.applicationStatus !== 'APPROVED') {
    throw new ApiError(403, 'VENDOR_NOT_APPROVED', 'An approved active vendor account is required.');
  }
  return vendor.id;
}

async function serveReceipt(receiptId: string, res: import('express').Response) {
  const receipt = await prisma.paymentReceipt.findUnique({
    where: { id: receiptId },
    select: { storageKey: true, contentType: true },
  });
  if (!receipt?.storageKey || !receipt.contentType) {
    throw new ApiError(404, 'PAYMENT_RECEIPT_FILE_NOT_FOUND', 'Payment receipt file not found.');
  }
  const file = await readPrivatePaymentReceipt(receipt.storageKey);
  res
    .set('Content-Type', receipt.contentType)
    .set('Content-Disposition', 'inline; filename="payment-proof"')
    .set('Cache-Control', 'private, no-store')
    .set('X-Content-Type-Options', 'nosniff')
    .send(file);
}

customerPaymentsRouter.use(requireAuth, requireRole('CUSTOMER'));
customerPaymentsRouter.post(
  '/:vendorOrderId/payment-receipts',
  validateRequest(vendorOrderParamsSchema, 'params'),
  rawImage,
  async (req, res, next) => {
    const uploadState: {
      file?: { storageKey: string; contentType: string };
      committed: boolean;
    } = { committed: false };
    try {
      const { vendorOrderId } = res.locals.validatedRequest as z.infer<typeof vendorOrderParamsSchema>;
      let fileName = '';
      try {
        fileName = decodeURIComponent(req.get('x-file-name') ?? '');
      } catch {
        throw new ApiError(400, 'INVALID_PAYMENT_SUBMISSION', 'Payment receipt filename is invalid.');
      }
      const headers = receiptHeaderSchema.safeParse({
        referenceNumber: req.get('x-transaction-reference'),
        paymentAmount: req.get('x-payment-amount'),
        transactionDate: req.get('x-transaction-date'),
        note: req.get('x-payment-note') || undefined,
        fileName,
      });
      if (!headers.success) {
        throw new ApiError(400, 'INVALID_PAYMENT_SUBMISSION', 'Provide a reference, exact payment amount, transaction date, and image filename.');
      }
      if (!Buffer.isBuffer(req.body)) {
        throw new ApiError(400, 'INVALID_IMAGE', 'Upload a PNG, JPEG, or WebP receipt image.');
      }
      const input = headers.data;
      const transactionDate = new Date(input.transactionDate);
      if (transactionDate.getTime() > Date.now()) {
        throw new ApiError(400, 'INVALID_TRANSACTION_DATE', 'Transaction date cannot be in the future.');
      }

      const created = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "vendor_orders" WHERE "id" = ${vendorOrderId}::uuid FOR UPDATE`);
        const order = await tx.vendorOrder.findFirst({
          where: { id: vendorOrderId, parentOrder: { userId: req.auth!.userId } },
          select: {
            id: true,
            vendorId: true,
            total: true,
            paymentStatus: true,
            orderStatus: true,
            bankDetailsSnapshot: true,
          },
        });
        if (!order) throw new ApiError(404, 'VENDOR_ORDER_NOT_FOUND', 'Vendor order not found.');
        const instructions = order.bankDetailsSnapshot;
        const hasBankInstructions =
          typeof instructions === 'object' &&
          instructions !== null &&
          !Array.isArray(instructions) &&
          ['bankName', 'accountHolderName', 'accountNumber', 'branchName'].every(
            (field) => typeof instructions[field] === 'string' && instructions[field].trim().length > 0
          );
        if (!hasBankInstructions) {
          throw new ApiError(409, 'PAYMENT_INSTRUCTIONS_UNAVAILABLE', 'Payment instructions are not available for this order. Contact the store before transferring money.');
        }
        if (
          order.orderStatus === 'CANCELLED' ||
          (order.paymentStatus !== 'UNPAID' && order.paymentStatus !== 'REJECTED')
        ) {
          throw new ApiError(409, 'PAYMENT_NOT_SUBMITTABLE', 'Payment proof can only be submitted for unpaid or rejected orders.');
        }
        const amount = new Prisma.Decimal(input.paymentAmount);
        if (!amount.equals(order.total)) {
          throw new ApiError(400, 'PAYMENT_AMOUNT_MISMATCH', 'The submitted payment amount must exactly match the vendor order total.');
        }

        uploadState.file = await savePrivatePaymentReceipt(req.body, req.get('content-type')?.split(';')[0]?.trim());
        const safeFileName = path.basename(input.fileName).replace(/[\u0000-\u001f\u007f"]/g, '').slice(0, 180);
        const receipt = await tx.paymentReceipt.create({
          data: {
            vendorOrderId: order.id,
            vendorId: order.vendorId,
            submittedById: req.auth!.userId,
            storageKey: uploadState.file.storageKey,
            contentType: uploadState.file.contentType,
            fileName: safeFileName || 'payment-proof',
            referenceNumber: input.referenceNumber,
            paymentAmount: amount,
            transactionDate,
            note: input.note || null,
          },
        });
        const updated = await tx.vendorOrder.updateMany({
          where: { id: order.id, paymentStatus: order.paymentStatus },
          data: { paymentStatus: 'PENDING_VERIFICATION' },
        });
        if (updated.count !== 1) throw new ApiError(409, 'PAYMENT_STATUS_CHANGED', 'The payment status changed before submission.');
        await tx.paymentEvent.create({
          data: {
            vendorOrderId: order.id,
            receiptId: receipt.id,
            actorId: req.auth!.userId,
            action: 'SUBMITTED',
            fromStatus: order.paymentStatus,
            toStatus: 'PENDING_VERIFICATION',
          },
        });
        return receipt;
      });
      uploadState.committed = true;
      res.status(201).json({ data: receiptDto(created) });
    } catch (error) {
      if (uploadState.file && !uploadState.committed) {
        try {
          await deletePrivatePaymentReceipt(uploadState.file.storageKey);
        } catch (cleanupError) {
          next(cleanupError);
          return;
        }
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        next(new ApiError(409, 'DUPLICATE_TRANSACTION_REFERENCE', 'This transaction reference has already been submitted for this vendor.'));
        return;
      }
      next(error);
    }
  }
);

customerPaymentsRouter.get(
  '/payment-receipts/:receiptId/file',
  validateRequest(receiptParamsSchema, 'params'),
  async (req, res, next) => {
    try {
      const { receiptId } = res.locals.validatedRequest as z.infer<typeof receiptParamsSchema>;
      const receipt = await prisma.paymentReceipt.findFirst({
        where: { id: receiptId, vendorOrder: { parentOrder: { userId: req.auth!.userId } } },
        select: { id: true },
      });
      if (!receipt) throw new ApiError(404, 'PAYMENT_RECEIPT_NOT_FOUND', 'Payment receipt not found.');
      await serveReceipt(receiptId, res);
    } catch (error) {
      next(error);
    }
  }
);

vendorPaymentsRouter.use(requireAuth, requireRole('VENDOR'));
vendorPaymentsRouter.get('/', validateRequest(listSchema, 'query'), async (req, res, next) => {
  try {
    const vendorId = await approvedVendorId(req.auth!.userId);
    const query = res.locals.validatedRequest as z.infer<typeof listSchema>;
    const where = {
      vendorId,
      ...(query.status ? { vendorOrder: { paymentStatus: query.status } } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where,
        include: {
          vendorOrder: {
            select: {
              id: true,
              orderNumber: true,
              total: true,
              paymentStatus: true,
              parentOrder: { select: { customerName: true, customerEmail: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.paymentReceipt.count({ where }),
    ]);
    res.json({
      data: {
        items: rows.map((row) => ({
          ...receiptDto(row),
          vendorOrder: { ...row.vendorOrder, total: row.vendorOrder.total.toNumber() },
        })),
        total,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.ceil(total / query.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

vendorPaymentsRouter.get('/:receiptId/file', validateRequest(receiptParamsSchema, 'params'), async (req, res, next) => {
  try {
    const vendorId = await approvedVendorId(req.auth!.userId);
    const { receiptId } = res.locals.validatedRequest as z.infer<typeof receiptParamsSchema>;
    const receipt = await prisma.paymentReceipt.findFirst({ where: { id: receiptId, vendorId }, select: { id: true } });
    if (!receipt) throw new ApiError(404, 'PAYMENT_RECEIPT_NOT_FOUND', 'Payment receipt not found.');
    await serveReceipt(receiptId, res);
  } catch (error) {
    next(error);
  }
});

async function reviewPayment(
  receiptId: string,
  actorId: string,
  action: 'verify' | 'reject',
  reason: string | undefined,
  vendorId?: string
) {
  return prisma.$transaction(async (tx) => {
    const initial = await tx.paymentReceipt.findFirst({
      where: { id: receiptId, ...(vendorId ? { vendorId } : {}) },
      select: { vendorOrderId: true },
    });
    if (!initial) throw new ApiError(404, 'PAYMENT_RECEIPT_NOT_FOUND', 'Payment receipt not found.');
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "vendor_orders" WHERE "id" = ${initial.vendorOrderId}::uuid FOR UPDATE`);
    const receipt = await tx.paymentReceipt.findFirst({
      where: { id: receiptId, vendorOrderId: initial.vendorOrderId, ...(vendorId ? { vendorId } : {}) },
      select: {
        id: true,
        vendorOrderId: true,
        status: true,
        vendorOrder: { select: { paymentStatus: true, orderStatus: true } },
      },
    });
    if (!receipt) throw new ApiError(404, 'PAYMENT_RECEIPT_NOT_FOUND', 'Payment receipt not found.');
    if (
      receipt.status !== 'PENDING_VERIFICATION' ||
      receipt.vendorOrder.paymentStatus !== 'PENDING_VERIFICATION' ||
      receipt.vendorOrder.orderStatus === 'CANCELLED'
    ) {
      throw new ApiError(409, 'PAYMENT_ALREADY_REVIEWED', 'This payment submission has already been reviewed.');
    }

    const paymentStatus = action === 'verify' ? 'VERIFIED' : 'REJECTED';
    const receiptUpdate = await tx.paymentReceipt.updateMany({
      where: { id: receipt.id, status: 'PENDING_VERIFICATION' },
      data: {
        status: paymentStatus,
        verifiedAt: new Date(),
        verifiedById: actorId,
        rejectionReason: action === 'reject' ? reason : null,
      },
    });
    const orderUpdate = await tx.vendorOrder.updateMany({
      where: { id: receipt.vendorOrderId, paymentStatus: 'PENDING_VERIFICATION' },
      data: { paymentStatus },
    });
    if (receiptUpdate.count !== 1 || orderUpdate.count !== 1) {
      throw new ApiError(409, 'PAYMENT_ALREADY_REVIEWED', 'This payment submission has already been reviewed.');
    }
    await tx.paymentEvent.create({
      data: {
        vendorOrderId: receipt.vendorOrderId,
        receiptId: receipt.id,
        actorId,
        action: action === 'verify' ? 'VERIFIED' : 'REJECTED',
        fromStatus: 'PENDING_VERIFICATION',
        toStatus: paymentStatus,
        note: action === 'reject' ? reason : null,
      },
    });
    return tx.paymentReceipt.findUniqueOrThrow({
      where: { id: receipt.id },
      select: {
        id: true,
        vendorOrderId: true,
        fileName: true,
        referenceNumber: true,
        paymentAmount: true,
        transactionDate: true,
        note: true,
        status: true,
        submittedAt: true,
        verifiedAt: true,
        rejectionReason: true,
        storageKey: true,
      },
    });
  });
}

vendorPaymentsRouter.post(
  '/:receiptId/review',
  validateRequest(receiptParamsSchema, 'params'),
  validateRequest(reviewSchema),
  async (req, res, next) => {
    try {
      const vendorId = await approvedVendorId(req.auth!.userId);
      const { receiptId } = res.locals.validatedRequests.params as z.infer<typeof receiptParamsSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof reviewSchema>;
      const receipt = await reviewPayment(receiptId, req.auth!.userId, input.action, input.reason, vendorId);
      res.json({ data: receiptDto(receipt) });
    } catch (error) {
      next(error);
    }
  }
);

adminPaymentsRouter.use(requireAuth, requireRole('ADMIN'));
adminPaymentsRouter.get('/', validateRequest(listSchema, 'query'), async (req, res, next) => {
  try {
    const query = res.locals.validatedRequest as z.infer<typeof listSchema>;
    const where = query.status ? { vendorOrder: { paymentStatus: query.status } } : {};
    const [rows, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where,
        include: {
          vendorOrder: {
            select: {
              id: true,
              orderNumber: true,
              total: true,
              paymentStatus: true,
              vendor: { select: { id: true, name: true } },
              parentOrder: { select: { id: true, customerName: true, customerEmail: true } },
              paymentEvents: {
                orderBy: { createdAt: 'asc' },
                include: { actor: { select: { id: true, name: true, role: true } } },
              },
            },
          },
          events: { orderBy: { createdAt: 'asc' }, include: { actor: { select: { id: true, name: true, role: true } } } },
        },
        orderBy: { submittedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.paymentReceipt.count({ where }),
    ]);
    res.json({
      data: {
        items: rows.map((row) => ({
          ...receiptDto(row),
          vendorOrder: { ...row.vendorOrder, total: row.vendorOrder.total.toNumber() },
          events: row.events,
        })),
        total,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.ceil(total / query.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

adminPaymentsRouter.get('/:receiptId/file', validateRequest(receiptParamsSchema, 'params'), async (req, res, next) => {
  try {
    const { receiptId } = res.locals.validatedRequest as z.infer<typeof receiptParamsSchema>;
    const receipt = await prisma.paymentReceipt.findUnique({ where: { id: receiptId }, select: { id: true } });
    if (!receipt) throw new ApiError(404, 'PAYMENT_RECEIPT_NOT_FOUND', 'Payment receipt not found.');
    await serveReceipt(receiptId, res);
  } catch (error) {
    next(error);
  }
});

adminPaymentsRouter.post(
  '/:receiptId/review',
  validateRequest(receiptParamsSchema, 'params'),
  validateRequest(reviewSchema),
  async (req, res, next) => {
    try {
      const { receiptId } = res.locals.validatedRequests.params as z.infer<typeof receiptParamsSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof reviewSchema>;
      const receipt = await reviewPayment(receiptId, req.auth!.userId, input.action, input.reason);
      res.json({ data: receiptDto(receipt) });
    } catch (error) {
      next(error);
    }
  }
);

adminPaymentsRouter.post(
  '/vendor-orders/:vendorOrderId/refund',
  validateRequest(vendorOrderParamsSchema, 'params'),
  validateRequest(refundSchema),
  async (req, res, next) => {
    try {
      const { vendorOrderId } = res.locals.validatedRequests.params as z.infer<typeof vendorOrderParamsSchema>;
      const { reason } = res.locals.validatedRequest as z.infer<typeof refundSchema>;
      const updated = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "vendor_orders" WHERE "id" = ${vendorOrderId}::uuid FOR UPDATE`);
        const order = await tx.vendorOrder.findUnique({
          where: { id: vendorOrderId },
          select: { id: true, paymentStatus: true },
        });
        if (!order) throw new ApiError(404, 'VENDOR_ORDER_NOT_FOUND', 'Vendor order not found.');
        if (order.paymentStatus !== 'VERIFIED') {
          throw new ApiError(409, 'PAYMENT_NOT_REFUNDABLE', 'Only verified payments can be manually marked refunded.');
        }
        const changed = await tx.vendorOrder.updateMany({
          where: { id: order.id, paymentStatus: 'VERIFIED' },
          data: { paymentStatus: 'REFUNDED' },
        });
        if (changed.count !== 1) throw new ApiError(409, 'PAYMENT_STATUS_CHANGED', 'The payment status changed before the refund was recorded.');
        await tx.paymentEvent.create({
          data: {
            vendorOrderId: order.id,
            actorId: req.auth!.userId,
            action: 'REFUNDED',
            fromStatus: 'VERIFIED',
            toStatus: 'REFUNDED',
            note: reason,
          },
        });
        return tx.vendorOrder.findUniqueOrThrow({ where: { id: order.id }, select: { id: true, paymentStatus: true } });
      });
      res.json({ data: updated });
    } catch (error) {
      next(error);
    }
  }
);
