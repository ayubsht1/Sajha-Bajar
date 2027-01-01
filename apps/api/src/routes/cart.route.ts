import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { customerOrderSelect, formatCustomerOrder } from '../lib/order-views.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const cartRouter = Router();

const itemInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: z.number().int().min(1).max(10000),
});

const itemParamsSchema = z.object({ itemId: z.string().uuid() });
const quantitySchema = z.object({ quantity: z.number().int().min(1).max(10000) });
const checkoutSchema = z.object({
  addressId: z.string().uuid(),
  notes: z.string().trim().max(1000).optional(),
});

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      product: {
        include: {
          images: { orderBy: { position: 'asc' as const } },
          variants: { select: { id: true } },
          vendor: {
            select: {
              id: true,
              name: true,
              status: true,
              applicationStatus: true,
              bankDetails: {
                select: {
                  bankName: true,
                  accountHolderName: true,
                  accountNumber: true,
                  branchName: true,
                  qrCodeUrl: true,
                  paymentNote: true,
                  enabled: true,
                },
              },
            },
          },
          category: { select: { active: true } },
        },
      },
      variant: true,
    },
  },
};
const idempotentOrderSelect = { ...customerOrderSelect, userId: true } satisfies Prisma.ParentOrderSelect;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
type CartEntry = CartWithItems['items'][number];

function money(value: Prisma.Decimal) {
  return value.toDecimalPlaces(2).toNumber();
}

function orderNumber(prefix: string) {
  return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`;
}

async function getSettings(tx: Prisma.TransactionClient) {
  const settings = await tx.platformSettings.findUnique({ where: { id: 'platform' } });
  if (!settings) {
    throw new ApiError(
      503,
      'CHECKOUT_NOT_CONFIGURED',
      'An administrator must configure platform shipping and commission settings before checkout.'
    );
  }
  return settings;
}

function currentAvailability(item: CartEntry) {
  const productAvailable =
    item.product.status === 'ACTIVE' &&
    item.product.vendor.status === 'ACTIVE' &&
    item.product.vendor.applicationStatus === 'APPROVED' &&
    item.product.category.active;
  if (!productAvailable) return { available: false, reason: 'Product or vendor is not active.' };

  if (item.product.variants.length > 0) {
    if (!item.variant || !item.variant.active) {
      return { available: false, reason: 'Select an active product variant.' };
    }
    if (item.variant.stock < item.quantity) {
      return { available: false, reason: 'The selected variant does not have enough stock.' };
    }
    return { available: true, reason: null };
  }

  if (item.variant) return { available: false, reason: 'The selected variant is invalid.' };
  if (item.product.stock < item.quantity) {
    return { available: false, reason: 'The product does not have enough stock.' };
  }
  return { available: true, reason: null };
}

function formatCart(cart: CartWithItems | null, settings: {
  defaultShippingFee: Prisma.Decimal;
  freeShippingThreshold: Prisma.Decimal;
}) {
  const groups = new Map<string, {
    vendorId: string;
    vendorName: string;
    items: Array<Record<string, unknown>>;
    subtotal: Prisma.Decimal;
  }>();

  for (const item of cart?.items ?? []) {
    const unitPrice = item.variant?.price ?? item.product.price;
    const subtotal = unitPrice.mul(item.quantity);
    const availability = currentAvailability(item);
    const group = groups.get(item.product.vendor.id) ?? {
      vendorId: item.product.vendor.id,
      vendorName: item.product.vendor.name,
      items: [],
      subtotal: new Prisma.Decimal(0),
    };
    group.subtotal = group.subtotal.add(subtotal);
    group.items.push({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      name: item.product.name,
      image: item.product.images[0]?.url ?? null,
      sku: item.variant?.sku ?? item.product.sku,
      variantAttributes: item.variant?.attributes ?? null,
      quantity: item.quantity,
      unitPrice: money(unitPrice),
      subtotal: money(subtotal),
      stock: item.variant?.stock ?? item.product.stock,
      available: availability.available,
      availabilityMessage: availability.reason,
    });
    groups.set(item.product.vendor.id, group);
  }

  const vendors = [...groups.values()].map((group) => {
    const shippingFee =
      settings.freeShippingThreshold.gt(0) &&
      group.subtotal.gte(settings.freeShippingThreshold)
        ? new Prisma.Decimal(0)
        : settings.defaultShippingFee;
    return {
      vendorId: group.vendorId,
      vendorName: group.vendorName,
      items: group.items,
      subtotal: money(group.subtotal),
      shippingFee: money(shippingFee),
      total: money(group.subtotal.add(shippingFee)),
    };
  });
  const subtotal = vendors.reduce((total, vendor) => total + vendor.subtotal, 0);
  const shipping = vendors.reduce((total, vendor) => total + vendor.shippingFee, 0);

  return {
    cartId: cart?.id ?? null,
    vendors,
    subtotal: Number(subtotal.toFixed(2)),
    estimatedShipping: Number(shipping.toFixed(2)),
    estimatedTotal: Number((subtotal + shipping).toFixed(2)),
    checkoutReady: vendors.every((vendor) => vendor.items.every((item) => item.available)),
  };
}

async function loadCartEntry(tx: Prisma.TransactionClient, itemId: string, cartId: string) {
  const item = await tx.cartItem.findFirst({
    where: { id: itemId, cartId },
    include: {
      product: {
        include: {
          variants: { select: { id: true } },
          vendor: { select: { status: true, applicationStatus: true } },
          category: { select: { active: true } },
        },
      },
      variant: true,
    },
  });
  if (!item) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
  return item;
}

async function lockUserCart(tx: Prisma.TransactionClient, userId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT "id" FROM "carts" WHERE "userId" = ${userId}::uuid FOR UPDATE`
  );
  return rows[0]?.id;
}

cartRouter.use(requireAuth, requireRole('CUSTOMER'));

cartRouter.get('/', async (req, res, next) => {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const settings = await getSettings(tx);
      const cart = await tx.cart.findUnique({
        where: { userId: req.auth!.userId },
        include: cartInclude,
      });
      return formatCart(cart, settings);
    });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

cartRouter.post('/items', validateRequest(itemInputSchema), async (req, res, next) => {
  try {
    const input = res.locals.validatedRequest as z.infer<typeof itemInputSchema>;
    const result = await prisma.$transaction(async (tx) => {
      await lockUserCart(tx, req.auth!.userId);
      const product = await tx.product.findUnique({
        where: { id: input.productId },
        include: {
          variants: { select: { id: true } },
          vendor: { select: { status: true, applicationStatus: true } },
          category: { select: { active: true } },
        },
      });
      if (
        !product ||
        product.status !== 'ACTIVE' ||
        product.vendor.status !== 'ACTIVE' ||
        product.vendor.applicationStatus !== 'APPROVED' ||
        !product.category.active
      ) {
        throw new ApiError(409, 'PRODUCT_UNAVAILABLE', 'Only active products from approved vendors can be added.');
      }

      let availableStock = product.stock;
      if (product.variants.length > 0) {
        if (!input.variantId) {
          throw new ApiError(400, 'VARIANT_REQUIRED', 'Select a product variant.');
        }
        const variant = await tx.productVariant.findFirst({
          where: { id: input.variantId, productId: product.id, active: true },
          select: { stock: true },
        });
        if (!variant) throw new ApiError(409, 'VARIANT_UNAVAILABLE', 'The selected variant is unavailable.');
        availableStock = variant.stock;
      } else if (input.variantId) {
        throw new ApiError(400, 'INVALID_VARIANT', 'This product does not have variants.');
      }
      if (availableStock < input.quantity) {
        throw new ApiError(409, 'INSUFFICIENT_STOCK', 'The requested quantity is not available.');
      }

      const cart = await tx.cart.upsert({
        where: { userId: req.auth!.userId },
        create: { userId: req.auth!.userId },
        update: {},
      });
      const productKey = input.variantId ?? input.productId;
      const item = await tx.cartItem.upsert({
        where: { cartId_productKey: { cartId: cart.id, productKey } },
        create: {
          cartId: cart.id,
          productId: product.id,
          variantId: input.variantId,
          productKey,
          quantity: input.quantity,
        },
        update: { quantity: { increment: input.quantity } },
      });
      if (item.quantity > availableStock) {
        throw new ApiError(409, 'INSUFFICIENT_STOCK', 'The cart quantity exceeds current available stock.');
      }
      const settings = await getSettings(tx);
      const updatedCart = await tx.cart.findUniqueOrThrow({
        where: { id: cart.id },
        include: cartInclude,
      });
      return formatCart(updatedCart, settings);
    });
    res.status(201).json({ data: result });
  } catch (error) {
    next(error);
  }
});

cartRouter.patch('/items/:itemId', validateRequest(itemParamsSchema, 'params'), validateRequest(quantitySchema), async (req, res, next) => {
  try {
    const { itemId } = res.locals.validatedRequests.params as z.infer<typeof itemParamsSchema>;
    const { quantity } = res.locals.validatedRequest as z.infer<typeof quantitySchema>;
    const result = await prisma.$transaction(async (tx) => {
      const cartId = await lockUserCart(tx, req.auth!.userId);
      if (!cartId) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
      const cart = await tx.cart.findUnique({ where: { userId: req.auth!.userId } });
      if (!cart) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
      const item = await loadCartEntry(tx, itemId, cart.id);
      const updatedProduct = await tx.product.findUniqueOrThrow({
        where: { id: item.productId },
        include: {
          variants: { select: { id: true } },
          vendor: { select: { status: true, applicationStatus: true } },
          category: { select: { active: true } },
        },
      });
      const availableStock = item.variant?.stock ?? updatedProduct.stock;
      if (
        updatedProduct.status !== 'ACTIVE' ||
        updatedProduct.vendor.status !== 'ACTIVE' ||
        updatedProduct.vendor.applicationStatus !== 'APPROVED' ||
        !updatedProduct.category.active ||
        (updatedProduct.variants.length > 0 && (!item.variant || !item.variant.active)) ||
        availableStock < quantity
      ) {
        throw new ApiError(409, 'PRODUCT_UNAVAILABLE', 'The requested quantity is not currently available.');
      }
      await tx.cartItem.update({ where: { id: item.id }, data: { quantity } });
      const settings = await getSettings(tx);
      const updatedCart = await tx.cart.findUniqueOrThrow({ where: { id: cart.id }, include: cartInclude });
      return formatCart(updatedCart, settings);
    });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

cartRouter.delete('/items/:itemId', validateRequest(itemParamsSchema, 'params'), async (req, res, next) => {
  try {
    const { itemId } = res.locals.validatedRequest as z.infer<typeof itemParamsSchema>;
    const removed = await prisma.$transaction(async (tx) => {
      const cartId = await lockUserCart(tx, req.auth!.userId);
      if (!cartId) return 0;
      return (await tx.cartItem.deleteMany({ where: { id: itemId, cartId } })).count;
    });
    if (removed === 0) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

cartRouter.delete('/', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const cartId = await lockUserCart(tx, req.auth!.userId);
      if (cartId) await tx.cartItem.deleteMany({ where: { cartId } });
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

async function lockAndLoadForCheckout(tx: Prisma.TransactionClient, item: CartEntry) {
  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "products" WHERE "id" = ${item.productId}::uuid FOR UPDATE`);
  const product = await tx.product.findUnique({
    where: { id: item.productId },
    include: {
      images: { orderBy: { position: 'asc' } },
      variants: { select: { id: true } },
      vendor: {
        select: {
          id: true,
          name: true,
          status: true,
          applicationStatus: true,
          commissionRate: true,
          bankDetails: {
            select: {
              bankName: true,
              accountHolderName: true,
              accountNumber: true,
              branchName: true,
              qrCodeUrl: true,
              paymentNote: true,
              enabled: true,
            },
          },
        },
      },
      category: { select: { active: true } },
    },
  });
  if (
    !product ||
    product.status !== 'ACTIVE' ||
    product.vendor.status !== 'ACTIVE' ||
    product.vendor.applicationStatus !== 'APPROVED' ||
    !product.category.active
  ) {
    throw new ApiError(409, 'PRODUCT_UNAVAILABLE', 'A cart product is no longer available.');
  }

  let variant: {
    id: string;
    sku: string;
    attributes: Prisma.JsonValue;
    price: Prisma.Decimal;
    stock: number;
    active: boolean;
  } | null = null;
  if (product.variants.length > 0) {
    if (!item.variantId) throw new ApiError(409, 'VARIANT_REQUIRED', 'Select an available variant for each product.');
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "product_variants" WHERE "id" = ${item.variantId}::uuid AND "productId" = ${product.id}::uuid FOR UPDATE`);
    variant = await tx.productVariant.findFirst({
      where: { id: item.variantId, productId: product.id },
      select: { id: true, sku: true, attributes: true, price: true, stock: true, active: true },
    });
    if (!variant || !variant.active) throw new ApiError(409, 'VARIANT_UNAVAILABLE', 'A cart variant is no longer available.');
  } else if (item.variantId) {
    throw new ApiError(409, 'VARIANT_UNAVAILABLE', 'A cart variant is no longer available.');
  }

  const unitPrice = variant?.price ?? product.price;
  const availableStock = variant?.stock ?? product.stock;
  if (availableStock < item.quantity) {
    throw new ApiError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for ${product.name}.`);
  }
  return { item, product, variant, unitPrice };
}

cartRouter.post('/checkout', validateRequest(checkoutSchema), async (req, res, next) => {
  const keyResult = z.string().uuid().safeParse(req.get('Idempotency-Key'));
  if (!keyResult.success) {
    next(new ApiError(400, 'INVALID_IDEMPOTENCY_KEY', 'A UUID Idempotency-Key header is required.'));
    return;
  }

  try {
    const input = res.locals.validatedRequest as z.infer<typeof checkoutSchema>;
    const idempotencyKey = keyResult.data;
    const existing = await prisma.parentOrder.findUnique({
      where: { idempotencyKey },
      select: idempotentOrderSelect,
    });
    if (existing) {
      if (existing.userId !== req.auth!.userId) {
        next(new ApiError(409, 'IDEMPOTENCY_KEY_CONFLICT', 'This checkout key has already been used.'));
        return;
      }
      res.json({ data: formatCustomerOrder(existing) });
      return;
    }

    const order = await prisma.$transaction(async (tx) => {
      await lockUserCart(tx, req.auth!.userId);
      const replay = await tx.parentOrder.findUnique({
        where: { idempotencyKey },
        select: idempotentOrderSelect,
      });
      if (replay) {
        if (replay.userId !== req.auth!.userId) {
          throw new ApiError(409, 'IDEMPOTENCY_KEY_CONFLICT', 'This checkout key has already been used.');
        }
        return { order: replay, replayed: true };
      }
      const cart = await tx.cart.findUnique({
        where: { userId: req.auth!.userId },
        include: cartInclude,
      });
      if (!cart || cart.items.length === 0) throw new ApiError(400, 'CART_EMPTY', 'Add items before checkout.');

      const address = await tx.address.findFirst({
        where: { id: input.addressId, userId: req.auth!.userId },
      });
      if (!address) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Select one of your saved delivery addresses.');
      const customer = await tx.user.findUnique({
        where: { id: req.auth!.userId },
        select: { id: true, name: true, email: true },
      });
      if (!customer) throw new ApiError(401, 'UNAUTHENTICATED', 'The customer account no longer exists.');
      const settings = await getSettings(tx);

      const sortedItems = [...cart.items].sort((a, b) =>
        `${a.productId}:${a.variantId ?? ''}`.localeCompare(`${b.productId}:${b.variantId ?? ''}`)
      );
      const prepared = [];
      for (const item of sortedItems) prepared.push(await lockAndLoadForCheckout(tx, item));

      const groups = new Map<string, {
        vendor: (typeof prepared)[number]['product']['vendor'];
        items: typeof prepared;
        subtotal: Prisma.Decimal;
      }>();
      for (const entry of prepared) {
        const group = groups.get(entry.product.vendor.id) ?? {
          vendor: entry.product.vendor,
          items: [],
          subtotal: new Prisma.Decimal(0),
        };
        group.items.push(entry);
        group.subtotal = group.subtotal.add(entry.unitPrice.mul(entry.item.quantity));
        groups.set(entry.product.vendor.id, group);
      }
      for (const group of groups.values()) {
        if (!group.vendor.bankDetails?.enabled) {
          throw new ApiError(
            409,
            'VENDOR_PAYMENT_NOT_CONFIGURED',
            `${group.vendor.name} has not enabled bank transfer payments. Remove this vendor's items or try again later.`
          );
        }
      }

      const vendorTotals = [...groups.values()].map((group) => {
        const shippingFee =
          settings.freeShippingThreshold.gt(0) && group.subtotal.gte(settings.freeShippingThreshold)
            ? new Prisma.Decimal(0)
            : settings.defaultShippingFee;
        const commissionRate = group.vendor.commissionRate ?? settings.defaultCommissionRate;
        if (commissionRate.lt(0) || commissionRate.gt(100)) {
          throw new ApiError(503, 'INVALID_COMMISSION_CONFIGURATION', 'A vendor commission rate is outside the supported range.');
        }
        const commissionAmount = group.subtotal
          .mul(commissionRate)
          .div(100)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        return { ...group, shippingFee, commissionRate, commissionAmount };
      });
      const totalShipping = vendorTotals.reduce(
        (total, group) => total.add(group.shippingFee),
        new Prisma.Decimal(0)
      );
      const grandTotal = vendorTotals.reduce(
        (total, group) => total.add(group.subtotal).add(group.shippingFee),
        new Prisma.Decimal(0)
      );

      const newOrderNumber = orderNumber('SB');
      for (const entry of prepared) {
        const quantityBefore = entry.variant?.stock ?? entry.product.stock;
        if (entry.variant) {
          const updated = await tx.productVariant.update({
            where: {
              id: entry.variant.id,
              productId: entry.product.id,
              active: true,
              stock: { gte: entry.item.quantity },
            },
            data: { stock: { decrement: entry.item.quantity } },
          });
          await tx.inventoryMovement.create({
            data: {
              productId: entry.product.id,
              variantId: entry.variant.id,
              actorId: customer.id,
              quantityDelta: -entry.item.quantity,
              quantityBefore,
              quantityAfter: updated.stock,
              reason: `Checkout ${newOrderNumber}`,
            },
          });
          entry.variant.stock = updated.stock;
        } else {
          const updated = await tx.product.update({
            where: {
              id: entry.product.id,
              status: 'ACTIVE',
              stock: { gte: entry.item.quantity },
            },
            data: { stock: { decrement: entry.item.quantity } },
          });
          await tx.inventoryMovement.create({
            data: {
              productId: entry.product.id,
              actorId: customer.id,
              quantityDelta: -entry.item.quantity,
              quantityBefore,
              quantityAfter: updated.stock,
              reason: `Checkout ${newOrderNumber}`,
            },
          });
          entry.product.stock = updated.stock;
        }
      }

      const parent = await tx.parentOrder.create({
        data: {
          orderNumber: newOrderNumber,
          idempotencyKey,
          userId: customer.id,
          customerName: address.fullName,
          customerEmail: customer.email,
          customerPhone: address.phone,
          shippingAddress: {
            addressId: address.id,
            label: address.label,
            fullName: address.fullName,
            phone: address.phone,
            province: address.province,
            district: address.district,
            city: address.city,
            streetAddress: address.streetAddress,
            postalCode: address.postalCode,
          },
          grandTotal,
          totalShipping,
          status: 'PENDING',
          notes: input.notes,
        },
      });

      for (const group of vendorTotals) {
        await tx.vendorOrder.create({
          data: {
            orderNumber: orderNumber('SBV'),
            parentOrderId: parent.id,
            vendorId: group.vendor.id,
            subtotal: group.subtotal,
            shippingFee: group.shippingFee,
            total: group.subtotal.add(group.shippingFee),
            commissionRate: group.commissionRate,
            commissionAmount: group.commissionAmount,
            orderStatus: 'PENDING',
            bankDetailsSnapshot: {
              bankName: group.vendor.bankDetails!.bankName,
              accountHolderName: group.vendor.bankDetails!.accountHolderName,
              accountNumber: group.vendor.bankDetails!.accountNumber,
              branchName: group.vendor.bankDetails!.branchName,
              qrCodeUrl: group.vendor.bankDetails!.qrCodeUrl,
              paymentNote: group.vendor.bankDetails!.paymentNote,
            },
            items: {
              create: group.items.map((entry) => ({
                productId: entry.product.id,
                productName: entry.product.name,
                productImage: entry.product.images[0]?.url ?? '',
                artworkVariant: entry.product.artworkVariant,
                sku: entry.variant?.sku ?? entry.product.sku,
                quantity: entry.item.quantity,
                unitPrice: entry.unitPrice,
                lineTotal: entry.unitPrice.mul(entry.item.quantity),
                productVariantId: entry.variant?.id,
                variantAttributes: entry.variant?.attributes as Prisma.InputJsonValue | undefined,
              })),
            },
          },
        });
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return {
        order: await tx.parentOrder.findUniqueOrThrow({
          where: { id: parent.id },
          select: customerOrderSelect,
        }),
        replayed: false,
      };
    });
    res.status(order.replayed ? 200 : 201).json({ data: formatCustomerOrder(order.order) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const existing = await prisma.parentOrder.findUnique({
        where: { idempotencyKey: keyResult.data },
        select: idempotentOrderSelect,
      });
      if (existing?.userId === req.auth!.userId) {
        res.json({ data: formatCustomerOrder(existing) });
        return;
      }
      if (existing) {
        next(new ApiError(409, 'IDEMPOTENCY_KEY_CONFLICT', 'This checkout key has already been used.'));
        return;
      }
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      next(new ApiError(409, 'INSUFFICIENT_STOCK', 'One or more items no longer have enough stock.'));
      return;
    }
    next(error);
  }
});
