import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/api-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate-request.js';

export const categoriesRouter = Router();
export const adminCategoriesRouter = Router();

const categoryIdSchema = z.object({ categoryId: z.string().uuid() });
const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(2000),
  slug: z.string().trim().min(2).max(150).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  image: z.string().url().nullable().optional(),
  accentTone: z.string().trim().min(1).max(100).optional(),
  parentId: z.string().uuid().nullable().optional(),
  active: z.boolean().default(true),
});
const updateCategorySchema = createCategorySchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'At least one category field is required.'
);
const publicCategoryQuerySchema = z.object({ parentId: z.string().uuid().optional() });

function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || `category-${crypto.randomUUID().slice(0, 8)}`;
}

async function validateParent(categoryId: string | undefined, parentId: string | null | undefined) {
  if (parentId === undefined || parentId === null) return;
  if (parentId === categoryId) {
    throw new ApiError(400, 'INVALID_CATEGORY_PARENT', 'A category cannot be its own parent.');
  }
  const visited = new Set<string>();
  let currentId: string | null = parentId;
  while (currentId) {
    if (currentId === categoryId) {
      throw new ApiError(400, 'INVALID_CATEGORY_PARENT', 'Category hierarchy cannot contain a cycle.');
    }
    if (visited.has(currentId)) {
      throw new ApiError(400, 'INVALID_CATEGORY_PARENT', 'Category hierarchy contains a cycle.');
    }
    visited.add(currentId);
    const current: { id: string; parentId: string | null } | null = await prisma.category.findUnique({
      where: { id: currentId },
      select: { id: true, parentId: true },
    });
    if (!current || !(await prisma.category.findFirst({ where: { id: current.id, active: true }, select: { id: true } }))) {
      throw new ApiError(400, 'INVALID_CATEGORY_PARENT', 'Parent category must exist and be active.');
    }
    currentId = current.parentId;
  }
}

categoriesRouter.get('/', async (req, res, next) => {
  try {
    const parsed = publicCategoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      next(new ApiError(400, 'VALIDATION_ERROR', 'Category query validation failed.'));
      return;
    }
    const categories = await prisma.category.findMany({
      where: { active: true, ...(parsed.data.parentId ? { parentId: parsed.data.parentId } : {}) },
      orderBy: { name: 'asc' },
      select: { id: true, slug: true, name: true, description: true, image: true, accentTone: true, parentId: true },
    });
    res.json({ data: categories });
  } catch (error) {
    next(error);
  }
});

adminCategoriesRouter.use(requireAuth, requireRole('ADMIN'));

adminCategoriesRouter.get('/', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    res.json({ data: categories });
  } catch (error) {
    next(error);
  }
});

adminCategoriesRouter.post('/', validateRequest(createCategorySchema), async (_req, res, next) => {
  try {
    const input = res.locals.validatedRequest as z.infer<typeof createCategorySchema>;
    await validateParent(undefined, input.parentId);
    const category = await prisma.category.create({
      data: { ...input, slug: input.slug ?? slugify(input.name) },
    });
    res.status(201).json({ data: category });
  } catch (error) {
    next(error);
  }
});

adminCategoriesRouter.patch(
  '/:categoryId',
  validateRequest(categoryIdSchema, 'params'),
  validateRequest(updateCategorySchema),
  async (_req, res, next) => {
    try {
      const { categoryId } = res.locals.validatedRequests.params as z.infer<typeof categoryIdSchema>;
      const input = res.locals.validatedRequest as z.infer<typeof updateCategorySchema>;
      const existing = await prisma.category.findUnique({ where: { id: categoryId } });
      if (!existing) {
        next(new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.'));
        return;
      }
      if (input.active === false) {
        const activeChildren = await prisma.category.count({
          where: { parentId: categoryId, active: true },
        });
        if (activeChildren > 0) {
          next(new ApiError(409, 'CATEGORY_HAS_ACTIVE_CHILDREN', 'Deactivate child categories first.'));
          return;
        }
      }
      if (input.parentId !== undefined) await validateParent(categoryId, input.parentId);
      const category = await prisma.category.update({
        where: { id: categoryId },
        data: {
          ...input,
          ...(input.name && input.slug === undefined ? { slug: slugify(input.name) } : {}),
        },
      });
      res.json({ data: category });
    } catch (error) {
      next(error);
    }
  }
);

adminCategoriesRouter.delete(
  '/:categoryId',
  validateRequest(categoryIdSchema, 'params'),
  async (_req, res, next) => {
    try {
      const { categoryId } = res.locals.validatedRequest as z.infer<typeof categoryIdSchema>;
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
        include: { _count: { select: { products: true, children: true } } },
      });
      if (!category) {
        next(new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.'));
        return;
      }
      if (category._count.products > 0) {
        next(new ApiError(409, 'CATEGORY_IN_USE', 'Category has products; deactivate it instead of deleting it.'));
        return;
      }
      const activeChildren = await prisma.category.count({
        where: { parentId: categoryId, active: true },
      });
      if (activeChildren > 0) {
        next(new ApiError(409, 'CATEGORY_HAS_ACTIVE_CHILDREN', 'Deactivate child categories first.'));
        return;
      }
      const deactivated = await prisma.category.update({
        where: { id: categoryId },
        data: { active: false },
      });
      res.json({ data: { id: deactivated.id, active: deactivated.active } });
    } catch (error) {
      next(error);
    }
  }
);
