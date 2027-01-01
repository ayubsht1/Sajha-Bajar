# Sajha Bazaar

Sajha Bazaar is organized as an npm-workspaces monorepo. The existing storefront remains a Vite + React + TypeScript application; the Express API is a separate workspace.

## Workspaces

- `apps/web` — existing Vite marketplace frontend
- `apps/api` — Express + TypeScript API and Prisma schema
- `packages/shared` — shared API response types and contract enums

## Requirements

- Node.js compatible with the workspace toolchain
- npm
- PostgreSQL for migrations and database-backed development

## Local setup

From the repository root:

```powershell
npm install
Copy-Item .env.example .env
Copy-Item apps\api\.env.example apps\api\.env
```

Update the local `.env` values for `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`, then set the matching `DATABASE_URL` in `apps/api/.env`. The local `.env` and `apps/api/.env` files are ignored and must not be committed.

## Local PostgreSQL

Docker Compose runs the development PostgreSQL container with a persistent named volume. It does not delete existing database data when stopped.

```powershell
npm run db:up
npm run db:status
npm run db:logs
npm run db:down
```

## Authentication API

The API uses bearer access tokens and HttpOnly refresh-token cookies.

- `POST /api/v1/auth/register` - register a customer account.
- `POST /api/v1/auth/login` - log in and receive an access token.
- `POST /api/v1/auth/refresh` - rotate the refresh session and issue a new access token.
- `POST /api/v1/auth/logout` - revoke the refresh session and clear the cookie.
- `GET /api/v1/auth/me` - return the authenticated user.
- `GET /api/v1/account/me` - return the authenticated account.
- `GET /api/v1/account/:userId` - allow only the account owner or an administrator.
- `POST /api/v1/vendor/applications` - submit a customer vendor application.
- `GET /api/v1/vendor/applications/me` - check the signed-in applicant's status and rejection reason.
- `GET /api/v1/vendor/me` - return vendor details only after approval.
- `PATCH /api/v1/vendor/me` - update the approved vendor's own store profile and business details.
- `PUT /api/v1/vendor/me/media/logo` - upload an approved vendor's PNG, JPEG, or WebP logo (5 MB max).
- `PUT /api/v1/vendor/me/media/banner` - upload an approved vendor's PNG, JPEG, or WebP banner (5 MB max).
- `GET /api/v1/admin/vendors` - list vendor applications (administrator only).
- `GET /api/v1/admin/vendors/:vendorId` - view a vendor application and store (administrator only).
- `POST /api/v1/admin/vendors/:vendorId/approve` - approve a vendor (administrator only).
- `POST /api/v1/admin/vendors/:vendorId/reject` - reject a pending application with a reason (administrator only).
- `PATCH /api/v1/admin/vendors/:vendorId` - update a store profile (administrator only).
- `GET /api/v1/vendor/me/bank-details` and `PUT /api/v1/vendor/me/bank-details` - view or save approved vendor bank details and toggle bank transfer.
- `PUT /api/v1/vendor/me/bank-details/qr` and `DELETE /api/v1/vendor/me/bank-details/qr` - upload/remove an optional PNG, JPEG, or WebP QR image (5 MB max).
- `POST /api/v1/orders/:vendorOrderId/payment-receipts` - customer submits a transfer reference, exact amount, transaction date, note, and receipt image as a raw image request.
- `GET /api/v1/orders/payment-receipts/:receiptId/file` - customer retrieves only their own private receipt.
- `GET /api/v1/vendor/payments` and `POST /api/v1/vendor/payments/:receiptId/review` - vendor lists its submissions and approves/rejects its own pending receipts.
- `GET /api/v1/vendor/payments/:receiptId/file` - owning vendor retrieves the private receipt.
- `GET /api/v1/admin/payments`, `POST /api/v1/admin/payments/:receiptId/review`, and `GET /api/v1/admin/payments/:receiptId/file` - administrator payment review and proof access.
- `POST /api/v1/admin/payments/vendor-orders/:vendorOrderId/refund` - record an externally confirmed refund (administrator only).

Payment status is independent of fulfillment status: `UNPAID`, `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, and `REFUNDED`. The customer must submit the exact server-calculated vendor-order total. Rejected proof can be resubmitted with a new reference; prior attempts and review events remain in history. Checkout is blocked until every cart vendor has enabled bank transfer. No payment gateway or automatic bank verification is included.

Vendor application status is `PENDING`, `APPROVED`, or `REJECTED`; operational store status remains `ACTIVE`, `PENDING_APPROVAL`, or `SUSPENDED`. Store, product, and QR media is saved under ignored `apps/api/uploads` and served from `/uploads`. Payment receipts are stored separately under ignored `apps/api/private-uploads/payment-receipts` and served only through authenticated, ownership-checked routes. All media currently uses local disk for development and is not production-durable; configure persistent storage and retain private receipt access controls before production.

## Product catalog and inventory API

- `POST /api/v1/vendor/products` - create a product, optional variants, initial stock, and image URLs.
- `GET /api/v1/vendor/products` and `GET /api/v1/vendor/products/:productId` - list and view the signed-in vendor's products.
- `PATCH /api/v1/vendor/products/:productId` - update product fields, discount, category, status, or replace its image URL list.
- `DELETE /api/v1/vendor/products/:productId` - archive a product rather than hard-delete it.
- `POST /api/v1/vendor/products/:productId/images` - upload one PNG/JPEG/WebP image per request (repeat to upload multiple; max 8 images, 5 MB each).
- `POST /api/v1/vendor/products/:productId/variants`, `PATCH /api/v1/vendor/products/:productId/variants/:variantId`, and `DELETE /api/v1/vendor/products/:productId/variants/:variantId` - manage per-product SKU, attributes, price, and availability.
- `POST /api/v1/vendor/products/:productId/inventory-adjustments` - atomically adjust product or variant stock; body accepts `delta`, optional `variantId`, and `reason`.
- `GET /api/v1/vendor/products/:productId/inventory-movements` - view inventory history for an owned product.
- `GET /api/v1/vendor/products/inventory/low-stock?threshold=5` - list the vendor's low-stock products and variants.
- `GET /api/v1/products` and `GET /api/v1/products/:slug` - public published, in-stock catalog.
- `GET /api/v1/categories` - list active categories and optional children using `parentId`.
- `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PATCH /api/v1/admin/categories/:categoryId`, and `DELETE /api/v1/admin/categories/:categoryId` - administrator category management. DELETE safely deactivates unused categories; categories with products must be deactivated with PATCH.

Product `price` inputs represent the undiscounted price. The API calculates and persists the discounted sale price; the public `price`, `compareAtPrice`, and `discountPercent` describe the resulting prices. Public catalog queries support `search`, `categoryId`, `vendorId`, `minPrice`, `maxPrice`, `availability`, `sortBy=price_asc|price_desc|newest`, `page`, and `pageSize`. Public results always exclude drafts, inactive categories/vendors, and out-of-stock products. `availability=unavailable` returns no public items by design.

Product uploads are stored in ignored `apps/api/uploads/products` for development and served from `/uploads`. As with store uploads, production needs persistent storage/object storage.

Configure `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGINS` in `apps/api/.env`. Use comma-separated HTTPS origins for Vercel frontend deployments. Production should use secure, `SameSite=None` refresh cookies; local development uses secure cookies disabled and `SameSite=Lax`.

Docker Compose configuration:

- Database: `sajha_bazaar`
- Host port: `5432`
- Container: PostgreSQL 16 Alpine
- Volume: `sajha_bazaar_postgres_data`
- Restart policy: `unless-stopped`

After the PostgreSQL container is healthy, validate and prepare Prisma:

```powershell
npm run prisma:validate --workspace=@sajhabazaar/api
npm run prisma:generate --workspace=@sajhabazaar/api
```

Apply the tracked migrations after the local PostgreSQL instance is healthy:

```powershell
npm run db:deploy --workspace=@sajhabazaar/api
```

Run either workspace independently:

```powershell
npm run dev:web
npm run dev:api
```

The web app uses port 3000 and the API defaults to port 4000. Set `VITE_API_BASE_URL=http://localhost:4000/api/v1` in `apps/web/.env` when running the frontend against a separate local API origin. The frontend uses Axios for authentication, catalog/stores, cart, checkout, customer/vendor/admin order views, bank transfer settings, receipt submission, and vendor/admin payment review. Dispute, wishlist, review, and some dashboard workflows remain incomplete or mock-backed.

## Root scripts

- `npm run build` — builds all workspaces that define a build script
- `npm run typecheck` — typechecks all workspaces that define a typecheck script
- `npm test` — runs the API integration tests against the configured PostgreSQL database

See [docs/architecture.md](./docs/architecture.md), [docs/database-schema.md](./docs/database-schema.md), and [docs/development-progress.md](./docs/development-progress.md).
