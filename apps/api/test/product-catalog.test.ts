import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../src/lib/prisma.js';
import { app } from '../src/app.js';

const vendorEmail = 'catalog.vendor@sajha.test';
const otherVendorEmail = 'catalog.othervendor@sajha.test';
const adminEmail = 'catalog.admin@sajha.test';
const customerEmail = 'catalog.customer@sajha.test';
const testEmails = [vendorEmail, otherVendorEmail, adminEmail, customerEmail];
const categoryPrefix = 'catalog-test-';
let vendorId = '';
let otherVendorId = '';
let categoryId = '';
let parentCategoryId = '';
let productId = '';
let productSlug = '';
let variantId = '';

async function cleanTestData() {
  const vendors = await prisma.vendor.findMany({
    where: { owner: { email: { in: testEmails } } },
    select: { id: true },
  });
  const products = await prisma.product.findMany({
    where: { vendorId: { in: vendors.map((vendor) => vendor.id) } },
    select: { id: true },
  });
  const productIds = products.map((product) => product.id);
  if (productIds.length > 0) {
    const images = await prisma.productImage.findMany({
      where: { productId: { in: productIds }, url: { startsWith: '/uploads/products/' } },
      select: { url: true },
    });
    for (const image of images) {
      await unlink(fileURLToPath(new URL(`../uploads/products/${path.basename(image.url)}`, import.meta.url)));
    }
    await prisma.inventoryMovement.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productVariant.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productImage.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  }
  const categories = await prisma.category.findMany({
    where: { slug: { startsWith: categoryPrefix } },
    select: { id: true },
  });
  const categoryIds = categories.map((category) => category.id);
  if (categoryIds.length > 0) {
    await prisma.category.deleteMany({ where: { id: { in: categoryIds }, parentId: { not: null } } });
    await prisma.category.deleteMany({ where: { id: { in: categoryIds }, parentId: null } });
  }
  if (vendors.length > 0) {
    await prisma.vendor.deleteMany({ where: { id: { in: vendors.map((vendor) => vendor.id) } } });
  }
  await prisma.authSession.deleteMany({ where: { user: { email: { in: testEmails } } } });
  await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
}

async function createVendor(email: string, name: string) {
  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone: '9800000021',
      passwordHash: await bcrypt.hash('CatalogTestPassword123', 4),
      role: 'VENDOR',
      status: 'ACTIVE',
    },
  });
  const vendor = await prisma.vendor.create({
    data: {
      ownerId: user.id,
      slug: `${name.toLowerCase().replace(/\s/g, '-')}-${user.id.slice(0, 8)}`,
      name,
      tagline: `${name} shop`,
      description: `${name} store for catalog integration testing.`,
      businessType: 'Retail',
      businessAddress: '1 Test Road',
      province: 'Bagmati',
      district: 'Kathmandu',
      city: 'Kathmandu',
      logoInitials: 'CT',
      email,
      phone: user.phone,
      status: 'ACTIVE',
      applicationStatus: 'APPROVED',
      approvedAt: new Date(),
    },
  });
  return { user, vendor };
}

async function login(email: string) {
  const response = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'CatalogTestPassword123',
  });
  expect(response.status).toBe(200);
  return response.body.data.accessToken as string;
}

async function createProduct(
  token: string,
  name: string,
  overrides: Record<string, unknown> = {}
) {
  return request(app)
    .post('/api/v1/vendor/products')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name,
      brand: 'Catalog Test',
      description: `${name} is a product used to test catalog search and inventory.`,
      sku: name.toLowerCase().replace(/\s/g, '-'),
      categoryId,
      price: 100,
      stock: 0,
      status: 'ACTIVE',
      ...overrides,
    });
}

beforeAll(async () => {
  await cleanTestData();
  const first = await createVendor(vendorEmail, 'Catalog Vendor');
  vendorId = first.vendor.id;
  const second = await createVendor(otherVendorEmail, 'Other Catalog Vendor');
  otherVendorId = second.vendor.id;

  const admin = await prisma.user.create({
    data: {
      name: 'Catalog Admin',
      email: adminEmail,
      phone: '9800000022',
      passwordHash: await bcrypt.hash('CatalogTestPassword123', 4),
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
  const customer = await prisma.user.create({
    data: {
      name: 'Catalog Customer',
      email: customerEmail,
      phone: '9800000023',
      passwordHash: await bcrypt.hash('CatalogTestPassword123', 4),
      role: 'CUSTOMER',
      status: 'ACTIVE',
    },
  });
  expect(admin.id).toBeTruthy();
  expect(customer.id).toBeTruthy();

  const parent = await prisma.category.create({
    data: {
      name: 'Catalog Test Parent',
      slug: `${categoryPrefix}parent`,
      description: 'Parent category used in catalog integration tests.',
    },
  });
  parentCategoryId = parent.id;
  const category = await prisma.category.create({
    data: {
      name: 'Catalog Test Child',
      slug: `${categoryPrefix}child`,
      description: 'Child category used in catalog integration tests.',
      parentId: parent.id,
    },
  });
  categoryId = category.id;
});

afterAll(async () => {
  await cleanTestData();
  await prisma.$disconnect();
});

describe('product catalog and inventory', () => {
  it('creates products with categories, discount pricing, draft status and images', async () => {
    const token = await login(vendorEmail);
    const created = await createProduct(token, 'Draft Cotton Shirt', {
      status: 'DRAFT',
      price: 100,
      discountPercent: 15,
      images: ['https://example.test/shirt-front.png', 'https://example.test/shirt-back.png'],
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Draft Cotton Shirt',
      status: 'DRAFT',
      price: 85,
      compareAtPrice: 100,
      discountPercent: 15,
      category: { id: categoryId },
    });
    expect(created.body.data.images).toHaveLength(2);
    productId = created.body.data.id;
    productSlug = created.body.data.slug;

    const duplicateSku = await createProduct(token, 'Different Shirt Name', {
      sku: 'draft-cotton-shirt',
    });
    expect(duplicateSku.status).toBe(409);

    const vendorProduct = await request(app)
      .get(`/api/v1/vendor/products/${productId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(vendorProduct.status).toBe(200);
  });

  it('prevents customers and other vendors from managing a product', async () => {
    const customerToken = await login(customerEmail);
    const customerCreate = await createProduct(customerToken, 'Unauthorized Product');
    expect(customerCreate.status).toBe(403);

    const otherVendorToken = await login(otherVendorEmail);
    const getOtherProduct = await request(app)
      .get(`/api/v1/vendor/products/${productId}`)
      .set('Authorization', `Bearer ${otherVendorToken}`);
    expect(getOtherProduct.status).toBe(404);
    const updateOtherProduct = await request(app)
      .patch(`/api/v1/vendor/products/${productId}`)
      .set('Authorization', `Bearer ${otherVendorToken}`)
      .send({ name: 'Unauthorized Update' });
    expect(updateOtherProduct.status).toBe(404);
    expect(otherVendorId).not.toBe(vendorId);
  });

  it('supports product variants and records atomic inventory movements', async () => {
    const token = await login(vendorEmail);
    const addedVariant = await request(app)
      .post(`/api/v1/vendor/products/${productId}/variants`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        sku: 'shirt-blue-medium',
        attributes: { color: 'Blue', size: 'M' },
        price: 120,
        discountPercent: 10,
        stock: 4,
      });
    expect(addedVariant.status).toBe(201);
    expect(addedVariant.body.data).toMatchObject({
      sku: 'shirt-blue-medium',
      price: 108,
      compareAtPrice: 120,
      stock: 4,
    });
    variantId = addedVariant.body.data.id;

    const changedVariant = await request(app)
      .patch(`/api/v1/vendor/products/${productId}/variants/${variantId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ attributes: { color: 'Blue', size: 'L' }, price: 130 });
    expect(changedVariant.status).toBe(200);
    expect(changedVariant.body.data.price).toBe(117);

    const adjustment = await request(app)
      .post(`/api/v1/vendor/products/${productId}/inventory-adjustments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ variantId, delta: -2, reason: 'Two units sold at market' });
    expect(adjustment.status).toBe(201);
    expect(adjustment.body.data).toMatchObject({
      quantityBefore: 4,
      quantityAfter: 2,
      quantityDelta: -2,
    });

    const negative = await request(app)
      .post(`/api/v1/vendor/products/${productId}/inventory-adjustments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ variantId, delta: -3, reason: 'Invalid negative stock test' });
    expect(negative.status).toBe(409);

    const movements = await request(app)
      .get(`/api/v1/vendor/products/${productId}/inventory-movements`)
      .set('Authorization', `Bearer ${token}`);
    expect(movements.status).toBe(200);
    expect(movements.body.data).toHaveLength(2);
    const lowStock = await request(app)
      .get('/api/v1/vendor/products/inventory/low-stock?threshold=2')
      .set('Authorization', `Bearer ${token}`);
    expect(lowStock.status).toBe(200);
    expect(lowStock.body.data.some((product: { id: string }) => product.id === productId)).toBe(true);
  });

  it('uploads multiple product images and archives instead of hard-deleting products', async () => {
    const token = await login(vendorEmail);
    const imageBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',
      'base64'
    );
    const first = await request(app)
      .post(`/api/v1/vendor/products/${productId}/images`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'image/png')
      .send(imageBytes);
    const second = await request(app)
      .post(`/api/v1/vendor/products/${productId}/images`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'image/png')
      .send(imageBytes);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const removed = await request(app)
      .delete(`/api/v1/vendor/products/${productId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(removed.status).toBe(204);
    const stored = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(stored.status).toBe('ARCHIVED');
  });

  it('publishes only available products and supports search, filters, sorting and pagination', async () => {
    const token = await login(vendorEmail);
    const availableOne = await createProduct(token, 'Public Cotton Shirt', {
      sku: 'public-cotton-shirt',
      price: 90,
      stock: 5,
    });
    const availableTwo = await createProduct(token, 'Public Paper Notebook', {
      sku: 'public-paper-notebook',
      price: 40,
      stock: 2,
    });
    const variantAvailable = await createProduct(token, 'Public Ceramic Mug', {
      sku: 'public-ceramic-mug',
      stock: 0,
      variants: [{
        sku: 'public-ceramic-mug-red',
        attributes: { color: 'Red', size: 'One Size' },
        price: 70,
        stock: 3,
      }],
    });
    const unavailable = await createProduct(token, 'Hidden Out Of Stock Product', {
      sku: 'hidden-out-of-stock',
      stock: 0,
    });
    const draft = await createProduct(token, 'Hidden Draft Product', {
      sku: 'hidden-draft',
      status: 'DRAFT',
    });
    expect([
      availableOne.status,
      availableTwo.status,
      variantAvailable.status,
      unavailable.status,
      draft.status,
    ]).toEqual([201, 201, 201, 201, 201]);

    const stockAdjustment = await request(app)
      .post(`/api/v1/vendor/products/${availableOne.body.data.id}/inventory-adjustments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ delta: -1, reason: 'One notebook sold' });
    expect(stockAdjustment.status).toBe(201);
    expect(stockAdjustment.body.data.quantityAfter).toBe(4);
    const lowStock = await request(app)
      .get('/api/v1/vendor/products/inventory/low-stock?threshold=4')
      .set('Authorization', `Bearer ${token}`);
    expect(lowStock.body.data.some((product: { id: string }) => product.id === availableOne.body.data.id)).toBe(true);

    const all = await request(app).get('/api/v1/products?sortBy=price_asc&page=1&pageSize=1');
    expect(all.status).toBe(200);
    expect(all.body.data.total).toBeGreaterThanOrEqual(3);
    expect(all.body.data.items).toHaveLength(1);
    expect(all.body.data.items[0].name).toBe('Public Paper Notebook');

    const search = await request(app).get('/api/v1/products?search=cotton');
    expect(search.body.data.items.map((item: { name: string }) => item.name)).toContain('Public Cotton Shirt');
    const variantSearch = await request(app).get('/api/v1/products?search=ceramic');
    expect(variantSearch.body.data.items[0].variants[0].stock).toBe(3);
    const category = await request(app).get(`/api/v1/products?categoryId=${categoryId}`);
    expect(category.body.data.items.every((item: { categoryId: string }) => item.categoryId === categoryId)).toBe(true);
    const vendorFilter = await request(app).get(`/api/v1/products?vendorId=${vendorId}`);
    expect(vendorFilter.body.data.items.every((item: { vendorId: string }) => item.vendorId === vendorId)).toBe(true);
    const priceFilter = await request(app).get('/api/v1/products?minPrice=80&maxPrice=100');
    expect(priceFilter.body.data.items.every((item: { price: number }) => item.price >= 80 && item.price <= 100)).toBe(true);
    const secondPage = await request(app).get('/api/v1/products?sortBy=price_asc&page=2&pageSize=1');
    expect(secondPage.body.data.items).toHaveLength(1);
    const unavailableFilter = await request(app).get('/api/v1/products?availability=unavailable');
    expect(unavailableFilter.body.data.total).toBe(0);

    const detail = await request(app).get(`/api/v1/products/${availableOne.body.data.slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.name).toBe('Public Cotton Shirt');
    expect((await request(app).get(`/api/v1/products/${unavailable.body.data.slug}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/products/${draft.body.data.slug}`)).status).toBe(404);
  });

  it('lets admins manage parent and child categories and safely deactivates categories', async () => {
    const adminToken = await login(adminEmail);
    const customerToken = await login(customerEmail);
    const forbidden = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Unauthorized Category', description: 'Should not be created.' });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Catalog Test Admin Category',
        description: 'Category created through the category administration endpoint.',
        slug: `${categoryPrefix}admin-category`,
        parentId: parentCategoryId,
      });
    expect(created.status).toBe(201);
    const children = await request(app).get(`/api/v1/categories?parentId=${parentCategoryId}`);
    expect(children.body.data.some((item: { id: string }) => item.id === created.body.data.id)).toBe(true);
    const parentDelete = await request(app)
      .delete(`/api/v1/admin/categories/${parentCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(parentDelete.status).toBe(409);

    const cycle = await request(app)
      .patch(`/api/v1/admin/categories/${parentCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ parentId: categoryId });
    expect(cycle.status).toBe(400);

    const updated = await request(app)
      .patch(`/api/v1/admin/categories/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false });
    expect(updated.status).toBe(200);
    expect(updated.body.data.active).toBe(false);

    const inUse = await request(app)
      .delete(`/api/v1/admin/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(inUse.status).toBe(409);

    const deactivated = await request(app)
      .patch(`/api/v1/admin/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.active).toBe(false);

    const publicCategories = await request(app).get('/api/v1/categories');
    expect(publicCategories.body.data.some((category: { id: string }) => category.id === categoryId)).toBe(false);
    expect(parentCategoryId).toBeTruthy();
    expect(vendorId).toBeTruthy();
  });
});
