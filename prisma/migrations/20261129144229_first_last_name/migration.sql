/*
  Warnings:

  - The values [TOOL_UNAVAILABLE] on the enum `CancelReason` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `fullName` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `isBanned` on the `User` table. All the data in the column will be lost.
  - Added the required column `firstName` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lastName` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'BANNED');

-- AlterEnum
BEGIN;
CREATE TYPE "CancelReason_new" AS ENUM ('CUSTOMER_REQUEST', 'NO_SHOW', 'DELIVERY_NOT_POSSIBLE');
ALTER TABLE "Booking" ALTER COLUMN "cancelReason" TYPE "CancelReason_new" USING ("cancelReason"::text::"CancelReason_new");
ALTER TYPE "CancelReason" RENAME TO "CancelReason_old";
ALTER TYPE "CancelReason_new" RENAME TO "CancelReason";
DROP TYPE "public"."CancelReason_old";
COMMIT;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "fullName",
DROP COLUMN "isBanned",
ADD COLUMN     "firstName" TEXT NOT NULL,
ADD COLUMN     "lastName" TEXT NOT NULL,
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE';
