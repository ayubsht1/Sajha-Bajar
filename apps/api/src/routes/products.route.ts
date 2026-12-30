import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';

export const productsRouter = Router();

const catalogQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  categoryId: z.string().uuid().optional(),
  vendorId: z.string().uuid().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  availability: z.enum(['available', 'unavailable']).default('available'),
  sortBy: z.enum(['price_asc', 'price_desc', 'newest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine(
  (query) => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice,
  { message: 'minPrice must not be greater than maxPrice.', path: ['minPrice'] }
);

const slugSchema = z.object({ slug: z.string().min(1).max(250) });

function publicAvailabilityWhere() {
  return {
    OR: [
      { stock: { gt: 0 } },
      { variants: { some: { active: true, stock: { gt: 0 } } } },
    ],
  };
}

function catalogInclude() {
  return {
    images: { orderBy: { position: 'asc' as const } },
    variants: {
      where: { active: true, stock: { gt: 0 } },
      orderBy: { createdAt: 'asc' as const },
    },
    category: { select: { id: true, name: true, slug: true } },
    vendor: { select: { id: true, slug: true, name: true, city: true } },
  };
}

function serialize(product: {
  price: Prisma.Decimal;
  compareAtPrice: Prisma.Decimal | null;
  rating: Prisma.Decimal;
  variants: Array<{
    price: Prisma.Decimal;
    compareAtPrice: Prisma.Decimal | null;
  }>;
}) {
  return {
    ...product,
    price: product.price.toNumber(),
    compareAtPrice: product.compareAtPrice?.toNumber() ?? null,
    rating: product.rating.toNumber(),
    discountPercent: product.compareAtPrice && product.compareAtPrice.gt(product.price)
      ? Number((((product.compareAtPrice.toNumber() - product.price.toNumber()) / product.compareAtPrice.toNumber()) * 100).toFixed(2))
      : 0,
    variants: product.variants.map((variant) => ({
      ...variant,
      price: variant.price.toNumber(),
      compareAtPrice: variant.compareAtPrice?.toNumber() ?? null,
      discountPercent: variant.compareAtPrice && variant.compareAtPrice.gt(variant.price)
        ? Number((((variant.compareAtPrice.toNumber() - variant.price.toNumber()) / variant.compareAtPrice.toNumber()) * 100).toFixed(2))
        : 0,
    })),
  };
}

productsRouter.get('/', async (req, res, next) => {
  try {
    const parsed = catalogQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      next(new ApiError(
        400,
        'VALIDATION_ERROR',
        'Catalog query validation failed.',
        parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message }))
      ));
      return;
    }
    const query = parsed.data;
    if (query.availability === 'unavailable') {
      res.json({ data: { items: [], total: 0, page: query.page, totalPages: 0 } });
      return;
    }

    const where = {
      status: 'ACTIVE' as const,
      category: { active: true },
      vendor: { status: 'ACTIVE' as const, applicationStatus: 'APPROVED' as const },
      AND: [
        publicAvailabilityWhere(),
        ...(query.search
          ? [{
              OR: [
                { name: { contains: query.search, mode: 'insensitive' as const } },
                { description: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }]
          : []),
      ],
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.vendorId ? { vendorId: query.vendorId } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            price: {
              ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
              ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
    };
    const orderBy =
      query.sortBy === 'price_asc'
        ? [{ price: 'asc' as const }, { createdAt: 'desc' as const }]
        : query.sortBy === 'price_desc'
          ? [{ price: 'desc' as const }, { createdAt: 'desc' as const }]
          : [{ createdAt: 'desc' as const }];
    const [products, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: catalogInclude(),
      }),
      prisma.product.count({ where }),
    ]);
    res.json({
      data: {
        items: products.map(serialize),
        total,
        page: query.page,
        totalPages: Math.ceil(total / query.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

productsRouter.get('/:slug', async (req, res, next) => {
  try {
    const parsed = slugSchema.safeParse(req.params);
    if (!parsed.success) {
      next(new ApiError(400, 'VALIDATION_ERROR', 'A valid product slug is required.'));
      return;
    }
    const product = await prisma.product.findFirst({
      where: {
        slug: parsed.data.slug,
        status: 'ACTIVE',
        category: { active: true },
        vendor: { status: 'ACTIVE', applicationStatus: 'APPROVED' },
        ...publicAvailabilityWhere(),
      },
      include: catalogInclude(),
    });
    if (!product) {
      next(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'));
      return;
    }
    res.json({ data: serialize(product) });
  } catch (error) {
    next(error);
  }
});
