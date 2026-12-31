# Development Progress Audit

Audit date: 2026-12-31

Progress is measured by working functionality, verification, and configuration completeness rather than by the number of generated files. A feature is marked complete only when source, workspace scripts, and an applicable build or runtime check have been verified.

## Frontend and backend integration milestone

Audit date: 2026-12-31

**Overall: approximately 78% complete.**

| Integration area | Completion | Verified status |
|---|---:|---|
| Axios API client and auth session | 90% | Axios with credentials, bearer access tokens, 401 refresh replay, refresh-on-start, and role guards is implemented. |
| Registration/login/logout/profile | 85% | Real auth endpoints replace the login/register actions. Profile and address CRUD use new account API routes. |
| Public catalog/categories/stores | 90% | React pages call public catalog, category, and store APIs with database-backed search/filter/pagination. |
| Shopping cart and checkout | 85% | Cart CRUD, server totals, saved addresses, checkout, and order confirmation call live API routes. |
| Customer order history | 80% | Customer order lists/details are live; payment receipt and dispute APIs remain unimplemented. |
| Vendor management | 75% | Store profile, products, inventory, and vendor order status/fulfillment use live APIs where supported. |
| Admin management | 70% | Settings, vendor applications, customers, categories, and orders are connected to supported APIs. |
| Frontend route protection | 90% | Customer, vendor, and admin route groups are protected by role guards. |

### Successfully connected

- Axios API client with credentialed cookies and automatic refresh-token replay.
- Real registration, login, refresh, logout, `/auth/me`, profile update, and route-role enforcement.
- Public product catalog, product detail, categories, public store directory/detail, variants, filtering, sorting, and pagination.
- Database-backed cart CRUD and accurate server-calculated vendor/subtotals/shipping.
- Saved address create/list/update/delete API routes and checkout address selection.
- Server checkout, multi-vendor order creation, idempotency through the backend, and live order-confirmation/detail views.
- Live customer order history and vendor/admin order views.
- Vendor store profile, vendor product CRUD, inventory-adjustment service, and permitted vendor fulfillment-status updates.
- Admin settings, category CRUD, vendor application approval/rejection, customer status, and admin order views.
- Added integration-only backend surfaces: public `/api/v1/stores`, account address CRUD, account profile update, and admin customer management.

### Still using mock data or placeholder behavior

- Payment receipt upload/verification and payment/dispute workflows remain placeholder UI; no backend endpoints are implemented.
- Wishlist and review UI remain mock/local because no backend review/wishlist API exists.
- Vendor overview charts and some dashboard summaries remain mock presentation data.
- Admin overview/dispute surfaces retain mock dispute and historical chart data.
- Vendor bank details/Qr management has no backend route and remains a placeholder.
- Image uploads in the vendor product form are not sent to the binary image endpoint yet.
- Some frontend pages still use the legacy marketplace Zustand store as presentation data fallback.

### Integration issues and remaining work

- Frontend runtime behavior is not browser-verified because no database/browser environment was available.
- API integration tests remain blocked by PostgreSQL/Docker availability.
- Public store detail route uses the store slug and is served from `/api/v1/stores/:slug`.
- Payment, reviews, wishlist, and vendor bank-details routes require a future backend milestone.
- The large Vite bundle and existing `__dirname` warning remain.
- The 28 API integration tests need to be rerun with PostgreSQL available.

### Verification

- `npm.cmd run typecheck`: Passed for shared, web, and API workspaces.
- `npm.cmd run build`: Passed for all workspaces.
- `npm.cmd run prisma:validate --workspace=@sajhabazaar/api`: Passed.
- `npm.cmd test`: Blocked in suite setup: all 28 tests skipped because PostgreSQL at `localhost:5432` was unreachable and Docker Desktop’s Linux engine was unavailable.
- `npm.cmd audit --omit=dev`: 4 high-severity Prisma tooling findings remain.

## Latest verified project completion report
 
This latest report supersedes milestone-by-milestone estimates and remaining-work lists printed later in this document.

### Overall status

**Overall: approximately 78% complete.**

| Major module | Completion | Verified status |
|---|---:|---|
| Frontend scaffold and routing | 55% | Most marketplace, account, vendor, and admin screens are present and the Vite production build passes; they remain largely mock/store-backed. |
| Authentication and account access | 85% | JWT access tokens, refresh-session rotation, logout, role enforcement, account owner checks, and integration tests are implemented. |
| Vendor and store management | 85% | Customer applications, approval/rejection, store profiles, approved-vendor restrictions, admin management, and local media uploads are implemented. |
| Product catalog, categories, and inventory | 90% | Public catalog, vendor CRUD, variants, images, category management, stock adjustments, and inventory history are implemented. |
| Cart, checkout, and order API | 75% | Database-backed cart, server-calculated checkout, multi-vendor orders, idempotency, stock reservation/rollback, cancellation, and role-bound order routes are implemented. |
| Payments, disputes, reviews, wishlist, and account CRUD | 15% | Prisma models exist for most of these areas, but verified API/UI workflows are not implemented. |
| Shared contracts and API foundations | 80% | Express, Zod, Prisma, Helmet, CORS, centralized errors, shared types, and route structure are established. |
| Database and migrations | 85% | Comprehensive schema and migrations exist; migrations could not be revalidated because Docker and PostgreSQL are currently stopped. |
| Testing and quality automation | 40% | TypeScript and build checks pass; 28 integration tests exist but currently cannot execute without PostgreSQL. No browser/E2E suite or CI exists. |
| Security hardening | 50% | Core authz and validation are present, but rate limiting, recovery/verification, reuse-family hardening, secret rotation policy, and production configuration remain incomplete. |
| Deployment readiness | 20% | Monorepo builds and Docker Compose definitions exist; production infrastructure, persistent media, environment setup, CI/CD, and hosting configuration are not complete. |

The 78% overall estimate combines implemented and verified functionality. It is not a percentage of source files or planned milestones.

### Completed milestones

- Monorepo foundation for Vite/React/TypeScript, Express/TypeScript, and shared transport contracts.
- PostgreSQL/Prisma foundation, comprehensive marketplace schema, migrations, Docker Compose definition, and database-level inventory/cart constraints.
- Registration, login, bearer access tokens, HttpOnly refresh cookies, refresh rotation, logout, account owner-or-admin checks, and role enforcement.
- Customer vendor applications, application status/rejection reasons, admin approval/rejection, approved-vendor access, store profile updates, and local logo/banner uploads.
- Vendor product/variant CRUD, image upload validation, stock adjustments, inventory history, low-stock queries, soft archival, public catalog filters/search/sorting, and category administration.
- Database-backed cart CRUD, current database price calculation, multi-vendor checkout, server-calculated totals and commission/shipping settings, stock locking/deduction, idempotency, vendor/admin/customer order views, fulfillment transitions, and pending cancellation with stock restoration.
- Admin platform settings route and role-bound order access.
- Existing React route map and layout/component scaffold for marketplace, customer account, vendor dashboard, and admin dashboard.

### Partially completed features

- Frontend/API integration: the screens compile and route, but authentication, cart, catalog, account, vendor, and admin operations remain substantially mock-backed.
- Authentication: refresh rotation exists, but there is no rate limiting, email verification, password recovery, refresh-session reuse-family handling, or production administrator provisioning process.
- Vendor/product media: local disk uploads work for development but are not production-durable.
- Cart and checkout: backend behavior is implemented and integration tests exist, but the frontend does not exercise or submit the real API workflows end-to-end.
- Order workflows: customer, vendor, and admin API operations exist, but payment proof, dispute resolution, reviews, and delivery notification workflows are incomplete or absent.
- Database invariants: inventory and cart quantity guards exist; broader rating, commission, quantity, and domain constraints remain incomplete.
- Deployment: builds pass locally, but no production deployment configuration or CI/CD pipeline is completed.

### Pending major milestones

1. Replace frontend mock/store behavior with authenticated API integration across customer, vendor, and admin surfaces.
2. Implement address CRUD, profile updates, wishlist, reviews, and account security workflows.
3. Implement payment receipt upload/verification, bank/payment instructions, dispute resolution, and notification/audit workflows.
4. Add database seed data, admin bootstrap, and production-safe default configuration.
5. Complete persistent production media storage using an external object store or durable disk.
6. Add rate limiting, email verification/password recovery, refresh reuse-family/revocation policy, security headers and CORS verification for production origins.
7. Add end-to-end and browser tests, CI, migration/backup procedures, logging/monitoring, and health/readiness deployment checks.
8. Complete deployment configuration for API/database/frontend hosts and production secrets.

### Testing and validation status

- **Typecheck:** Passed on 2026-12-31 for shared, web, and API workspaces.
- **Production build:** Passed for all workspaces on 2026-12-31. The web build emits:
  - Vite native-config warning for `__dirname` in `apps/web/vite.config.ts`.
  - 1.09 MB JavaScript bundle warning and a chunk-size warning.
- **Prisma validation:** Passed. The schema is valid.
- **Prisma generate:** Failed on 2026-12-31 with `EPERM` renaming `query_engine-windows.dll.node`; this appears to be a Windows file/process lock rather than a schema error.
- **Database/migrations:** Could not be revalidated because Docker Desktop's Linux engine daemon is not available and PostgreSQL at `localhost:5432` is unreachable.
- **API integration tests:** 28 tests are present across 4 suites, but the latest run failed in suite setup and all 28 tests were skipped because PostgreSQL was unreachable. The suite is currently not pass/fail verified in this environment.
- **Historical test evidence:** Earlier repository work reported 28 passing tests in 4 suites before PostgreSQL was stopped, including auth, vendor, catalog, cart, checkout, cancellation, and concurrency scenarios. This report is not counting those results as a current run.
- **Browser/E2E testing:** Not implemented; frontend runtime/API integration is not proven.
- **Dependency audit:** Failed with 4 high-severity production findings in Prisma CLI/config transitive packages (`deepmerge-ts` and `effect`). The audit suggests a breaking Prisma 8 upgrade and it was not applied.

### Security and reliability concerns

- No login or API rate limiting is implemented.
- Email verification and password recovery are absent.
- Refresh-token reuse family/revocation policy and session cleanup are not implemented.
- Administrator provisioning policy, production secret rotation, and breach-safe audit practices require a decision.
- CORS has allowlisting, Helmet, bearer auth, refresh cookies, Zod validation, and centralized errors, but production CORS/secure-cookie configuration remains deployment-dependent.
- Media is stored on local disk and lacks malware/format persistence guarantees, authorization delivery controls, and production durability.
- The frontend currently trusts persisted mock authentication/cart state and does not establish a real authenticated API session.
- Client-provided checkout totals and prices are not used by the backend; checkout is server-calculated in the implemented API.
- Database constraints and server transactions cover key cart/inventory invariants, but not every domain invariant or all review/payment/dispute fields.
- No structured logging, monitoring, alerting, backups, or audit retention policy is configured.

### Deployment readiness

**Ready:** repository/build structure, environment examples, Docker Compose development database, Prisma schema/migrations, API health route, and workspace scripts.

**Not ready:** Docker daemon/production database availability, persistent media storage, production secrets and origins, migration deployment procedure, seed/bootstrap process, CI/CD, HTTPS/cookie validation, backup/restore, monitoring, and browser smoke tests.

### Known issues

- Docker Desktop Linux engine was unavailable, so database-backed validation and tests could not run.
- Current Prisma generate retry was blocked by a Windows EPERM file-lock.
- The web build has an existing `__dirname` Vite warning and 1.09 MB bundle warning.
- Frontend cart, authentication, account, vendor, and admin state is persisted mock/demo state rather than live API state.
- `apps/web/.env.example` is AI Studio-oriented and does not fully document API integration variables.
- No database seed data is defined or verified.
- npm audit reports 4 high-severity Prisma tooling findings; Prisma 8 migration has not been attempted.
- No unit suite for frontend logic, E2E suite, or CI workflow exists.
## Estimated completion

**Overall: approximately 68% complete.**

This estimate reflects a broad frontend scaffold, PostgreSQL/Prisma foundations, verified authentication/RBAC, vendor/store management, product catalog/inventory APIs, and cart/checkout/order APIs. Payment, review/wishlist/account workflows and frontend-to-API integration remain incomplete.

## Product catalog and inventory milestone

Audit date: 2026-12-30

**Status:** Implemented and verified

### Completed

- Approved vendors can create, list, view, update, and archive their own products.
- Product create/update validates name, description, SKU, category, price, discount, stock and product status.
- Discounted prices are calculated server-side from the undiscounted price; responses include sale price, compare-at price, and calculated discount percentage.
- Product drafts and pending-review products are supported; archival is soft deletion to preserve product and inventory history.
- Products can use active categories and include up to eight image URLs; PNG/JPEG/WebP binary uploads can be repeated to upload multiple images (5 MB each).
- Product variants use the existing Product parent with new `ProductVariant` rows for attributes, per-variant SKU, discounted price, active state and inventory.
- Product and variant stock adjustments are transactionally recorded as inventory movements, with atomic conditional updates and nonnegative SQL CHECK constraints.
- Initial stock is also recorded as an inventory movement.
- Vendors can inspect inventory history and query low-stock products/variants by threshold.
- Public catalog supports search by name/description, category/vendor/price filters, price/newest sorting, pagination, and product detail by slug.
- Public responses exclude drafts, inactive categories/vendors, and unavailable stock. `availability=unavailable` intentionally returns no public products.
- Admins can create/update/list/deactivate categories with optional parent-child hierarchy. Hierarchy cycles are rejected; categories referenced by products cannot be deleted.
- Database changes reuse Product, ProductImage, and Category and add ProductVariant and InventoryMovement only for new variant/history requirements.

### Verification

- Prisma validation passed and all migrations are applied.
- Workspace TypeScript checks and production builds passed.
- `npm.cmd test` passed: 3 test files, 21 API integration tests.
- Tests cover product creation/update/archive, category assignment/tree, variants, stock adjustments and negative-stock rejection, inventory history/low stock, vendor ownership, public availability, search/filter/sort/pagination, image uploads, and admin category authorization/deactivation.

### Remaining constraints

- Product images use local disk storage for development; configure persistent Render storage or external object storage before production.
- Frontend integration and order/checkout/payment workflows remain out of scope.

## Vendor and store management milestone

Audit date: 2026-12-30

**Status:** Implemented and verified

### Completed

- Customer-only vendor applications with validated store/business address/contact details.
- Application statuses `PENDING`, `APPROVED`, and `REJECTED`; operational vendor status remains separate.
- Duplicate application prevention, including database uniqueness race handling.
- Applicant status endpoint with rejection reason and approval timestamp.
- Admin vendor list/detail, approval, rejection with reason, and store profile management.
- Approval/rejection audit log entries. Approval updates vendor application state, active store status, and user role transactionally.
- Only approved `VENDOR` users can access their store management routes.
- Store owners can retrieve/update only their own store using identity-bound `/vendor/me` routes.
- Store profile includes business type/registration number, business address, location, contact info, logo and banner URLs.
- PNG/JPEG/WebP logo and banner uploads, capped at 5 MB, with content-signature checks. Files are saved under ignored local `apps/api/uploads` and exposed through `/uploads`.
- A follow-up data migration marks existing active vendors as approved while retaining their data.
- Schema changes reuse `Vendor`; no separate duplicate application/store model was added.

### New endpoints

- `GET /api/v1/vendor/applications/me`
- `PATCH /api/v1/vendor/me`
- `PUT /api/v1/vendor/me/media/logo`
- `PUT /api/v1/vendor/me/media/banner`
- `GET /api/v1/admin/vendors/:vendorId`
- `POST /api/v1/admin/vendors/:vendorId/reject`
- `PATCH /api/v1/admin/vendors/:vendorId`

Existing application, vendor self-view, admin list, and approval routes now expose the expanded status/profile behavior.

### Verification

- Prisma validation passed.
- Prisma Client generated successfully.
- Vendor management migrations applied and database reported in sync.
- Workspace TypeScript checks passed.
- `npm.cmd test` passed: 2 files, 15 integration tests.
- Tests verified application submission/status, duplicate prevention, admin rejection/approval, pending restrictions, profile updates, owner-bound access, customer/unauthorized restrictions, admin store management, and media upload validation.

### Remaining deployment constraint

Uploads currently use local disk storage. This is verified for development but is not durable on a default ephemeral Render filesystem. Configure a persistent Render disk or external object storage before production; no frontend integration, products, or other marketplace features were added.

## Authentication and RBAC milestone

Audit date: 2026-12-30

**Status:** Completed and verified

### Completed

- Customer registration and login endpoints.
- bcrypt password hashing with a cost of 12 for registration and admin seed/setup records.
- Short-lived JWT access tokens with configurable expiration.
- Refresh tokens stored only as SHA-256 hashes in `AuthSession.tokenHash`.
- HttpOnly refresh-token cookies with secure and SameSite configuration for local and production deployments.
- Refresh-token rotation: the consumed session is revoked and replaced atomically.
- Logout revocation and refresh-cookie clearing.
- Access-token validation that reloads the current user role and account status.
- Server-side role enforcement for `CUSTOMER`, `VENDOR`, and `ADMIN`.
- Owner-or-admin account resource protection.
- Customer vendor applications with separate `PENDING`, `APPROVED`, and `REJECTED` application status.
- Approved vendor-only vendor management access.
- Admin vendor listing and approval endpoints.
- Vendor approval atomically updates application/store status and owner role.
- CORS origin allowlisting with credential support.
- Zod validation on auth and vendor application payloads.
- Vitest/Supertest API integration tests against PostgreSQL.

### Authentication endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### Authorization endpoints

- `GET /api/v1/account/me`
- `GET /api/v1/account/:userId`
- `POST /api/v1/vendor/applications`
- `GET /api/v1/vendor/me`
- `GET /api/v1/admin/vendors`
- `POST /api/v1/admin/vendors/:vendorId/approve`

### Automated test results

`npm.cmd test` passed:

- 1 test file passed.
- 8 API integration tests passed.
- Registration and duplicate-email checks passed.
- Invalid credential checks passed.
- Refresh rotation and consumed-token reuse checks passed.
- Logout and revoked-session checks passed.
- Authentication and account ownership checks passed.
- Pending vendor restriction and admin approval checks passed.
- Customer rejection of admin vendor approval passed.
- Registration role injection did not change the created role to `ADMIN`.
- Logout invalidates the associated access token immediately, not only the refresh token.

### Final verification and remaining security work

- `npm.cmd test`: passed, 1 test file and 8 tests.
- `npm.cmd run typecheck`: passed for shared, web, and API workspaces.
- `npm.cmd run build`: passed for shared, web, and API workspaces. The existing Vite `__dirname` and large-bundle warnings remain.
- `npm.cmd run prisma:validate --workspace=@sajhabazaar/api`: passed.
- Prisma migration status: up to date; no schema migration was needed for authentication.
- `npm.cmd audit --omit=dev`: failed with 4 high-severity findings in Prisma CLI/config transitive dependencies (`deepmerge-ts` and `effect`); the suggested automatic fix requires a breaking Prisma major upgrade and was not applied.
- Remaining auth hardening before production includes rate limiting, email verification/password recovery, administrator provisioning policy, refresh-token reuse family handling, and deployment-secret/origin configuration on Render and Vercel. No marketplace workflows were implemented.

## PostgreSQL and Prisma database foundation milestone

Audit date: 2026-12-30

**Status:** Completed

### Verified completed

- Docker Desktop is running and Docker Compose is available.
- A root [docker-compose.yml](../docker-compose.yml) defines PostgreSQL 16 Alpine with:
  - database `sajha_bazaar`
  - persistent named volume `sajha_bazaar_postgres_data`
  - `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` environment interpolation
  - host port `5432:5432`
  - `pg_isready` health check
  - `unless-stopped` restart policy
- The container is running and reported healthy.
- `pg_isready` reports that PostgreSQL accepts connections.
- Direct SQL connected as the configured database user to `sajha_bazaar`.
- Root [.env.example](../.env.example) and [apps/api/.env.example](../apps/api/.env.example) document non-secret placeholders/configuration.
- Ignored local `.env` and `apps/api/.env` files contain the development credentials and `DATABASE_URL`.
- `.env` files are confirmed ignored by Git.
- Prisma loaded `DATABASE_URL` from `apps/api/.env`.
- Prisma schema validation passed.
- Prisma Client was generated successfully.
- Prisma Client `$queryRawUnsafe` connected to `sajha_bazaar` and returned `current_database=sajha_bazaar`, `current_user=sajha_bazaar`.
- Initial migration `20261230050132_init` was created and applied.
- Prisma migration status reports: `Database schema is up to date!`
- At the initial database audit, PostgreSQL contained 17 application tables and 22 foreign keys. Catalog migrations add `product_variants`, `inventory_movements`, their relations, and the category hierarchy.
- PostgreSQL currently contains 19 application tables, 27 foreign keys, and the inventory CHECK constraints; `_prisma_migrations` is separate.
- Workspace TypeScript checks passed.

### Database verification

Application tables present after migration:

```text
addresses
audit_logs
auth_sessions
categories
order_items
parent_orders
payment_disputes
payment_receipts
platform_settings
product_images
products
reviews
users
vendor_bank_details
vendor_orders
vendors
wishlist_items
```

PostgreSQL enum types and foreign-key relationships for user, vendor, product, review, wishlist, order, receipt, dispute, and audit records were created by the initial migration.

### Root database scripts

- `npm run db:up`
- `npm run db:down`
- `npm run db:logs`
- `npm run db:status`

`db:down` uses `docker compose down` without `-v`, so it preserves the named PostgreSQL volume and existing database data.

## Completed

### Monorepo and workspace setup

- npm workspaces are configured for `apps/web`, `apps/api`, and `packages/shared`.
- Root scripts exist for workspace build, typecheck, and test execution.
- Workspace dependency resolution was verified with `npm.cmd ls --workspaces --depth=0`.
- Git is initialized on `main` and tracks `origin/main`; the worktree was clean before and after the audit.
- Build output and `.env` files are excluded by the relevant ignore rules.

### Frontend

- The existing Vite + React + TypeScript application is preserved.
- React Router routes are implemented for:
  - Marketplace home, product list/detail, store list/detail, cart, checkout, order confirmation, login, and registration.
  - Customer account profile, orders, payments, and wishlist.
  - Vendor overview, products, orders, and settings.
  - Admin overview, vendors, customers, products, categories, orders/disputes, and settings.
- Core layouts, shared UI components, shared marketplace components, and dashboard components are present.
- React 19, Zustand, React Hook Form, Zod, Recharts, Sonner, Tailwind CSS, and Lucide dependencies are resolved.
- The frontend production build completed successfully.
- Frontend TypeScript validation passed.

### Backend foundation

- Express + TypeScript API workspace is configured and its TypeScript check passed.
- Security and transport middleware is present: Helmet, credentialed CORS, a 1 MB JSON limit, 404 handling, and centralized error handling.
- Zod environment parsing is implemented for API port, frontend origin, node environment, and PostgreSQL URL.
- Zod request-validation middleware is present.
- The API build completed successfully.
- A live built API process passed:
  - `GET /api/v1/health` returned HTTP 200 and `{"status":"ok"}`.
  - An unknown route returned a structured HTTP 404 response.

### Shared contracts

- `packages/shared` builds successfully.
- Zod schemas and transport types exist for roles and status values.
- Shared success, error, and pagination response types are defined.

### Database design

- PostgreSQL/Prisma is configured as the persistence architecture.
- A comprehensive Prisma schema is present for users, sessions, vendors, categories, products, images, reviews, addresses, wishlists, parent/vendor orders, order items, receipts, disputes, settings, and audit logs.
- Decimal, UUID, timestamp, JSONB, uniqueness, and index decisions are documented.
- Architecture and database-schema documentation is present.

## In progress

### Frontend data integration

Many pages and workflows exist, but the implementation is still primarily a mock/static UI rather than a verified API-backed application:

- Customer marketplace, account, vendor, and admin screens exist and route successfully.
- Zustand/cart-related state exists in source, but remote HTTP integration is not established.
- Axios and TanStack Query are planned but are not configured as API integrations.
- Frontend behavior that depends on server data, authentication, inventory, checkout totals, or payment proofs is not proven end-to-end.

### Monorepo/database preparation

- Workspace structure and scripts are complete enough to compile and build.
- Local PostgreSQL and Prisma database configuration are complete for development.
- Authentication, vendor management, and catalog migrations are applied and Prisma reports the schema is in sync.

## Not started

The following planned features have no verified implementation:

1. Account profile/address management, reviews, and wishlist APIs.
2. Payment/dispute-linked vendor fulfillment notifications and additional admin customer/product/settings workflows.
3. Manual payment receipt upload/verification and dispute resolution.
4. Database seed data.
5. Automated unit and end-to-end suites beyond the current API integration suite.
6. CI/CD and deployment configuration.
7. Persistent production media/object storage.
8. Authenticated frontend integration with live API data.

## Issues and blockers

### Confirmed

- The web production build emits a Vite configuration warning: native config loading does not support `__dirname`; migration to `import.meta.dirname` is recommended by Vite.
- The web production build emits a bundle-size warning: the generated JavaScript bundle is approximately 1.09 MB before gzip.
- The existing `apps/web/.env.example` is AI Studio-oriented and does not document API integration variables.

### Unverified / configuration dependent

- Checkout, payment, account CRUD, wishlist, and review behavior has not been exercised because those features are not implemented.
- Frontend runtime behavior beyond compilation/build was not browser-automated in this audit.
- Security dependency advisories were not re-audited as part of this no-install audit.
- Database seed data has not been created.
- Explicit PostgreSQL CHECK constraints for rating, commission, order quantities, and other non-inventory invariants remain unimplemented.

## Project structure

```text
Sajha Bazar/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── config/env.ts
│   │   │   ├── lib/prisma.ts
│   │   │   ├── middleware/
│   │   │   ├── routes/
│   │   │   │   ├── auth.route.ts
│   │   │   │   ├── categories.route.ts
│   │   │   │   ├── products.route.ts
│   │   │   │   ├── vendor-products.route.ts
│   │   │   │   └── vendor.route.ts
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── .env.example
│   └── web/
│       ├── src/
│       │   ├── components/
│       │   ├── pages/
│       │   ├── assets/
│       │   ├── App.tsx
│       │   ├── index.css
│       │   ├── main.tsx
│       │   └── types/index.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── packages/
│   └── shared/
│       ├── src/index.ts
│       ├── package.json
│       └── tsconfig.json
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── development-progress.md
├── docker-compose.yml
├── .env.example
├── package.json
└── package-lock.json
```

Key configuration and implementation files:

- [package.json](../package.json) — npm workspaces and root scripts.
- [apps/web/src/App.tsx](../apps/web/src/App.tsx) — current customer/vendor/admin route map.
- [apps/api/src/app.ts](../apps/api/src/app.ts) — API middleware and route registration.
- [apps/api/src/server.ts](../apps/api/src/server.ts) — HTTP listener and shutdown handling.
- [apps/api/src/routes/vendor-products.route.ts](../apps/api/src/routes/vendor-products.route.ts) — vendor product, variant, image, and inventory endpoints.
- [apps/api/src/routes/products.route.ts](../apps/api/src/routes/products.route.ts) — public product catalog and detail endpoints.
- [apps/api/src/routes/categories.route.ts](../apps/api/src/routes/categories.route.ts) — public and admin category endpoints.
- [apps/api/prisma/schema.prisma](../apps/api/prisma/schema.prisma) — PostgreSQL persistence model.
- [packages/shared/src/index.ts](../packages/shared/src/index.ts) — shared Zod schemas and response types.
- [docs/architecture.md](./architecture.md) — workspace boundaries and integration plan.
- [docs/database-schema.md](./database-schema.md) — database model and constraints documentation.

## Tests and validation

All commands below used the Windows npm `.cmd` entry point to bypass the PowerShell script execution-policy wrapper.

| Command | Actual result |
|---|---|
| `npm.cmd run typecheck` | Passed. Shared, web, and API workspaces reported no TypeScript errors. |
| `npm.cmd test` | Passed. 3 API integration test files; 21 tests passed. |
| `npm.cmd run build` | Passed. Shared and API TypeScript builds and the Vite production build completed; the existing `__dirname` and large bundle warnings remain. |
| `npm.cmd run db:up` | Passed. Docker Compose started PostgreSQL and the container became healthy. |
| `npm.cmd run db:status` | Passed. PostgreSQL 16 container is healthy and mapping `5432:5432`. |
| `docker compose exec -T postgres pg_isready -U sajha_bazaar -d sajha_bazaar` | Passed. PostgreSQL reports accepting connections. |
| `npm.cmd run prisma:validate --workspace=@sajhabazaar/api` | Passed. Prisma loaded `apps/api/.env` and the schema is valid. |
| `npm.cmd run prisma:generate --workspace=@sajhabazaar/api` | Passed. Prisma Client 6.19.3 was generated. |
| Initial Prisma migration `20261230050132_init` | Passed. Migration was created and applied; migration status is up to date. |
| Vendor/store and catalog migrations | Passed. Vendor application fields, variants, inventory movements, category hierarchy, and inventory CHECK constraints are applied. |
| `npm.cmd run db:migrate --workspace=@sajhabazaar/api` | Passed. Prisma reports the database schema is in sync. |
| Prisma `$queryRawUnsafe` connectivity probe | Passed. Returned database `sajha_bazaar`, user `sajha_bazaar`, and connected value `1`. |
| `npm.cmd ls --workspaces --depth=0` | Passed. All workspace packages and dependencies resolved. |
| `curl.exe -i --max-time 5 http://localhost:4000/api/v1/health` | Passed. HTTP 200; `{"status":"ok"}`. |
| `curl.exe -i --max-time 5 http://localhost:4000/api/v1/not-found` | Passed. HTTP 404 with a structured `NOT_FOUND` JSON error. |
| Product/vendor/category API integration tests | Passed. Ownership and authorization, product/variant CRUD, catalog visibility and filters, inventory movements and negative-stock rejection, media upload validation, and category management are covered. |

One optional migration-status command attempt using `prisma migrate dev --status` was invalid for that CLI command. The correct `prisma migrate status` command passed. The initial validation and test attempts through `npm.ps1` were also blocked by PowerShell execution policy and are not counted as project failures.

## Exact next steps

Remaining work includes:

1. Configure persistent Render/object storage for store and product media before production.
2. Integrate the existing frontend screens with the API in a separate approved milestone.
3. Implement account CRUD, reviews, wishlist, order flows, checkout, payments, and disputes in their approved phases.
4. Add seed data, end-to-end tests, and CI/CD.
