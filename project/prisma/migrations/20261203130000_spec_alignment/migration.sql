-- AlterEnum
ALTER TYPE "CancelReason" ADD VALUE 'TOOL_UNAVAILABLE';

-- AlterTable
ALTER TABLE "Tool" DROP COLUMN "availableUnits";
