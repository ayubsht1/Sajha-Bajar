ALTER TYPE "payment_status" RENAME VALUE 'AWAITING_PAYMENT' TO 'UNPAID';
ALTER TYPE "payment_status" RENAME VALUE 'VERIFICATION_PENDING' TO 'PENDING_VERIFICATION';
ALTER TYPE "payment_status" ADD VALUE 'REFUNDED';

ALTER TYPE "receipt_status" RENAME VALUE 'PENDING' TO 'PENDING_VERIFICATION';

ALTER TABLE "vendor_bank_details"
ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "payment_receipts"
ADD COLUMN "vendorId" UUID,
ADD COLUMN "storageKey" TEXT,
ADD COLUMN "contentType" TEXT,
ADD COLUMN "paymentAmount" DECIMAL(12,2),
ADD COLUMN "transactionDate" TIMESTAMPTZ(3);

UPDATE "payment_receipts" AS receipt
SET "vendorId" = vendor_order."vendorId"
FROM "vendor_orders" AS vendor_order
WHERE receipt."vendorOrderId" = vendor_order."id";

ALTER TABLE "payment_receipts"
ALTER COLUMN "vendorId" SET NOT NULL,
ALTER COLUMN "imageUrl" DROP NOT NULL;

CREATE TYPE "payment_event_action" AS ENUM ('SUBMITTED', 'VERIFIED', 'REJECTED', 'REFUNDED');

CREATE TABLE "payment_events" (
    "id" UUID NOT NULL,
    "vendorOrderId" UUID NOT NULL,
    "receiptId" UUID,
    "actorId" UUID NOT NULL,
    "action" "payment_event_action" NOT NULL,
    "fromStatus" "payment_status",
    "toStatus" "payment_status" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payment_receipts_vendorId_referenceNumber_key"
ON "payment_receipts"("vendorId", "referenceNumber");

CREATE INDEX "payment_receipts_vendorId_status_submittedAt_idx"
ON "payment_receipts"("vendorId", "status", "submittedAt");

CREATE INDEX "payment_events_vendorOrderId_createdAt_idx"
ON "payment_events"("vendorOrderId", "createdAt");

CREATE INDEX "payment_events_receiptId_createdAt_idx"
ON "payment_events"("receiptId", "createdAt");

ALTER TABLE "payment_receipts"
ADD CONSTRAINT "payment_receipts_vendorId_fkey"
FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payment_events"
ADD CONSTRAINT "payment_events_vendorOrderId_fkey"
FOREIGN KEY ("vendorOrderId") REFERENCES "vendor_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payment_events"
ADD CONSTRAINT "payment_events_receiptId_fkey"
FOREIGN KEY ("receiptId") REFERENCES "payment_receipts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payment_events"
ADD CONSTRAINT "payment_events_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
