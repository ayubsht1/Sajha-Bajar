import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  adminOrderSelect,
  customerOrderSelect,
  formatAdminOrder,
  formatCustomerOrder,
  formatVendorOrder,
  vendorOrderSelect,
} from '../lib/order-views.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const ordersRouter = Router();
export const vendorOrdersRouter = Router();
export const adminOrdersRouter = Router();

const orderParamsSchema = z.object({ orderId: z.string().uuid() });
const vendorOrderParamsSchema = z.object({ vendorOrderId: z.string().uuid() });
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const customerOrderListSchema = listQuerySchema.extend({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
});
const vendorOrderListSchema = listQuerySchema.extend({
  orderStatus: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
});
const adminOrderListSchema = customerOrderListSchema;
const fulfillmentUpdateSchema = z.object({
  status: z.enum(['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']),
  trackingNumber: z.string().trim().min(1).max(200).optional(),
}).refine((value) => value.status !== 'SHIPPED' || Boolean(value.trackingNumber), {
  message: 'A tracking number is required when shipping an order.',
  path: ['trackingNumber'],
});

const statusTransitions: Record<string, string[]> = {
  PENDING: ['CONFIRMED'],
  CONFIRMED: ['PROCESSING'],
  PROCESSING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

async function getApprovedVendorId(userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true, status: true, applicationStatus: true },
  });
  if (!vendor || vendor.status !== 'ACTIVE' || vendor.applicationStatus !== 'APPROVED') {
    throw new ApiError(403, 'VENDOR_NOT_APPROVED', 'An approved active vendor account is required.');
  }
  return vendor.id;
}

async function getParentStatus(tx: Prisma.TransactionClient, parentOrderId: string) {
  const vendorOrders = await tx.vendorOrder.findMany({
    where: { parentOrderId },
    select: { orderStatus: true },
  });
  if (vendorOrders.length === 0 || vendorOrders.every((order) => order.orderStatus === 'CANCELLED')) {
    return 'CANCELLED' as const;
  }
  const activeStatuses = vendorOrders
    .map((order) => order.orderStatus)
    .filter((status) => status !== 'CANCELLED');
  const ranks = { PENDING: 0, CONFIRMED: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4 };
  const minimumProgress = Math.min(...activeStatuses.map((status) => ranks[status]));
  return (['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const)[minimumProgress];
}

async function restoreOrderItemStock(
  tx: Prisma.TransactionClient,
  item: { productId: string; productVariantId: string | null; quantity: number },
  actorId: string,
  orderNumber: string
) {
  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "products" WHERE "id" = ${item.productId}::uuid FOR UPDATE`);
  const product = await tx.product.findUnique({ where: { id: item.productId }, select: { id: true, stock: true } });
  if (!product) throw new ApiError(409, 'INVENTORY_RESTORE_FAILED', 'An order product is no longer available for stock restoration.');

  if (item.productVariantId) {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "product_variants" WHERE "id" = ${item.productVariantId}::uuid AND "productId" = ${item.productId}::uuid FOR UPDATE`);
    const variant = await tx.productVariant.findFirst({
      where: { id: item.productVariantId, productId: item.productId },
      select: { id: true, stock: true },
    });
    if (!variant) throw new ApiError(409, 'INVENTORY_RESTORE_FAILED', 'An order variant is no longer available for stock restoration.');
    const updated = await tx.productVariant.update({
      where: { id: variant.id },
      data: { stock: { increment: item.quantity } },
    });
    await tx.inventoryMovement.create({
      data: {
        productId: item.productId,
        variantId: variant.id,
        actorId,
        quantityDelta: item.quantity,
        quantityBefore: variant.stock,
        quantityAfter: updated.stock,
        reason: `Cancellation of ${orderNumber}`,
      },
    });
  } else {
    const updated = await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
    await tx.inventoryMovement.create({
      data: {
        productId: item.productId,
        actorId,
        quantityDelta: item.quantity,
        quantityBefore: product.stock,
        quantityAfter: updated.stock,
        reason: `Cancellation of ${orderNumber}`,
      },
    });
  }
}

ordersRouter.use(requireAuth, requireRole('CUSTOMER'));

ordersRouter.get('/', validateRequest(customerOrderListSchema, 'query'), async (req, res, next) => {
  try {
    const query = res.locals.validatedRequest as z.infer<typeof customerOrderListSchema>;
    const where = {
      userId: req.auth!.userId,
      ...(query.status ? { status: query.status } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.parentOrder.findMany({
        where,
        select: customerOrderSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.parentOrder.count({ where }),
    ]);
    res.json({
      data: {
        items: orders.map(formatCustomerOrder),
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

ordersRouter.get('/:orderId', validateRequest(orderParamsSchema, 'params'), async (req, res, next) => {
  try {
    const { orderId } = res.locals.validatedRequest as z.infer<typeof orderParamsSchema>;
    const order = await prisma.parentOrder.findFirst({
      where: { id: orderId, userId: req.auth!.userId },
      select: customerOrderSelect,
    });
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    res.json({ data: formatCustomerOrder(order) });
  } catch (error) {
    next(error);
  }
});

ordersRouter.post('/:orderId/cancel', validateRequest(orderParamsSchema, 'params'), async (req, res, next) => {
  try {
    const { orderId } = res.locals.validatedRequest as z.infer<typeof orderParamsSchema>;
    const cancelled = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "parent_orders" WHERE "id" = ${orderId}::uuid AND "userId" = ${req.auth!.userId}::uuid FOR UPDATE`);
      const order = await tx.parentOrder.findFirst({
        where: { id: orderId, userId: req.auth!.userId },
        include: { vendorOrders: { include: { items: true } } },
      });
      if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      if (
        order.status !== 'PENDING' ||
        order.vendorOrders.some((vendorOrder) =>
          vendorOrder.orderStatus !== 'PENDING' ||
          !['UNPAID', 'REJECTED'].includes(vendorOrder.paymentStatus)
        )
      ) {
        throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'Only orders that are still pending can be cancelled.');
      }

      const parentUpdated = await tx.parentOrder.updateMany({
        where: { id: order.id, userId: req.auth!.userId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      if (parentUpdated.count !== 1) throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'The order status changed before cancellation.');

      for (const vendorOrder of order.vendorOrders) {
        const updated = await tx.vendorOrder.updateMany({
          where: { id: vendorOrder.id, orderStatus: 'PENDING' },
          data: { orderStatus: 'CANCELLED' },
        });
        if (updated.count !== 1) throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'A vendor order status changed before cancellation.');
      }

      const items = order.vendorOrders.flatMap((vendorOrder) => vendorOrder.items);
      items.sort((a, b) => `${a.productId}:${a.productVariantId ?? ''}`.localeCompare(`${b.productId}:${b.productVariantId ?? ''}`));
      for (const item of items) {
        await restoreOrderItemStock(tx, item, req.auth!.userId, order.orderNumber);
      }
      return tx.parentOrder.findUniqueOrThrow({
        where: { id: order.id },
        select: customerOrderSelect,
      });
    });
    res.json({ data: formatCustomerOrder(cancelled) });
  } catch (error) {
    next(error);
  }
});

vendorOrdersRouter.use(requireAuth, requireRole('VENDOR'));

vendorOrdersRouter.get('/', validateRequest(vendorOrderListSchema, 'query'), async (req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(req.auth!.userId);
    const query = res.locals.validatedRequest as z.infer<typeof vendorOrderListSchema>;
    const where = {
      vendorId,
      ...(query.orderStatus ? { orderStatus: query.orderStatus } : {}),
    };
    const [orders, total] = await Promise.all([
      prisma.vendorOrder.findMany({
        where,
        select: vendorOrderSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.vendorOrder.count({ where }),
    ]);
    res.json({
      data: {
        items: orders.map(formatVendorOrder),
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

vendorOrdersRouter.get('/:vendorOrderId', validateRequest(vendorOrderParamsSchema, 'params'), async (req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(req.auth!.userId);
    const { vendorOrderId } = res.locals.validatedRequest as z.infer<typeof vendorOrderParamsSchema>;
    const order = await prisma.vendorOrder.findFirst({
      where: { id: vendorOrderId, vendorId },
      select: vendorOrderSelect,
    });
    if (!order) throw new ApiError(404, 'VENDOR_ORDER_NOT_FOUND', 'Vendor order not found.');
    res.json({ data: formatVendorOrder(order) });
  } catch (error) {
    next(error);
  }
});

vendorOrdersRouter.patch(
  '/:vendorOrderId/status',
  validateRequest(vendorOrderParamsSchema, 'params'),
  validateRequest(fulfillmentUpdateSchema),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { vendorOrderId } = res.locals.validatedRequests.params as z.infer<typeof vendorOrderParamsSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof fulfillmentUpdateSchema>;
      const updated = await prisma.$transaction(async (tx) => {
        const initial = await tx.vendorOrder.findFirst({
          where: { id: vendorOrderId, vendorId },
          select: { parentOrderId: true },
        });
        if (!initial) throw new ApiError(404, 'VENDOR_ORDER_NOT_FOUND', 'Vendor order not found.');
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "parent_orders" WHERE "id" = ${initial.parentOrderId}::uuid FOR UPDATE`);
        const order = await tx.vendorOrder.findFirst({
          where: { id: vendorOrderId, vendorId },
          select: { id: true, parentOrderId: true, orderStatus: true },
        });
        if (!order) throw new ApiError(404, 'VENDOR_ORDER_NOT_FOUND', 'Vendor order not found.');
        if (!statusTransitions[order.orderStatus].includes(input.status)) {
          throw new ApiError(409, 'INVALID_ORDER_TRANSITION', `A vendor order cannot move from ${order.orderStatus} to ${input.status}.`);
        }

        const result = await tx.vendorOrder.updateMany({
          where: { id: order.id, vendorId, orderStatus: order.orderStatus },
          data: {
            orderStatus: input.status,
            ...(input.status === 'SHIPPED' ? { trackingNumber: input.trackingNumber } : {}),
          },
        });
        if (result.count !== 1) throw new ApiError(409, 'INVALID_ORDER_TRANSITION', 'The vendor order status changed before this update.');
        const parentStatus = await getParentStatus(tx, order.parentOrderId);
        await tx.parentOrder.update({ where: { id: order.parentOrderId }, data: { status: parentStatus } });
        return tx.vendorOrder.findUniqueOrThrow({
          where: { id: order.id },
          select: vendorOrderSelect,
        });
      });
      res.json({ data: formatVendorOrder(updated) });
    } catch (error) {
      next(error);
    }
  }
);

adminOrdersRouter.use(requireAuth, requireRole('ADMIN'));

adminOrdersRouter.get('/', validateRequest(adminOrderListSchema, 'query'), async (req, res, next) => {
  try {
    const query = res.locals.validatedRequest as z.infer<typeof adminOrderListSchema>;
    const where = query.status ? { status: query.status } : {};
    const [orders, total] = await Promise.all([
      prisma.parentOrder.findMany({
        where,
        select: adminOrderSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.parentOrder.count({ where }),
    ]);
    res.json({
      data: {
        items: orders.map(formatAdminOrder),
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

adminOrdersRouter.get('/:orderId', validateRequest(orderParamsSchema, 'params'), async (req, res, next) => {
  try {
    const { orderId } = res.locals.validatedRequest as z.infer<typeof orderParamsSchema>;
    const order = await prisma.parentOrder.findUnique({
      where: { id: orderId },
      select: adminOrderSelect,
    });
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    res.json({ data: formatAdminOrder(order) });
  } catch (error) {
    next(error);
  }
});
