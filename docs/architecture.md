# Architecture

## Workspace boundaries

- `apps/web` preserves the existing Vite + React + TypeScript application, React Router routes, Tailwind styling, and custom UI components.
- `apps/api` owns the Express + TypeScript HTTP API, request validation, business services, Prisma Client, and PostgreSQL schema.
- `packages/shared` contains transport-level types and enums that can safely be used by both apps. It must not own feature workflows or persistence logic.

The repository uses npm workspaces without a monorepo framework. Frontend and API development scripts are separate so either app can be started independently.

## Docker development topology

Docker Compose runs the existing PostgreSQL 16 service alongside development containers for the API and web app:

```text
Browser -- http://localhost:3000 --> Vite/React container
   |                                  |
   | Axios to VITE_API_BASE_URL       | HMR from mounted workspace
   v                                  |
Express API container :4000 <---------+
   |
   +-- Prisma DATABASE_URL --> postgres:5432 / sajha_bazaar
   +-- TEST_DATABASE_URL ---> postgres:5432 / sajha_bazaar_test
```

The browser-facing API base URL intentionally uses `localhost:4000`; Docker's `postgres` service hostname is used only for container-to-container database traffic. The API waits for the PostgreSQL health check, generates Prisma Client, then starts the existing `tsx watch` development command. Vite and the API mount the workspace for hot reload; Vite polling is enabled for Docker Desktop bind mounts. Compose publishes the development frontend/API ports and binds the PostgreSQL port to loopback only.

The PostgreSQL named volume remains `sajha_bazaar_postgres_data`. Stopping with `docker compose down` retains it. The opt-in `test-db-init` tool creates the `_test` database only if absent; API tests require a distinct `_test` URL, apply migrations only to that database, and refuse to use the development database URL. Compose does not apply migrations or seed/reset development data automatically.

## Existing frontend contract inventory

The current UI consumes these resource shapes, derived from `apps/web/src/types/index.ts` and the page workflows:

- Product listing: `{ items, total, page, totalPages }`; query parameters `search`, `categoryId`, `vendorId`, `minPrice`, `maxPrice`, `sortBy`, `page`, and `pageSize`.
- Product detail and reviews; vendor/store listing and detail; categories.
- Current user/session, user profile, and saved-address CRUD.
- Wishlist entries and review submissions.
- Checkout input: customer contact, delivery-address fields, notes, and `{ productId, vendorId, quantity }` items. Client-supplied prices are not authoritative.
- Parent order with vendor-order children; each child includes item snapshots, subtotal, shipping, total, commission, payment/order statuses, bank-detail snapshot, receipt, and tracking number.
- Payment receipt submission and verification/rejection; customer disputes and admin resolution.
- Vendor product/store/bank settings and order operations.
- Admin vendor/customer/product/category/order/dispute/settings management and dashboard summaries.

## API organization

Implemented versioned resource groups include `/api/v1/auth`, `/products`, `/stores`, `/categories`, `/account`, `/cart`, `/orders`, `/vendor`, and `/admin`. Payment operations use existing resource boundaries rather than duplicate endpoints: `/api/v1/orders/:vendorOrderId/payment-receipts`, `/api/v1/vendor/payments`, `/api/v1/admin/payments`, and `/api/v1/vendor/me/bank-details`.

Implemented API areas:

- Health: `GET /api/v1/health`.
- Authentication and session endpoints under `/api/v1/auth`.
- Account self-view and owner/admin account lookup under `/api/v1/account`.
- Vendor applications, applicant status, approved vendor store profile updates, and store-media uploads under `/api/v1/vendor`.
- Admin vendor application review and store profile administration under `/api/v1/admin/vendors`.
- Vendor-owned product CRUD, image upload, variants, and inventory adjustments under `/api/v1/vendor/products`.
- Public published/in-stock product catalog under `/api/v1/products`.
- Public active category reads and admin category management under `/api/v1/categories` and `/api/v1/admin/categories`.
- Database-backed cart and checkout under `/api/v1/cart`, including per-vendor order creation, server-calculated totals, idempotency, and stock reservation.
- Customer, vendor, and admin order routes, fulfillment transitions, and cancellation under `/api/v1/orders`, `/api/v1/vendor/orders`, and `/api/v1/admin/orders`.
- Vendor bank-transfer details, enabled toggle, and optional QR upload. Checkout requires bank transfer enabled for each vendor and snapshots payment instructions per vendor order.
- Customer receipt submission/history, vendor/admin review, authenticated private receipt delivery, and administrator-only manual refund recording. Payment status remains distinct from fulfillment status.

## Integration principles

- PostgreSQL is authoritative for account, catalog, inventory, order, payment-review, and admin state.
- Keep the Zustand client state for transient UI and, if desired, a guest cart. Revalidate product, vendor, stock, price, shipping, and commission values server-side at checkout.
- The frontend uses the existing Axios service layer for implemented API workflows and retains the current page/component state patterns.
- Preserve current page/component UX; API integration should replace mock data access rather than duplicate or redesign components.
- Protect account/vendor/admin data with server-side authorization. Avoid returning vendor bank account details except to authorized vendor/admin views and the relevant order checkout/payment flow.
- Store uploaded image objects outside PostgreSQL and persist URLs/metadata. Do not persist base64 uploads in local storage.
- Vendor/product/QR media uses ignored local `apps/api/uploads`. Payment proof images use ignored `apps/api/private-uploads/payment-receipts`, not the public static route, and are delivered through ownership-checked API endpoints. These local-disk implementations are development-only; production requires durable storage with private receipt access controls.

## Configuration and security

Runtime configuration is parsed by Zod in `apps/api/src/config/env.ts`. `.env` files, dependencies, build output, local uploads, and generated Prisma clients are excluded from Git. Example environment files remain trackable.

The backend foundation enables Helmet, a configured credentialed CORS origin, bounded JSON request bodies, structured 404/error responses, and a reusable Zod request-validation middleware.

Docker development settings are split between the root `.env` (PostgreSQL/Compose and browser API URL) and `apps/api/.env` (API secrets and native development URLs). Compose overrides database URLs inside the API container with Docker service-name URLs. The development Dockerfiles use `npm ci` with the tracked npm workspace lockfile; their Compose commands and volume mounts are not production deployment configuration.
