import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const customerEmail = 'vendor.application.customer@sajha.test';
const secondCustomerEmail = 'vendor.application.second@sajha.test';
const adminEmail = 'vendor.application.admin@sajha.test';
const testEmails = [customerEmail, secondCustomerEmail, adminEmail];
let firstVendorId = '';
let secondVendorId = '';
const uploadedMediaPaths: string[] = [];

async function cleanTestData() {
  const vendors = await prisma.vendor.findMany({
    where: { owner: { email: { in: testEmails } } },
    select: { id: true },
  });
  await prisma.auditLog.deleteMany({
    where: { entityType: 'Vendor', entityId: { in: vendors.map((vendor) => vendor.id) } },
  });
  await prisma.vendor.deleteMany({ where: { owner: { email: { in: testEmails } } } });
  await prisma.authSession.deleteMany({ where: { user: { email: { in: testEmails } } } });
  await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
}

async function login(email: string, password: string) {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(response.status).toBe(200);
  return response.body.data.accessToken as string;
}

async function submitApplication(token: string, name: string) {
  return request(app)
    .post('/api/v1/vendor/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name,
      tagline: `${name} local business`,
      description: `${name} sells locally made goods and provides customer support.`,
      businessType: 'Retail',
      registrationNumber: 'REG-2026-001',
      businessAddress: '12 Market Road',
      province: 'Bagmati',
      district: 'Kathmandu',
      postalCode: '44600',
      city: 'Kathmandu',
      logoInitials: 'SB',
      email: name === 'First Store' ? 'first.store@sajha.test' : 'second.store@sajha.test',
      phone: '9800000011',
    });
}

beforeAll(async () => {
  await cleanTestData();
  const passwordHash = await bcrypt.hash('StoreTestPassword123', 4);
  await prisma.user.createMany({
    data: [
      { name: 'Vendor Applicant One', email: customerEmail, phone: '9800000011', passwordHash, role: 'CUSTOMER' },
      { name: 'Vendor Applicant Two', email: secondCustomerEmail, phone: '9800000012', passwordHash, role: 'CUSTOMER' },
      { name: 'Vendor Test Admin', email: adminEmail, phone: '9800000013', passwordHash, role: 'ADMIN' },
    ],
  });
});

afterAll(async () => {
  await Promise.all(uploadedMediaPaths.map((file) => unlink(file)));
  await cleanTestData();
  await prisma.$disconnect();
});

describe('vendor applications and store management', () => {
  it('requires authentication and customer role for applications', async () => {
    const unauthenticated = await request(app).post('/api/v1/vendor/applications').send({});
    expect(unauthenticated.status).toBe(401);

    const customerToken = await login(customerEmail, 'StoreTestPassword123');
    const application = await submitApplication(customerToken, 'First Store');
    expect(application.status).toBe(201);
    expect(application.body.data.applicationStatus).toBe('PENDING');
    firstVendorId = application.body.data.id;
  });

  it('prevents duplicate applications and reports pending status', async () => {
    const customerToken = await login(customerEmail, 'StoreTestPassword123');
    const duplicate = await submitApplication(customerToken, 'Duplicate Store');
    expect(duplicate.status).toBe(409);

    const status = await request(app)
      .get('/api/v1/vendor/applications/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(status.status).toBe(200);
    expect(status.body.data.applicationStatus).toBe('PENDING');

    const pendingStore = await request(app)
      .get('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(pendingStore.status).toBe(403);
  });

  it('allows admins to reject applications with a reason', async () => {
    const adminToken = await login(adminEmail, 'StoreTestPassword123');
    const rejectedApplication = await request(app)
      .post(`/api/v1/admin/vendors/${firstVendorId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Business registration documents are incomplete.' });
    expect(rejectedApplication.status).toBe(200);
    expect(rejectedApplication.body.data).toMatchObject({
      applicationStatus: 'REJECTED',
      rejectionReason: 'Business registration documents are incomplete.',
    });

    const customerToken = await login(customerEmail, 'StoreTestPassword123');
    const status = await request(app)
      .get('/api/v1/vendor/applications/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(status.body.data.applicationStatus).toBe('REJECTED');
  });

  it('allows only admins to approve the second application', async () => {
    const customerToken = await login(secondCustomerEmail, 'StoreTestPassword123');
    const application = await submitApplication(customerToken, 'Second Store');
    expect(application.status).toBe(201);
    secondVendorId = application.body.data.id;

    const forbidden = await request(app)
      .post(`/api/v1/admin/vendors/${secondVendorId}/approve`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    const adminToken = await login(adminEmail, 'StoreTestPassword123');
    const approved = await request(app)
      .post(`/api/v1/admin/vendors/${secondVendorId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.applicationStatus).toBe('APPROVED');

    const stored = await prisma.vendor.findUniqueOrThrow({ where: { id: secondVendorId } });
    expect(stored.approvedAt).not.toBeNull();
    expect(stored.applicationStatus).toBe('APPROVED');
  });

  it('lets an approved vendor update only their own store profile', async () => {
    const vendorToken = await login(secondCustomerEmail, 'StoreTestPassword123');
    const ownStore = await request(app)
      .get('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(ownStore.status).toBe(200);
    expect(ownStore.body.data.id).toBe(secondVendorId);

    const updated = await request(app)
      .patch('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        tagline: 'Updated and approved store profile',
        businessAddress: '99 Updated Market Road',
        ownerId: (await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } })).id,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.tagline).toBe('Updated and approved store profile');
    expect(updated.body.data.ownerId).not.toBe(
      (await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } })).id
    );

    const rejectedVendor = await request(app)
      .get('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${await login(customerEmail, 'StoreTestPassword123')}`);
    expect(rejectedVendor.status).toBe(403);
  });

  it('uploads store media and rejects invalid image content', async () => {
    const vendorToken = await login(secondCustomerEmail, 'StoreTestPassword123');
    const imageBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',
      'base64'
    );
    const uploaded = await request(app)
      .put('/api/v1/vendor/me/media/logo')
      .set('Authorization', `Bearer ${vendorToken}`)
      .set('Content-Type', 'image/png')
      .send(imageBytes);
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.data.url).toMatch(/^\/uploads\/vendors\//);
    uploadedMediaPaths.push(fileURLToPath(
      new URL(`../uploads/vendors/${path.basename(uploaded.body.data.url)}`, import.meta.url)
    ));

    const invalid = await request(app)
      .put('/api/v1/vendor/me/media/banner')
      .set('Authorization', `Bearer ${vendorToken}`)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('not an image'));
    expect(invalid.status).toBe(400);
  });

  it('lets an approved vendor configure bank transfer details and upload an optional QR image', async () => {
    const vendorToken = await login(secondCustomerEmail, 'StoreTestPassword123');
    const saved = await request(app)
      .put('/api/v1/vendor/me/bank-details')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        bankName: 'Sajha Test Bank',
        accountHolderName: 'Second Store Owner',
        accountNumber: 'TEST-ACCOUNT-002',
        branchName: 'Kathmandu',
        paymentNote: 'Use the order number as the transfer note.',
        enabled: true,
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.enabled).toBe(true);

    const imageBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=',
      'base64'
    );
    const uploaded = await request(app)
      .put('/api/v1/vendor/me/bank-details/qr')
      .set('Authorization', `Bearer ${vendorToken}`)
      .set('Content-Type', 'image/png')
      .send(imageBytes);
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.data.qrCodeUrl).toMatch(/^\/uploads\/vendors\//);
    uploadedMediaPaths.push(fileURLToPath(
      new URL(`../uploads/vendors/${path.basename(uploaded.body.data.qrCodeUrl)}`, import.meta.url)
    ));

    const customerToken = await login(customerEmail, 'StoreTestPassword123');
    const forbidden = await request(app)
      .put('/api/v1/vendor/me/bank-details')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bankName: 'Unauthorized Bank',
        accountHolderName: 'Unauthorized User',
        accountNumber: 'NOPE',
        branchName: 'Nowhere',
        enabled: true,
      });
    expect(forbidden.status).toBe(403);
  });

  it('restricts admin store management and vendor application access', async () => {
    const customerToken = await login(customerEmail, 'StoreTestPassword123');
    const customerAdminList = await request(app)
      .get('/api/v1/admin/vendors')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(customerAdminList.status).toBe(403);

    const vendorToken = await login(secondCustomerEmail, 'StoreTestPassword123');
    const vendorAdminDetail = await request(app)
      .get(`/api/v1/admin/vendors/${firstVendorId}`)
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(vendorAdminDetail.status).toBe(403);

    const adminToken = await login(adminEmail, 'StoreTestPassword123');
    const adminList = await request(app)
      .get('/api/v1/admin/vendors?applicationStatus=APPROVED')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.some((vendor: { id: string }) => vendor.id === secondVendorId)).toBe(true);

    const adminUpdate = await request(app)
      .patch(`/api/v1/admin/vendors/${secondVendorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ city: 'Lalitpur' });
    expect(adminUpdate.status).toBe(200);
    expect((await prisma.vendor.findUniqueOrThrow({ where: { id: secondVendorId } })).city).toBe('Lalitpur');
  });
});
