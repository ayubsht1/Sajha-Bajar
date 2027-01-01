# Sajha Bazaar

Sajha Bazaar is organized as an npm-workspaces monorepo. The existing storefront remains a Vite + React + TypeScript application; the Express API is a separate workspace.

## Workspaces

- `apps/web` — existing Vite marketplace frontend
- `apps/api` — Express + TypeScript API and Prisma schema
- `packages/shared` — shared API response types and contract enums

## Requirements

- Node.js compatible with the workspace toolchain
- npm
- Docker Desktop with Docker Compose v2 (recommended for the complete development stack)
- PostgreSQL for database-backed development

## Docker development environment

Copy the example environment files from the repository root:

```powershell
Copy-Item .env.example .env
Copy-Item apps\api\.env.example apps\api\.env
```

Set a local PostgreSQL username, password, and database in `.env`. Set distinct random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in `apps/api/.env` (at least 32 characters each). The API database URLs in that file are overridden inside Compose to use the `postgres` service hostname. Environment files are ignored and must not be committed.

Start the complete development stack:

```powershell
docker compose up --build
```

Or start it in the background:

```powershell
docker compose up -d --build
```

The services are:

```text
Browser
  | http://localhost:3000 (Vite + React; Axios calls the host API URL)
  v
API container :4000  ---- DATABASE_URL host "postgres:5432" ---->  PostgreSQL 16
  Express + Prisma                                                   |
                                                                      +-- sajha_bazaar (development)
                                                                      +-- sajha_bazaar_test (API tests)
```

The browser uses `VITE_API_BASE_URL` (default `http://localhost:4000/api/v1`); it must be an address reachable from the browser, not the internal Docker hostname. Vite and the API watch mounted source files for hot reload. PostgreSQL is available to host tools only on `127.0.0.1:${POSTGRES_PORT:-5432}`.

Useful commands:

```powershell
# All service logs, or a single service
docker compose logs -f
docker compose logs -f postgres
docker compose logs -f api
docker compose logs -f web

# Readiness/status
docker compose ps
docker compose exec postgres pg_isready
Invoke-RestMethod http://localhost:4000/api/v1/health
Invoke-WebRequest http://localhost:3000

# Validate, generate, and apply tracked migrations (does not reset data)
docker compose exec api npm run prisma:validate --workspace=@sajhabazaar/api
docker compose exec api npm run prisma:generate --workspace=@sajhabazaar/api
docker compose exec api npm run db:deploy --workspace=@sajhabazaar/api

# Create the isolated test database once, then run API tests against it.
# The test command applies pending migrations to sajha_bazaar_test, never the dev DB.
docker compose run --rm test-db-init
docker compose exec api npm test --workspace=@sajhabazaar/api

# Workspace checks and interactive shells
docker compose exec api npm run typecheck
docker compose exec api npm run build
docker compose exec api sh
docker compose exec web sh
docker compose exec postgres sh

# Stop containers but preserve all named volumes and database data.
docker compose down
```

`docker compose down` does not remove volumes. Never add `-v` when stopping a development environment. The existing `sajha_bazaar_postgres_data` volume is retained. The test database initializer only creates the configured `_test` database when it is absent; it never drops or resets a database. API tests require `TEST_DATABASE_URL` to target a distinct PostgreSQL database whose name ends in `_test`.

Migrations are intentionally not run automatically on API startup. Apply committed migrations explicitly with `db:deploy`; use `db:migrate` only while developing a schema change. Dockerfiles and Compose services are for development, not production deployment.

## Native local setup

From the repository root:

```powershell
npm install
npm run db:up
```

Set `DATABASE_URL` and `TEST_DATABASE_URL` in `apps/api/.env` to match the development database and a separate database ending in `_test`. For the Compose-managed PostgreSQL, create the test database with `docker compose run --rm test-db-init`. Then apply migrations and run the API:

```powershell
npm run prisma:validate --workspace=@sajhabazaar/api
npm run prisma:generate --workspace=@sajhabazaar/api
npm run db:deploy --workspace=@sajhabazaar/api
npm run dev:api
```

In another terminal, start Vite with `npm run dev:web`. Set `VITE_API_BASE_URL=http://localhost:4000/api/v1` in `apps/web/.env` if needed.

The root `.env` configures Compose/PostgreSQL; `apps/api/.env` configures the API when run natively. Both are ignored by Git.

## Local PostgreSQL commands

These convenience scripts manage only the Compose PostgreSQL service and preserve its volume:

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

The frontend uses Axios for authentication, catalog/stores, cart, checkout, customer/vendor/admin order views, bank transfer settings, receipt submission, and vendor/admin payment review. Dispute, wishlist, review, and some dashboard workflows remain incomplete or mock-backed.

## Root scripts

- `npm run build` — builds all workspaces that define a build script
- `npm run typecheck` — typechecks all workspaces that define a typecheck script
- `npm test` — applies pending migrations to `TEST_DATABASE_URL` and runs API tests only against that isolated `_test` database

See [docs/architecture.md](./docs/architecture.md), [docs/database-schema.md](./docs/database-schema.md), and [docs/development-progress.md](./docs/development-progress.md).
