-- CreateEnum
CREATE TYPE "vendor_application_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "applicationStatus" "vendor_application_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "approvedAt" TIMESTAMPTZ(3),
ADD COLUMN     "bannerUrl" TEXT,
ADD COLUMN     "businessAddress" TEXT,
ADD COLUMN     "businessType" TEXT,
ADD COLUMN     "district" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "province" TEXT,
ADD COLUMN     "registrationNumber" TEXT,
ADD COLUMN     "rejectionReason" TEXT;

-- CreateIndex
CREATE INDEX "vendors_applicationStatus_createdAt_idx" ON "vendors"("applicationStatus", "createdAt");
