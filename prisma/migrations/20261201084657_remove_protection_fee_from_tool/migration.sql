/*
  Warnings:

  - You are about to drop the column `protectionFee` on the `Tool` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[name]` on the table `Package` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Package" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Tool" DROP COLUMN "protectionFee";

-- CreateIndex
CREATE UNIQUE INDEX "Package_name_key" ON "Package"("name");
