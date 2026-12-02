/*
  Warnings:

  - You are about to drop the column `ownerId` on the `ToolUnit` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "ToolUnit" DROP CONSTRAINT "ToolUnit_ownerId_fkey";

-- AlterTable
ALTER TABLE "ToolUnit" DROP COLUMN "ownerId",
ADD COLUMN     "userId" INTEGER;

-- AddForeignKey
ALTER TABLE "ToolUnit" ADD CONSTRAINT "ToolUnit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
