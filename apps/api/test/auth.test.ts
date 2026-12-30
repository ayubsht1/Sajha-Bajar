import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const testEmails = [
  'auth.customer@sajha.test',
  'auth.vendor@sajha.test',
  'auth.admin@sajha.test',
  'auth.other@sajha.test',
  'auth.role@sajha.test',
];

async function cleanTestData() {
  const vendors = await prisma.vendor.findMany({
    where: { email: { in: testEmails } },
    select: { id: true },
  });
  await prisma.auditLog.deleteMany({
    where: { entityType: 'Vendor', entityId: { in: vendors.map((vendor) => vendor.id) } },
  });
  await prisma.vendor.deleteMany({ where: { email: { in: testEmails } } });
  await prisma.authSession.deleteMany({
    where: { user: { email: { in: testEmails } } },
  });
  await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
}

beforeAll(async () => {
  await cleanTestData();
});

afterAll(async () => {
  await cleanTestData();
  await prisma.$disconnect();
});

describe('authentication and RBAC', () => {
  it('registers a customer and rejects duplicate email', async () => {
    const registration = {
      name: 'Auth Customer',
      email: testEmails[0],
      password: 'TestPassword123',
      phone: '9800000001',
    };

    const created = await request(app).post('/api/v1/auth/register').send(registration);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      email: testEmails[0],
      role: 'CUSTOMER',
      status: 'ACTIVE',
    });
    expect(created.body.data.passwordHash).toBeUndefined();

    const duplicate = await request(app).post('/api/v1/auth/register').send(registration);
    expect(duplicate.status).toBe(409);
  });

  it('rejects invalid credentials and logs in with a valid customer', async () => {
    const invalid = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'WrongPassword123',
    });
    expect(invalid.status).toBe(401);

    const login = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeTypeOf('string');
    expect(login.headers['set-cookie']).toBeDefined();
  });

  it('rotates refresh tokens and revokes the consumed refresh session', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    expect(login.status).toBe(200);
    const firstCookie = login.headers['set-cookie'][0];

    const firstRefresh = await agent.post('/api/v1/auth/refresh');
    expect(firstRefresh.status).toBe(200);
    expect(firstRefresh.body.data.accessToken).toBeTypeOf('string');

    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie);
    expect(reused.status).toBe(401);
  });

  it('logs out and revokes the refresh session', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    expect(login.status).toBe(200);
    const accessToken = login.body.data.accessToken;

    const logout = await agent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(204);

    const refresh = await agent.post('/api/v1/auth/refresh');
    expect(refresh.status).toBe(401);

    const authenticatedRequest = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(authenticatedRequest.status).toBe(401);
  });

  it('requires authentication and prevents customer account resource access', async () => {
    const unauthenticated = await request(app).get('/api/v1/auth/me');
    expect(unauthenticated.status).toBe(401);

    const login = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    const accessToken = login.body.data.accessToken;
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: testEmails[0] } });
    const other = await prisma.user.create({
      data: {
        name: 'Other Account',
        email: 'auth.other@sajha.test',
        passwordHash: await bcrypt.hash('TestPassword123', 4),
        phone: '9800000009',
        role: 'CUSTOMER',
        status: 'ACTIVE',
      },
    });

    const unauthorized = await request(app)
      .get(`/api/v1/account/${other.id}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(unauthorized.status).toBe(403);

    const own = await request(app)
      .get(`/api/v1/account/${customer.id}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(own.status).toBe(200);
  });

  it('applies for vendor access and restricts pending vendors', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    const accessToken = login.body.data.accessToken;

    const application = await request(app)
      .post('/api/v1/vendor/applications')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Auth Test Vendor',
        tagline: 'Testing vendor access',
        description: 'A focused vendor application created by the auth integration tests.',
        businessType: 'Retail',
        businessAddress: '10 Test Street',
        province: 'Bagmati',
        district: 'Kathmandu',
        city: 'Kathmandu',
        logoInitials: 'AT',
        email: testEmails[1],
        phone: '9800000002',
      });
    expect(application.status).toBe(201);
    expect(application.body.data.applicationStatus).toBe('PENDING');

    const pending = await request(app)
      .get('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(pending.status).toBe(403);
  });

  it('requires admin approval and only allows admins to approve vendors', async () => {
    const customerLogin = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    const customerToken = customerLogin.body.data.accessToken;
    const vendor = await prisma.vendor.findUnique({ where: { ownerId: (await prisma.user.findUniqueOrThrow({ where: { email: testEmails[0] } })).id } });
    expect(vendor).not.toBeNull();

    const forbidden = await request(app)
      .post(`/api/v1/admin/vendors/${vendor!.id}/approve`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    const passwordHash = await bcrypt.hash('AdminPassword123', 12);
    await prisma.user.upsert({
      where: { email: testEmails[2] },
      update: { role: 'ADMIN', status: 'ACTIVE', passwordHash },
      create: {
        name: 'Auth Admin',
        email: testEmails[2],
        passwordHash,
        phone: '9800000003',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[2],
      password: 'AdminPassword123',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken;

    const approve = await request(app)
      .post(`/api/v1/admin/vendors/${vendor!.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('ACTIVE');

    const customerAfterApproval = await prisma.user.findUniqueOrThrow({ where: { email: testEmails[0] } });
    expect(customerAfterApproval.role).toBe('VENDOR');

    const vendorLogin = await request(app).post('/api/v1/auth/login').send({
      email: testEmails[0],
      password: 'TestPassword123',
    });
    const vendorToken = vendorLogin.body.data.accessToken;
    const approvedVendor = await request(app)
      .get('/api/v1/vendor/me')
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(approvedVendor.status).toBe(200);
  });

  it('rejects role changes in registration input', async () => {
    const registration = await request(app).post('/api/v1/auth/register').send({
      name: 'Role Injection',
      email: 'auth.role@sajha.test',
      password: 'TestPassword123',
      phone: '9800000010',
      role: 'ADMIN',
    });
    expect([201, 400]).toContain(registration.status);
    if (registration.status === 201) {
      expect(registration.body.data.role).toBe('CUSTOMER');
      await prisma.user.deleteMany({ where: { email: 'auth.role@sajha.test' } });
    }
  });
});
