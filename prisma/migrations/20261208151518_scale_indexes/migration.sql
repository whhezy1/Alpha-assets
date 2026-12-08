-- CreateIndex
CREATE INDEX "Asset_warrantyExpiry_idx" ON "Asset"("warrantyExpiry");

-- CreateIndex
CREATE INDEX "Asset_renewalDate_idx" ON "Asset"("renewalDate");

-- CreateIndex
CREATE INDEX "Asset_serial_idx" ON "Asset"("serial");

-- CreateIndex
CREATE INDEX "Asset_custodianId_idx" ON "Asset"("custodianId");

-- CreateIndex
CREATE INDEX "Asset_externalCustodianId_idx" ON "Asset"("externalCustodianId");

-- CreateIndex
CREATE INDEX "Asset_purchaseDate_idx" ON "Asset"("purchaseDate");

-- CreateIndex
CREATE INDEX "Asset_createdAt_idx" ON "Asset"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_assetId_idx" ON "AuditLog"("assetId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "CustodyRecord_status_toUserId_idx" ON "CustodyRecord"("status", "toUserId");

-- CreateIndex
CREATE INDEX "CustodyRecord_status_externalUserId_idx" ON "CustodyRecord"("status", "externalUserId");

-- CreateIndex
CREATE INDEX "CustodyRecord_assetId_idx" ON "CustodyRecord"("assetId");

-- CreateIndex
CREATE INDEX "DisposalRequest_status_idx" ON "DisposalRequest"("status");

-- CreateIndex
CREATE INDEX "DisposalRequest_assetId_idx" ON "DisposalRequest"("assetId");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_active_idx" ON "User"("active");
