# Architecture

## Workspace boundaries

- `apps/web` preserves the existing Vite + React + TypeScript application, React Router routes, Tailwind styling, and custom UI components.
- `apps/api` owns the Express + TypeScript HTTP API, request validation, business services, Prisma Client, and PostgreSQL schema.
- `packages/shared` contains transport-level types and enums that can safely be used by both apps. It must not own feature workflows or persistence logic.

The repository uses npm workspaces without a monorepo framework. Frontend and API development scripts are separate so either app can be started independently.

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

The intended versioned resource groups are `/api/v1/auth`, `/catalog`, `/products`, `/stores`, `/categories`, `/account`, `/addresses`, `/wishlist`, `/orders`, `/vendor`, `/admin`, `/payments`, `/reviews`, and `/disputes`. Handlers should remain thin: routes validate input, controllers translate transport shapes, services enforce role and business rules, and Prisma persists records.

Implemented API areas:

- Health: `GET /api/v1/health`.
- Authentication and session endpoints under `/api/v1/auth`.
- Account self-view and owner/admin account lookup under `/api/v1/account`.
- Vendor applications, applicant status, approved vendor store profile updates, and store-media uploads under `/api/v1/vendor`.
- Admin vendor application review and store profile administration under `/api/v1/admin/vendors`.
- Vendor-owned product CRUD, image upload, variants, and inventory adjustments under `/api/v1/vendor/products`.
- Public published/in-stock product catalog under `/api/v1/products`.
- Public active category reads and admin category management under `/api/v1/categories` and `/api/v1/admin/categories`.

Order, checkout, payment, and dispute APIs remain unimplemented.

## Integration principles

- PostgreSQL is authoritative for account, catalog, inventory, order, payment-review, and admin state.
- Keep the Zustand client state for transient UI and, if desired, a guest cart. Revalidate product, vendor, stock, price, shipping, and commission values server-side at checkout.
- Use Axios for HTTP calls and TanStack Query for remote cache/loading/error state in a later integration milestone.
- Preserve current page/component UX; API integration should replace mock data access rather than duplicate or redesign components.
- Protect account/vendor/admin data with server-side authorization. Avoid returning vendor bank account details except to authorized vendor/admin views and the relevant order checkout/payment flow.
- Store uploaded image objects outside PostgreSQL and persist URLs/metadata. Do not persist base64 uploads in local storage.
- Current vendor and product image uploads use the ignored local `apps/api/uploads` directory for development. Production requires persistent Render storage or external object storage.

## Configuration and security

Runtime configuration is parsed by Zod in `apps/api/src/config/env.ts`. `.env` files, dependencies, build output, local uploads, and generated Prisma clients are excluded from Git. Example environment files remain trackable.

The backend foundation enables Helmet, a configured credentialed CORS origin, bounded JSON request bodies, structured 404/error responses, and a reusable Zod request-validation middleware.
