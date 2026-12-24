ALTER TABLE "RefundRequest" ADD COLUMN "planCancellationStatus" TEXT, ADD COLUMN "planCanceledAt" TIMESTAMP(3);
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_planCancellationStatus_check" CHECK ("planCancellationStatus" IS NULL OR "planCancellationStatus" IN ('CANCELED','ALREADY_FREE','DIFFERENT_TERM','NEEDS_REVIEW'));
