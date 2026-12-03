-- DropIndex
DROP INDEX "Session_userId_idx";

-- DropIndex
DROP INDEX "ToolUnit_toolId_idx";

-- CreateIndex
CREATE INDEX "Booking_customerId_status_idx" ON "Booking"("customerId", "status");

-- CreateIndex
CREATE INDEX "Booking_status_createdAt_idx" ON "Booking"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_status_expiresAt_idx" ON "Booking"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "Booking_status_endTime_idx" ON "Booking"("status", "endTime");

-- CreateIndex
CREATE INDEX "BookingItem_bookingId_idx" ON "BookingItem"("bookingId");

-- CreateIndex
CREATE INDEX "BookingItem_toolId_idx" ON "BookingItem"("toolId");

-- CreateIndex
CREATE INDEX "OwnerEarning_ownerId_status_idx" ON "OwnerEarning"("ownerId", "status");

-- CreateIndex
CREATE INDEX "OwnerEarning_status_createdAt_idx" ON "OwnerEarning"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Package_isActive_idx" ON "Package"("isActive");

-- CreateIndex
CREATE INDEX "Payment_bookingId_type_idx" ON "Payment"("bookingId", "type");

-- CreateIndex
CREATE INDEX "Payment_recipientUserId_type_idx" ON "Payment"("recipientUserId", "type");

-- CreateIndex
CREATE INDEX "Payment_type_createdAt_idx" ON "Payment"("type", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "TechnicianAssignment_status_createdAt_idx" ON "TechnicianAssignment"("status", "createdAt");

-- CreateIndex
CREATE INDEX "TechnicianAssignment_technicianId_status_idx" ON "TechnicianAssignment"("technicianId", "status");

-- CreateIndex
CREATE INDEX "Tool_categoryId_isActive_idx" ON "Tool"("categoryId", "isActive");

-- CreateIndex
CREATE INDEX "Tool_isActive_idx" ON "Tool"("isActive");

-- CreateIndex
CREATE INDEX "ToolImage_toolId_isPrimary_idx" ON "ToolImage"("toolId", "isPrimary");

-- CreateIndex
CREATE INDEX "ToolUnit_toolId_status_idx" ON "ToolUnit"("toolId", "status");

-- CreateIndex
CREATE INDEX "ToolUnit_ownerId_idx" ON "ToolUnit"("ownerId");

-- CreateIndex
CREATE INDEX "User_role_status_idx" ON "User"("role", "status");
