import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const emails = [
  'checkout.customer@sajha.test',
  'checkout.other@sajha.test',
  'checkout.vendor-one@sajha.test',
  'checkout.vendor-two@sajha.test',
  'checkout.admin@sajha.test',
];
let customerId = '';
let otherCustomerId = '';
let vendorOneId = '';
let vendorTwoId = '';
let categoryId = '';
let baseProductId = '';
let secondProductId = '';
let variantId = '';
let rollbackProductId = '';
let concurrentProductId = '';
let originalSettings: Prisma.PlatformSettings | null = null;
const uploadedReceiptPaths: string[] = [];

async function cleanTestData() {
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { id: true },
  });
  const userIds = users.map((user) => user.id);
  const orders = await prisma.parentOrder.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const orderIds = orders.map((order) => order.id);
  if (orderIds.length > 0) {
    await prisma.vendorOrder.deleteMany({ where: { parentOrderId: { in: orderIds } } });
    await prisma.parentOrder.deleteMany({ where: { id: { in: orderIds } } });
  }
  if (userIds.length > 0) {
    await prisma.cartItem.deleteMany({ where: { cart: { userId: { in: userIds } } } });
    await prisma.cart.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.address.deleteMany({ where: { userId: { in: userIds } } });
  }
  const vendors = await prisma.vendor.findMany({
    where: { owner: { email: { in: emails } } },
    select: { id: true },
  });
  const vendorIds = vendors.map((vendor) => vendor.id);
  const products = await prisma.product.findMany({
    where: { vendorId: { in: vendorIds } },
    select: { id: true },
  });
  const productIds = products.map((product) => product.id);
  if (productIds.length > 0) {
    await prisma.inventoryMovement.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productVariant.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productImage.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  }
  if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } });
  if (vendorIds.length > 0) await prisma.vendor.deleteMany({ where: { id: { in: vendorIds } } });
  if (userIds.length > 0) {
    await prisma.authSession.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
}

async function createUser(index: number, role: 'CUSTOMER' | 'VENDOR' | 'ADMIN') {
  return prisma.user.create({
    data: {
      name: `Checkout ${role} ${index}`,
      email: emails[index],
      phone: `98000001${String(index).padStart(2, '0')}`,
      passwordHash: await bcrypt.hash('CheckoutTestPassword123', 4),
      role,
      status: 'ACTIVE',
    },
  });
}

async function createVendor(ownerId: string, index: number) {
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
  return prisma.vendor.create({
    data: {
      ownerId,
      slug: `checkout-vendor-${index}-${ownerId.slice(0, 8)}`,
      name: `Checkout Vendor ${index}`,
      tagline: 'Checkout test store',
      description: 'A vendor fixture for checkout integration tests.',
      city: 'Kathmandu',
      logoInitials: 'CT',
      email: owner.email,
      phone: owner.phone,
      status: 'ACTIVE',
      applicationStatus: 'APPROVED',
      approvedAt: new Date(),
      bankDetails: {
        create: {
          bankName: 'Test Bank',
          accountHolderName: owner.name,
          accountNumber: `TEST-${index}`,
          branchName: 'Kathmandu',
          enabled: true,
        },
      },
    },
  });
}

async function createProduct(vendorId: string, name: string, sku: string, price: string, stock: number) {
  const product = await prisma.product.create({
    data: {
      vendorId,
      categoryId,
      slug: `${sku}-${crypto.randomUUID().slice(0, 8)}`,
      name,
      brand: 'Checkout Test',
      description: `${name} is used by checkout integration tests.`,
      sku,
      price: new Prisma.Decimal(price),
      stock,
      status: 'ACTIVE',
    },
  });
  if (stock > 0) {
    await prisma.inventoryMovement.create({
      data: {
        productId: product.id,
        actorId: (await prisma.vendor.findUniqueOrThrow({ where: { id: vendorId } })).ownerId,
        quantityDelta: stock,
        quantityBefore: 0,
        quantityAfter: stock,
        reason: 'Checkout fixture stock',
      },
    });
  }
  return product;
}

async function createAddress(userId: string) {
  return prisma.address.create({
    data: {
      userId,
      label: 'Home',
      fullName: 'Checkout Customer',
      phone: '9800000199',
      province: 'Bagmati',
      district: 'Kathmandu',
      city: 'Kathmandu',
      streetAddress: '1 Checkout Road',
      postalCode: '44600',
      isDefault: true,
    },
  });
}

async function login(email: string) {
  const response = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'CheckoutTestPassword123',
  });
  expect(response.status).toBe(200);
  return response.body.data.accessToken as string;
}

async function addItem(token: string, productId: string, quantity: number, variant?: string) {
  return request(app)
    .post('/api/v1/cart/items')
    .set('Authorization', `Bearer ${token}`)
    .send({ productId, ...(variant ? { variantId: variant } : {}), quantity });
}

async function checkout(token: string, addressId: string, key = crypto.randomUUID()) {
  return request(app)
    .post('/api/v1/cart/checkout')
    .set('Authorization', `Bearer ${token}`)
    .set('Idempotency-Key', key)
    .send({ addressId });
}

beforeAll(async () => {
  await cleanTestData();
  originalSettings = await prisma.platformSettings.findUnique({ where: { id: 'platform' } });
  const customer = await createUser(0, 'CUSTOMER');
  customerId = customer.id;
  const otherCustomer = await createUser(1, 'CUSTOMER');
  otherCustomerId = otherCustomer.id;
  const vendorOneUser = await createUser(2, 'VENDOR');
  const vendorTwoUser = await createUser(3, 'VENDOR');
  const adminUser = await createUser(4, 'ADMIN');
  const vendorOne = await createVendor(vendorOneUser.id, 1);
  const vendorTwo = await createVendor(vendorTwoUser.id, 2);
  vendorOneId = vendorOne.id;
  vendorTwoId = vendorTwo.id;
  const category = await prisma.category.create({
    data: {
      name: 'Checkout Test Category',
      slug: 'checkout-test-category',
      description: 'Category for cart and checkout tests.',
    },
  });
  categoryId = category.id;
  const baseProduct = await createProduct(vendorOneId, 'Checkout Mug', 'checkout-mug', '100.00', 10);
  baseProductId = baseProduct.id;
  const secondProduct = await createProduct(vendorTwoId, 'Checkout Tea', 'checkout-tea', '70.00', 0);
  secondProductId = secondProduct.id;
  const variant = await prisma.productVariant.create({
    data: {
      productId: secondProductId,
      sku: 'checkout-tea-green',
      attributes: { color: 'Green', weight: '100g' },
      price: new Prisma.Decimal('50.00'),
      stock: 5,
    },
  });
  variantId = variant.id;
  await prisma.inventoryMovement.create({
    data: {
      productId: secondProductId,
      variantId,
      actorId: vendorTwoUser.id,
      quantityDelta: 5,
      quantityBefore: 0,
      quantityAfter: 5,
      reason: 'Checkout fixture variant stock',
    },
  });
  const rollbackProduct = await createProduct(vendorOneId, 'Rollback Product', 'rollback-product', '10.00', 2);
  rollbackProductId = rollbackProduct.id;
  const concurrentProduct = await createProduct(vendorOneId, 'Concurrent Product', 'concurrent-product', '30.00', 2);
  concurrentProductId = concurrentProduct.id;
  await createAddress(customerId);
  await createAddress(otherCustomerId);
  expect(adminUser.id).toBeTruthy();
});

afterAll(async () => {
  await Promise.all(uploadedReceiptPaths.map((file) => unlink(file)));
  await cleanTestData();
  if (originalSettings) {
    const {
      id,
      platformName,
      supportEmail,
      supportPhone,
      defaultCommissionRate,
      defaultShippingFee,
      freeShippingThreshold,
      announcementText,
      showAnnouncement,
      allowNewVendorRegistrations,
    } = originalSettings;
    await prisma.platformSettings.upsert({
      where: { id },
      create: {
        id,
        platformName,
        supportEmail,
        supportPhone,
        defaultCommissionRate,
        defaultShippingFee,
        freeShippingThreshold,
        announcementText,
        showAnnouncement,
        allowNewVendorRegistrations,
      },
      update: {
        platformName,
        supportEmail,
        supportPhone,
        defaultCommissionRate,
        defaultShippingFee,
        freeShippingThreshold,
        announcementText,
        showAnnouncement,
        allowNewVendorRegistrations,
      },
    });
  } else {
    await prisma.platformSettings.deleteMany({ where: { id: 'platform' } });
  }
  await prisma.$disconnect();
});

describe('shopping cart and checkout', () => {
  it('configures checkout pricing only through the admin API', async () => {
    const adminToken = await login(emails[4]);
    const settings = await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        platformName: 'Sajha Bazaar Test',
        supportEmail: 'support@sajha.test',
        supportPhone: '9800000000',
        defaultCommissionRate: 10,
        defaultShippingFee: 20,
        freeShippingThreshold: 1000,
        announcementText: '',
      });
    expect(settings.status).toBe(200);
    expect(settings.body.data.defaultShippingFee).toBe(20);
    const customerToken = await login(emails[0]);
    const forbidden = await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(settings.body.data);
    expect(forbidden.status).toBe(403);
  });

  it('supports cart CRUD, groups vendors, and always uses current database prices', async () => {
    const token = await login(emails[0]);
    const unauthenticated = await request(app).get('/api/v1/cart');
    expect(unauthenticated.status).toBe(401);
    expect((await addItem(token, baseProductId, 1)).status).toBe(201);
    const duplicate = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: baseProductId, quantity: 2, price: 0.01 });
    expect(duplicate.status).toBe(201);
    expect(duplicate.body.data.vendors[0].items).toHaveLength(1);
    expect(duplicate.body.data.vendors[0].items[0].quantity).toBe(3);

    const variant = await addItem(token, secondProductId, 2, variantId);
    expect(variant.status).toBe(201);
    expect(variant.body.data.vendors).toHaveLength(2);
    await prisma.product.update({ where: { id: baseProductId }, data: { price: new Prisma.Decimal('120.00') } });
    const currentPrices = await request(app)
      .get('/api/v1/cart')
      .set('Authorization', `Bearer ${token}`);
    expect(currentPrices.body.data.vendors[0].subtotal).toBe(360);
    expect(currentPrices.body.data.estimatedTotal).toBe(500);

    const baseItem = currentPrices.body.data.vendors[0].items[0];
    const changed = await request(app)
      .patch(`/api/v1/cart/items/${baseItem.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 2 });
    expect(changed.status).toBe(200);
    expect(changed.body.data.vendors[0].subtotal).toBe(240);
    const otherToken = await login(emails[1]);
    const crossUser = await request(app)
      .delete(`/api/v1/cart/items/${baseItem.id}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(crossUser.status).toBe(404);
    const removed = await request(app)
      .delete(`/api/v1/cart/items/${changed.body.data.vendors[0].items[0].id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(removed.status).toBe(204);
    expect((await request(app).delete('/api/v1/cart').set('Authorization', `Bearer ${token}`)).status).toBe(204);
  });

  it('rejects unavailable products, invalid variants, and quantities beyond stock', async () => {
    const token = await login(emails[0]);
    const missingVariant = await addItem(token, secondProductId, 1);
    expect(missingVariant.status).toBe(400);
    const invalidVariant = await addItem(token, secondProductId, 1, baseProductId);
    expect(invalidVariant.status).toBe(409);
    const overStock = await addItem(token, baseProductId, 11);
    expect(overStock.status).toBe(409);
    const draft = await prisma.product.create({
      data: {
        vendorId: vendorOneId,
        categoryId,
        slug: 'checkout-draft',
        name: 'Checkout Draft',
        brand: 'Checkout Test',
        description: 'An unpublished product used by cart tests.',
        sku: 'checkout-draft',
        price: new Prisma.Decimal('25.00'),
        stock: 5,
        status: 'DRAFT',
      },
    });
    expect((await addItem(token, draft.id, 1)).status).toBe(409);
  });

  it('blocks checkout unless every vendor has enabled bank transfer details', async () => {
    const token = await login(emails[0]);
    const address = await prisma.address.findFirstOrThrow({ where: { userId: customerId } });
    await addItem(token, baseProductId, 1);
    await prisma.vendorBankDetails.update({
      where: { vendorId: vendorOneId },
      data: { enabled: false },
    });
    const blocked = await checkout(token, address.id);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('VENDOR_PAYMENT_NOT_CONFIGURED');
    expect((await request(app).get('/api/v1/cart').set('Authorization', `Bearer ${token}`)).body.data.vendors).toHaveLength(1);
    await prisma.vendorBankDetails.update({
      where: { vendorId: vendorOneId },
      data: { enabled: true },
    });
    await request(app).delete('/api/v1/cart').set('Authorization', `Bearer ${token}`);
  });

  it('creates one multi-vendor parent order, snapshots current prices, and rotates no stock on duplicate submission', async () => {
    const token = await login(emails[0]);
    const address = await prisma.address.findFirstOrThrow({ where: { userId: customerId } });
    await addItem(token, baseProductId, 2);
    await addItem(token, secondProductId, 3, variantId);
    await prisma.product.update({ where: { id: baseProductId }, data: { price: new Prisma.Decimal('125.00') } });
    const key = crypto.randomUUID();
    const created = await checkout(token, address.id, key);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      status: 'PENDING',
      grandTotal: 440,
      totalShipping: 40,
    });
    expect(created.body.data.vendorOrders).toHaveLength(2);
    expect(created.body.data.paymentStatus).toBeUndefined();
    const baseVendorOrder = created.body.data.vendorOrders.find((order: { vendorId: string }) => order.vendorId === vendorOneId);
    const variantVendorOrder = created.body.data.vendorOrders.find((order: { vendorId: string }) => order.vendorId === vendorTwoId);
    expect(baseVendorOrder).toMatchObject({ subtotal: 250 });
    expect(variantVendorOrder.items[0]).toMatchObject({
      sku: 'checkout-tea-green',
      unitPrice: 50,
      lineTotal: 150,
      variantAttributes: { color: 'Green', weight: '100g' },
    });
    const stocks = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { id: baseProductId } }),
      prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } }),
    ]);
    expect(stocks[0].stock).toBe(8);
    expect(stocks[1].stock).toBe(2);
    expect((await request(app).get('/api/v1/cart').set('Authorization', `Bearer ${token}`)).body.data.vendors).toHaveLength(0);

    const repeated = await checkout(token, address.id, key);
    expect(repeated.status).toBe(200);
    expect(repeated.body.data.id).toBe(created.body.data.id);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: baseProductId } })).stock).toBe(8);

    const otherToken = await login(emails[1]);
    expect((await request(app).get(`/api/v1/orders/${created.body.data.id}`).set('Authorization', `Bearer ${otherToken}`)).status).toBe(404);
    const vendorOneToken = await login(emails[2]);
    const vendorList = await request(app).get('/api/v1/vendor/orders').set('Authorization', `Bearer ${vendorOneToken}`);
    expect(vendorList.status).toBe(200);
    expect(vendorList.body.data.items).toHaveLength(1);
    expect(vendorList.body.data.items[0].parentOrder.customerPhone).toBe('9800000199');
    expect(vendorList.body.data.items[0].parentOrder.customerEmail).toBeUndefined();
    const otherVendorToken = await login(emails[3]);
    expect(
      (await request(app)
        .get(`/api/v1/vendor/orders/${baseVendorOrder.id}`)
        .set('Authorization', `Bearer ${otherVendorToken}`)).status
    ).toBe(404);
    const adminToken = await login(emails[4]);
    const adminDetail = await request(app)
      .get(`/api/v1/admin/orders/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.data.vendorOrders).toHaveLength(2);
    expect(adminDetail.body.data.vendorOrders.find((order: { vendorId: string }) => order.vendorId === vendorOneId).commissionAmount).toBe(25);

    const receiptImage = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',
      'base64'
    );
    const submitReceipt = (reference: string, amount: number) =>
      request(app)
        .post(`/api/v1/orders/${baseVendorOrder.id}/payment-receipts`)
        .set('Authorization', `Bearer ${token}`)
        .set('Content-Type', 'image/png')
        .set('X-Transaction-Reference', reference)
        .set('X-Payment-Amount', String(amount))
        .set('X-Transaction-Date', new Date().toISOString())
        .set('X-File-Name', 'transfer.png')
        .send(receiptImage);
    expect((await submitReceipt('PAYMENT-MISMATCH', baseVendorOrder.total - 1)).status).toBe(400);
    const invalidImage = await request(app)
      .post(`/api/v1/orders/${baseVendorOrder.id}/payment-receipts`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'image/png')
      .set('X-Transaction-Reference', 'PAYMENT-INVALID-IMAGE')
      .set('X-Payment-Amount', String(baseVendorOrder.total))
      .set('X-Transaction-Date', new Date().toISOString())
      .set('X-File-Name', 'transfer.png')
      .send(Buffer.from('not an image'));
    expect(invalidImage.status).toBe(400);

    const firstReceipt = await submitReceipt('PAYMENT-RETRY-ONE', baseVendorOrder.total);
    expect(firstReceipt.status).toBe(201);
    const firstReceiptRow = await prisma.paymentReceipt.findUniqueOrThrow({ where: { id: firstReceipt.body.data.id } });
    uploadedReceiptPaths.push(fileURLToPath(new URL(`../private-uploads/payment-receipts/${firstReceiptRow.storageKey}`, import.meta.url)));
    expect((await request(app)
      .get(`/api/v1/orders/payment-receipts/${firstReceipt.body.data.id}/file`)
      .set('Authorization', `Bearer ${token}`)).status).toBe(200);
    expect((await request(app)
      .get(`/api/v1/orders/payment-receipts/${firstReceipt.body.data.id}/file`)
      .set('Authorization', `Bearer ${otherToken}`)).status).toBe(404);
    expect((await request(app)
      .get(`/api/v1/vendor/payments/${firstReceipt.body.data.id}/file`)
      .set('Authorization', `Bearer ${otherVendorToken}`)).status).toBe(404);

    const rejected = await request(app)
      .post(`/api/v1/vendor/payments/${firstReceipt.body.data.id}/review`)
      .set('Authorization', `Bearer ${vendorOneToken}`)
      .send({ action: 'reject', reason: 'The transfer reference is not visible.' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.rejectionReason).toBe('The transfer reference is not visible.');
    expect((await submitReceipt('PAYMENT-RETRY-ONE', baseVendorOrder.total)).status).toBe(409);
    const secondReceipt = await submitReceipt('PAYMENT-RETRY-TWO', baseVendorOrder.total);
    expect(secondReceipt.status).toBe(201);
    const secondReceiptRow = await prisma.paymentReceipt.findUniqueOrThrow({ where: { id: secondReceipt.body.data.id } });
    uploadedReceiptPaths.push(fileURLToPath(new URL(`../private-uploads/payment-receipts/${secondReceiptRow.storageKey}`, import.meta.url)));

    const verified = await request(app)
      .post(`/api/v1/vendor/payments/${secondReceipt.body.data.id}/review`)
      .set('Authorization', `Bearer ${vendorOneToken}`)
      .send({ action: 'verify' });
    expect(verified.status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/vendor/payments/${secondReceipt.body.data.id}/review`)
      .set('Authorization', `Bearer ${vendorOneToken}`)
      .send({ action: 'verify' })).status).toBe(409);
    const paymentOrder = await prisma.vendorOrder.findUniqueOrThrow({
      where: { id: baseVendorOrder.id },
      include: { paymentReceipts: { orderBy: { submittedAt: 'asc' } } },
    });
    expect(paymentOrder.paymentStatus).toBe('VERIFIED');
    expect(paymentOrder.paymentReceipts.map((receipt) => receipt.status)).toEqual(['REJECTED', 'VERIFIED']);
    expect(paymentOrder.paymentReceipts).toHaveLength(2);
    expect((await prisma.vendorOrder.findUniqueOrThrow({ where: { id: variantVendorOrder.id } })).paymentStatus).toBe('UNPAID');
    expect((await request(app)
      .post(`/api/v1/vendor/payments/${secondReceipt.body.data.id}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'verify' })).status).toBe(403);
    const adminPayments = await request(app).get('/api/v1/admin/payments').set('Authorization', `Bearer ${adminToken}`);
    expect(adminPayments.status).toBe(200);
    expect(adminPayments.body.data.items.some((receipt: { referenceNumber: string }) => receipt.referenceNumber === 'PAYMENT-RETRY-TWO')).toBe(true);
    const refund = await request(app)
      .post(`/api/v1/admin/payments/vendor-orders/${baseVendorOrder.id}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'External refund confirmed by the finance team.' });
    expect(refund.status).toBe(200);
    expect(refund.body.data.paymentStatus).toBe('REFUNDED');
    expect((await prisma.vendorOrder.findUniqueOrThrow({ where: { id: baseVendorOrder.id } })).orderStatus).toBe('PENDING');
    expect((await request(app)
      .post(`/api/v1/admin/payments/vendor-orders/${baseVendorOrder.id}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Duplicate refund record.' })).status).toBe(409);
  });

  it('rolls back stock deductions and preserves the cart when order creation fails', async () => {
    const token = await login(emails[0]);
    const address = await prisma.address.findFirstOrThrow({ where: { userId: customerId } });
    await prisma.product.update({
      where: { id: rollbackProductId },
      data: { price: new Prisma.Decimal('9999999999.99') },
    });
    await addItem(token, rollbackProductId, 2);
    const beforeMovements = await prisma.inventoryMovement.count({ where: { productId: rollbackProductId } });
    const failed = await checkout(token, address.id);
    expect(failed.status).toBe(500);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: rollbackProductId } })).stock).toBe(2);
    expect(await prisma.inventoryMovement.count({ where: { productId: rollbackProductId } })).toBe(beforeMovements);
    expect((await request(app).get('/api/v1/cart').set('Authorization', `Bearer ${token}`)).body.data.vendors[0].items).toHaveLength(1);
  });

  it('prevents duplicate concurrent checkout and rolls back a losing reservation', async () => {
    const firstToken = await login(emails[0]);
    const secondToken = await login(emails[1]);
    const firstAddress = await prisma.address.findFirstOrThrow({ where: { userId: customerId } });
    const secondAddress = await prisma.address.findFirstOrThrow({ where: { userId: otherCustomerId } });
    await addItem(firstToken, concurrentProductId, 1);
    await addItem(secondToken, concurrentProductId, 1);
    const key = crypto.randomUUID();
    const results = await Promise.all([
      checkout(firstToken, firstAddress.id, key),
      checkout(secondToken, secondAddress.id, key),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: concurrentProductId } })).stock).toBe(1);
    expect(await prisma.parentOrder.count({ where: { idempotencyKey: key } })).toBe(1);
    expect(await prisma.inventoryMovement.count({
      where: { productId: concurrentProductId, reason: { startsWith: 'Checkout ' } },
    })).toBe(1);
  });

  it('validates fulfillment transitions and allows pending customer cancellation with stock restoration', async () => {
    const token = await login(emails[0]);
    const vendorToken = await login(emails[2]);
    const address = await prisma.address.findFirstOrThrow({ where: { userId: customerId } });
    await addItem(token, rollbackProductId, 1);
    const created = await checkout(token, address.id);
    expect(created.status).toBe(201);
    const vendorOrder = created.body.data.vendorOrders[0];
    const invalidSkip = await request(app)
      .patch(`/api/v1/vendor/orders/${vendorOrder.id}/status`)
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({ status: 'PROCESSING' });
    expect(invalidSkip.status).toBe(409);
    const shippedWithoutTracking = await request(app)
      .patch(`/api/v1/vendor/orders/${vendorOrder.id}/status`)
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({ status: 'SHIPPED' });
    expect(shippedWithoutTracking.status).toBe(400);

    const cancelled = await request(app)
      .post(`/api/v1/orders/${created.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
    expect(cancelled.body.data.vendorOrders[0].orderStatus).toBe('CANCELLED');
    expect((await prisma.product.findUniqueOrThrow({ where: { id: rollbackProductId } })).stock).toBe(2);

    const vendorDenied = await request(app).get('/api/v1/orders').set('Authorization', `Bearer ${vendorToken}`);
    expect(vendorDenied.status).toBe(403);
  });
});
