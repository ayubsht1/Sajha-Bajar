UPDATE "vendors"
SET
    "applicationStatus" = 'APPROVED',
    "approvedAt" = COALESCE("approvedAt", "updatedAt")
WHERE "status" = 'ACTIVE';