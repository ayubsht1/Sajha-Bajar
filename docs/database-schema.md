# Database schema

The schema is defined in `apps/api/prisma/schema.prisma` and targets PostgreSQL through Prisma.

## Models and relationships

- `User` owns addresses, orders, reviews, wishlist items, and sessions. A user may own one `Vendor`.
- `Vendor` belongs to its owner, has optional `VendorBankDetails`, and owns products and vendor orders.
- `Category` groups products. A product belongs to one category and one vendor, has ordered `ProductImage` rows, reviews, and wishlist references.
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
- Foreign-key delete behavior protects order history while allowing dependent transient records such as wishlist entries and product images to cascade where appropriate.

## Constraints and operational caveats

Prisma models the foreign keys, uniqueness, nullability, and indexes above. Business invariants such as nonnegative stock/amounts, positive order-item quantity, rating range, commission range, and one default address per user require explicit database `CHECK`/partial unique constraints in a migration; they are not represented by the Prisma schema alone yet.

No local PostgreSQL connection is configured in this checkout, so no database migration or live connection has been verified. Do not substitute the example `DATABASE_URL` for a real connection.
