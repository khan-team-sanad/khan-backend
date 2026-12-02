/*
  Warnings:

  - You are about to drop the column `userId` on the `ToolUnit` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "ToolUnit" DROP CONSTRAINT "ToolUnit_userId_fkey";

-- AlterTable
ALTER TABLE "ToolUnit" DROP COLUMN "userId",
ADD COLUMN     "ownerId" INTEGER;

-- AddForeignKey
ALTER TABLE "ToolUnit" ADD CONSTRAINT "ToolUnit_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
