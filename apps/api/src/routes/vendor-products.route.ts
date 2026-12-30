import crypto from 'node:crypto';
import express from 'express';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { saveUploadedImage } from '../lib/media-storage.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const vendorProductsRouter = Router();

const productStatuses = ['DRAFT', 'ACTIVE', 'PENDING_REVIEW'] as const;
const attributesSchema = z.record(
  z.string().trim().min(1).max(40),
  z.string().trim().min(1).max(100)
).refine((attributes) => Object.keys(attributes).length >= 1 && Object.keys(attributes).length <= 12, {
  message: 'A variant must have between 1 and 12 attributes.',
});

const variantInputSchema = z.object({
  sku: z.string().trim().min(1).max(100),
  attributes: attributesSchema,
  price: z.number().positive().max(100000000),
  discountPercent: z.number().min(0).max(90).default(0),
  stock: z.number().int().min(0).max(1000000).default(0),
  active: z.boolean().default(true),
});

const productFieldsSchema = z.object({
  name: z.string().trim().min(2).max(200),
  brand: z.string().trim().min(1).max(150),
  description: z.string().trim().min(10).max(10000),
  highlights: z.array(z.string().trim().min(1).max(250)).max(20).default([]),
  sku: z.string().trim().min(1).max(100),
  categoryId: z.string().uuid(),
  price: z.number().positive().max(100000000),
  discountPercent: z.number().min(0).max(90).default(0),
  stock: z.number().int().min(0).max(1000000).default(0),
  status: z.enum(productStatuses).default('DRAFT'),
  images: z.array(z.string().url()).max(8).default([]),
  variants: z.array(variantInputSchema).max(50).default([]),
});
const createProductSchema = productFieldsSchema.refine((value) => value.variants.length === 0 || value.stock === 0, {
  message: 'Set stock on variants instead of the parent product when variants are present.',
  path: ['stock'],
});

const updateProductSchema = productFieldsSchema.partial().omit({ variants: true, stock: true }).refine(
  (value) => Object.keys(value).length > 0,
  'At least one product field is required.'
);

const productIdSchema = z.object({ productId: z.string().uuid() });

const variantParamsSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
});

const updateVariantSchema = z.object({
  sku: z.string().trim().min(1).max(100).optional(),
  attributes: attributesSchema.optional(),
  price: z.number().positive().max(100000000).optional(),
  discountPercent: z.number().min(0).max(90).optional(),
  active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one variant field is required.');

const inventorySchema = z.object({
  variantId: z.string().uuid().optional(),
  delta: z.number().int().min(-1000000).max(1000000).refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(500),
});

const imageParamsSchema = z.object({ productId: z.string().uuid() });
const lowStockQuerySchema = z.object({
  threshold: z.coerce.number().int().min(1).max(1000000).default(5),
});

function moneyFields(price: number, discountPercent: number) {
  const amount = new Prisma.Decimal(price.toFixed(2));
  const discounted = new Prisma.Decimal(
    (Math.round(price * (100 - discountPercent)) / 100).toFixed(2)
  );
  return {
    price: discounted,
    compareAtPrice: discountPercent > 0 ? amount : null,
  };
}

function currentDiscount(price: Prisma.Decimal, compareAtPrice: Prisma.Decimal | null) {
  if (!compareAtPrice || compareAtPrice.lte(price)) return 0;
  return Number(
    (((compareAtPrice.toNumber() - price.toNumber()) / compareAtPrice.toNumber()) * 100).toFixed(2)
  );
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'product';
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

function productResponse<T extends {
  price: Prisma.Decimal;
  compareAtPrice: Prisma.Decimal | null;
  variants: Array<{ price: Prisma.Decimal; compareAtPrice: Prisma.Decimal | null }>;
  rating: Prisma.Decimal;
}>(product: T) {
  return {
    ...product,
    price: product.price.toNumber(),
    compareAtPrice: product.compareAtPrice?.toNumber() ?? null,
    discountPercent: currentDiscount(product.price, product.compareAtPrice),
    rating: product.rating.toNumber(),
    variants: product.variants.map((variant) => ({
      ...variant,
      price: variant.price.toNumber(),
      compareAtPrice: variant.compareAtPrice?.toNumber() ?? null,
      discountPercent: currentDiscount(variant.price, variant.compareAtPrice),
    })),
  };
}

function variantResponse<T extends {
  price: Prisma.Decimal;
  compareAtPrice: Prisma.Decimal | null;
}>(variant: T) {
  return {
    ...variant,
    price: variant.price.toNumber(),
    compareAtPrice: variant.compareAtPrice?.toNumber() ?? null,
    discountPercent: currentDiscount(variant.price, variant.compareAtPrice),
  };
}

async function getOwnedProduct(productId: string, vendorId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, vendorId },
    include: {
      images: { orderBy: { position: 'asc' } },
      variants: { orderBy: { createdAt: 'asc' } },
      category: { select: { id: true, name: true, slug: true, active: true } },
    },
  });
  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  return product;
}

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

vendorProductsRouter.use(requireAuth, requireRole('VENDOR'));

vendorProductsRouter.post('/', validateRequest(createProductSchema), async (req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(req.auth!.userId);
    const input = res.locals.validatedRequest as z.infer<typeof createProductSchema>;
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, active: true },
      select: { id: true },
    });
    if (!category) {
      next(new ApiError(400, 'INVALID_CATEGORY', 'Select an active product category.'));
      return;
    }

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          vendorId,
          categoryId: input.categoryId,
          slug: slugify(input.name),
          name: input.name,
          brand: input.brand,
          description: input.description,
          highlights: input.highlights,
          sku: input.sku,
          ...moneyFields(input.price, input.discountPercent),
          stock: input.variants.length === 0 ? input.stock : 0,
          status: input.status,
          ...(input.images.length > 0
            ? { images: { create: input.images.map((url, position) => ({ url, position })) } }
            : {}),
        },
      });

      for (const variantInput of input.variants) {
        const variant = await tx.productVariant.create({
          data: {
            productId: created.id,
            sku: variantInput.sku,
            attributes: variantInput.attributes,
            ...moneyFields(variantInput.price, variantInput.discountPercent),
            stock: variantInput.stock,
            active: variantInput.active,
          },
        });
        if (variant.stock > 0) {
          await tx.inventoryMovement.create({
            data: {
              productId: created.id,
              variantId: variant.id,
              actorId: req.auth!.userId,
              quantityDelta: variant.stock,
              quantityBefore: 0,
              quantityAfter: variant.stock,
              reason: 'Initial variant stock',
            },
          });
        }
      }

      if (created.stock > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: created.id,
            actorId: req.auth!.userId,
            quantityDelta: created.stock,
            quantityBefore: 0,
            quantityAfter: created.stock,
            reason: 'Initial product stock',
          },
        });
      }

      return tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          images: { orderBy: { position: 'asc' } },
          variants: { orderBy: { createdAt: 'asc' } },
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    });
    res.status(201).json({ data: productResponse(product) });
  } catch (error) {
    next(error);
  }
});

vendorProductsRouter.get('/', async (req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(req.auth!.userId);
    const products = await prisma.product.findMany({
      where: { vendorId, status: { not: 'ARCHIVED' } },
      orderBy: { updatedAt: 'desc' },
      include: {
        images: { orderBy: { position: 'asc' } },
        variants: { orderBy: { createdAt: 'asc' } },
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    res.json({ data: products.map(productResponse) });
  } catch (error) {
    next(error);
  }
});

vendorProductsRouter.get('/inventory/low-stock', validateRequest(lowStockQuerySchema, 'query'), async (req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(req.auth!.userId);
    const { threshold } = res.locals.validatedRequest as z.infer<typeof lowStockQuerySchema>;
    const products = await prisma.product.findMany({
      where: {
        vendorId,
        status: { not: 'ARCHIVED' },
        OR: [
          { stock: { gt: 0, lte: threshold } },
          { variants: { some: { active: true, stock: { gt: 0, lte: threshold } } } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        images: { orderBy: { position: 'asc' } },
        variants: { where: { active: true, stock: { gt: 0, lte: threshold } } },
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    res.json({
      data: products.map((product) => ({
        ...productResponse(product),
        lowStock: {
          productStock: product.variants.length === 0 && product.stock > 0 && product.stock <= threshold,
          threshold,
        },
      })),
    });
  } catch (error) {
    next(error);
  }
});

vendorProductsRouter.get('/:productId', validateRequest(productIdSchema, 'params'), async (_req, res, next) => {
  try {
    const vendorId = await getApprovedVendorId(res.req.auth!.userId);
    const { productId } = res.locals.validatedRequest as z.infer<typeof productIdSchema>;
    res.json({ data: productResponse(await getOwnedProduct(productId, vendorId)) });
  } catch (error) {
    next(error);
  }
});

vendorProductsRouter.patch(
  '/:productId',
  validateRequest(productIdSchema, 'params'),
  validateRequest(updateProductSchema),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { productId } = res.locals.validatedRequests.params as z.infer<typeof productIdSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof updateProductSchema>;
      const existing = await prisma.product.findFirst({ where: { id: productId, vendorId } });
      if (!existing) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      if (input.categoryId || input.status === 'ACTIVE') {
        const category = await prisma.category.findFirst({
          where: { id: input.categoryId ?? existing.categoryId, active: true },
          select: { id: true },
        });
        if (!category) {
          next(new ApiError(400, 'INVALID_CATEGORY', 'Select an active product category.'));
          return;
        }
      }

      const listPrice = input.price ?? existing.compareAtPrice?.toNumber() ?? existing.price.toNumber();
      const discount = input.discountPercent ??
        currentDiscount(existing.price, existing.compareAtPrice);
      const updates = {
        ...(input.name !== undefined ? { name: input.name, slug: slugify(input.name) } : {}),
        ...(input.brand !== undefined ? { brand: input.brand } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.highlights !== undefined ? { highlights: input.highlights } : {}),
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.price !== undefined || input.discountPercent !== undefined
          ? moneyFields(listPrice, discount)
          : {}),
      };

      const updated = await prisma.$transaction(async (tx) => {
        const product = await tx.product.update({
          where: { id: productId, vendorId },
          data: updates,
        });
        if (input.images !== undefined) {
          await tx.productImage.deleteMany({ where: { productId } });
          if (input.images.length > 0) {
            await tx.productImage.createMany({
              data: input.images.map((url, position) => ({ productId, url, position })),
            });
          }
        }
        return tx.product.findUniqueOrThrow({
          where: { id: product.id },
          include: {
            images: { orderBy: { position: 'asc' } },
            variants: { orderBy: { createdAt: 'asc' } },
            category: { select: { id: true, name: true, slug: true } },
          },
        });
      });
      res.json({ data: productResponse(updated) });
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.delete(
  '/:productId',
  validateRequest(productIdSchema, 'params'),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { productId } = res.locals.validatedRequest as z.infer<typeof productIdSchema>;
      const result = await prisma.product.updateMany({
        where: { id: productId, vendorId, status: { not: 'ARCHIVED' } },
        data: { status: 'ARCHIVED' },
      });
      if (result.count === 0) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.post(
  '/:productId/variants',
  validateRequest(productIdSchema, 'params'),
  validateRequest(variantInputSchema),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { productId } = res.locals.validatedRequests.params as z.infer<typeof productIdSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof variantInputSchema>;
      const product = await prisma.product.findFirst({ where: { id: productId, vendorId } });
      if (!product || product.status === 'ARCHIVED') {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      if (product.stock > 0) {
        next(new ApiError(409, 'PARENT_STOCK_EXISTS', 'Clear parent product stock before adding variants.'));
        return;
      }
      const variant = await prisma.$transaction(async (tx) => {
        const created = await tx.productVariant.create({
          data: {
            productId,
            sku: input.sku,
            attributes: input.attributes,
            ...moneyFields(input.price, input.discountPercent),
            stock: input.stock,
            active: input.active,
          },
        });
        if (created.stock > 0) {
          await tx.inventoryMovement.create({
            data: {
              productId,
              variantId: created.id,
              actorId: req.auth!.userId,
              quantityDelta: created.stock,
              quantityBefore: 0,
              quantityAfter: created.stock,
              reason: 'Initial variant stock',
            },
          });
        }
        return created;
      });
      res.status(201).json({ data: variantResponse(variant) });
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.patch(
  '/:productId/variants/:variantId',
  validateRequest(variantParamsSchema, 'params'),
  validateRequest(updateVariantSchema),
  async (_req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(res.req.auth!.userId);
      const { productId, variantId } = res.locals.validatedRequests.params as z.infer<typeof variantParamsSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof updateVariantSchema>;
      const product = await prisma.product.findFirst({ where: { id: productId, vendorId } });
      if (!product || product.status === 'ARCHIVED') {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      const existing = await prisma.productVariant.findFirst({ where: { id: variantId, productId } });
      if (!existing) {
        next(new ApiError(404, 'VARIANT_NOT_FOUND', 'Product variant not found.'));
        return;
      }
      const listPrice = input.price ?? existing.compareAtPrice?.toNumber() ?? existing.price.toNumber();
      const discount = input.discountPercent ?? currentDiscount(existing.price, existing.compareAtPrice);
      const variant = await prisma.productVariant.update({
        where: { id: variantId, productId },
        data: {
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.attributes !== undefined ? { attributes: input.attributes } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          ...(input.price !== undefined || input.discountPercent !== undefined
            ? moneyFields(listPrice, discount)
            : {}),
        },
      });
      res.json({ data: variantResponse(variant) });
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.delete(
  '/:productId/variants/:variantId',
  validateRequest(variantParamsSchema, 'params'),
  async (_req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(res.req.auth!.userId);
      const { productId, variantId } = res.locals.validatedRequest as z.infer<typeof variantParamsSchema>;
      const product = await prisma.product.findFirst({ where: { id: productId, vendorId } });
      if (!product) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      const result = await prisma.productVariant.updateMany({
        where: { id: variantId, productId, active: true },
        data: { active: false },
      });
      if (result.count === 0) {
        next(new ApiError(404, 'VARIANT_NOT_FOUND', 'Product variant not found.'));
        return;
      }
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.post(
  '/:productId/inventory-adjustments',
  validateRequest(productIdSchema, 'params'),
  validateRequest(inventorySchema),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { productId } = res.locals.validatedRequests.params as z.infer<typeof productIdSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof inventorySchema>;
      const product = await prisma.product.findFirst({
        where: { id: productId, vendorId, status: { not: 'ARCHIVED' } },
        include: { variants: { select: { id: true, active: true } } },
      });
      if (!product) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      if (product.variants.length > 0 && !input.variantId) {
        next(new ApiError(400, 'VARIANT_REQUIRED', 'Specify a variant when adjusting variant inventory.'));
        return;
      }
      if (input.variantId && !product.variants.some((variant) => variant.id === input.variantId && variant.active)) {
        next(new ApiError(404, 'VARIANT_NOT_FOUND', 'Active product variant not found.'));
        return;
      }

      const movement = await prisma.$transaction(async (tx) => {
        let before: number;
        let after: number;
        if (input.variantId) {
          const variant = await tx.productVariant.update({
            where: {
              id: input.variantId,
              productId,
              active: true,
              stock: { gte: Math.max(0, -input.delta) },
            },
            data: { stock: { increment: input.delta } },
          });
          after = variant.stock;
          before = after - input.delta;
        } else {
          const updatedProduct = await tx.product.update({
            where: {
              id: productId,
              vendorId,
              stock: { gte: Math.max(0, -input.delta) },
            },
            data: { stock: { increment: input.delta } },
          });
          after = updatedProduct.stock;
          before = after - input.delta;
        }
        return tx.inventoryMovement.create({
          data: {
            productId,
            variantId: input.variantId,
            actorId: req.auth!.userId,
            quantityDelta: input.delta,
            quantityBefore: before,
            quantityAfter: after,
            reason: input.reason,
          },
        });
      });
      res.status(201).json({ data: movement });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        next(new ApiError(409, 'INSUFFICIENT_STOCK', 'Inventory cannot become negative.'));
        return;
      }
      next(error);
    }
  }
);

vendorProductsRouter.get(
  '/:productId/inventory-movements',
  validateRequest(productIdSchema, 'params'),
  async (_req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(res.req.auth!.userId);
      const { productId } = res.locals.validatedRequest as z.infer<typeof productIdSchema>;
      const product = await prisma.product.findFirst({ where: { id: productId, vendorId } });
      if (!product) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      const movements = await prisma.inventoryMovement.findMany({
        where: { productId },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ data: movements });
    } catch (error) {
      next(error);
    }
  }
);

vendorProductsRouter.post(
  '/:productId/images',
  validateRequest(imageParamsSchema, 'params'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
  async (req, res, next) => {
    try {
      const vendorId = await getApprovedVendorId(req.auth!.userId);
      const { productId } = res.locals.validatedRequest as z.infer<typeof imageParamsSchema>;
      const product = await prisma.product.findFirst({
        where: { id: productId, vendorId, status: { not: 'ARCHIVED' } },
        include: { images: { select: { id: true } } },
      });
      if (!product) {
        next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
        return;
      }
      if (product.images.length >= 8) {
        next(new ApiError(409, 'IMAGE_LIMIT_REACHED', 'A product can have at most 8 images.'));
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        next(new ApiError(400, 'INVALID_IMAGE', 'Upload a PNG, JPEG, or WebP image.'));
        return;
      }
      const url = await saveUploadedImage(
        req.body,
        req.get('content-type')?.split(';')[0].trim().toLowerCase(),
        'products',
        product.id
      );
      const image = await prisma.productImage.create({
        data: { productId, url, position: product.images.length },
      });
      res.status(201).json({ data: image });
    } catch (error) {
      next(error);
    }
  }
);
