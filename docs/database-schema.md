# Database schema

The schema is defined in `apps/api/prisma/schema.prisma` and targets PostgreSQL through Prisma.

## Models and relationships

- `User` owns addresses, orders, reviews, wishlist items, and sessions. A user may own one `Vendor`.
- `Vendor` belongs to its owner, has optional `VendorBankDetails`, and owns products and vendor orders. The vendor row also stores application status (`PENDING`, `APPROVED`, or `REJECTED`), rejection reason, approval timestamp, store profile, business address, and logo/banner URLs.
- `Category` groups products and may have a parent/children hierarchy. Categories are deactivated rather than deleted when referenced by products.
- `Product` belongs to one category and one vendor, has ordered `ProductImage` rows, optional `ProductVariant` rows, inventory movements, reviews, and wishlist references.
- `ProductVariant` stores a per-product SKU, JSONB attributes, price/compare-at price, active state, and independent stock.
- `InventoryMovement` records signed quantity changes, before/after counts, reason, actor, and timestamp. Product/variant stock cannot go negative; DB checks ensure movement counts reconcile.
- `ParentOrder` belongs optionally to a registered user (guest checkout is represented by a null user relation) and snapshots customer contact and shipping-address data. It contains vendor orders.
- `VendorOrder` belongs to one parent order and one vendor. It snapshots bank details, totals, commission, and fulfillment/payment status; it contains immutable `OrderItem` snapshots, receipt attempts, and disputes.
- `PaymentReceipt` stores each submitted proof and its review outcome. Submission and verifier users are related separately.
- `PaymentDispute` relates a customer, a vendor order, and optionally the resolving administrator.
- `PlatformSettings` stores the single platform configuration record; `AuditLog` records actor/action/entity metadata.

## Storage choices

- Primary and foreign keys use PostgreSQL-native UUID columns. Human-readable order numbers remain separate unique strings. This keeps public order identifiers compatible with the existing UI while using database-native IDs internally.
- Currency and percentage values use explicit `Decimal` precision/scale rather than floating point. API DTOs must serialize Decimal values to the numeric representation expected by the frontend.
- Timestamps use `Timestamptz(3)` for consistent timezone-aware storage.
- `JsonB` snapshots preserve the exact checkout delivery address and vendor bank instructions used when an order was placed.
- Product highlights use PostgreSQL string arrays; product images are separately ordered records.
- Unique constraints and indexes cover emails, slugs, SKU per vendor, wishlist pairs, session token hashes, order numbers, and common status/ownership queries.
- Vendor ownership is unique per user. Vendor applications are indexed by application status and creation time; application state is kept on the existing vendor row to avoid duplicate application/store records.
- Product SKUs are unique per vendor; variant SKUs are unique per product. Inventory and variant relations are indexed for ownership/history queries.
- Foreign-key delete behavior protects order history while allowing dependent transient records such as wishlist entries and product images to cascade where appropriate.

## Constraints and operational caveats

Prisma models the foreign keys, uniqueness, nullability, and indexes above. Explicit SQL CHECK constraints now prevent negative product/variant stock and ensure inventory movement before/delta/after counts reconcile. Other business invariants such as positive order-item quantity, rating range, commission range, and one default address per user still require explicit database CHECK/partial unique constraints.

Vendor and product media are stored on local disk during development, not in PostgreSQL. The media URL fields store paths only; production requires persistent disk or an object-storage service.
