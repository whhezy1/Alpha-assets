"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { clientIp, requireCan } from "@/lib/guard";
import { writeAudit } from "@/lib/audit";

function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  return v.trim();
}

export async function createPurchaseOrder(formData: FormData): Promise<void> {
  const session = await requireCan("intake:write");
  const vendorId = str(formData, "vendorId");
  if (!vendorId) throw new Error("Vendor is required.");

  const canFinance = session.can("finance:view");
  const year = new Date().getFullYear();
  const count = await prisma.purchaseOrder.count();
  const poNumber = `PO-AMG-${year}-${String(count + 1).padStart(4, "0")}`;

  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber,
      vendorId,
      invoiceRef: str(formData, "invoiceRef"),
      currency: canFinance ? (str(formData, "currency") ?? "NGN") : "NGN",
      totalCost: canFinance ? Number(str(formData, "totalCost") ?? "0") : 0,
      purchaseDate: str(formData, "purchaseDate")
        ? new Date(str(formData, "purchaseDate")!)
        : new Date(),
      notes: str(formData, "notes"),
    },
  });

  await writeAudit({
    entityType: "PurchaseOrder",
    entityId: po.id,
    action: "PO_CREATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { poNumber, vendorId, totalCost: po.totalCost, currency: po.currency },
  });

  revalidatePath("/intake");
  revalidatePath("/dashboard");
}

export async function receiveStock(formData: FormData): Promise<void> {
  const session = await requireCan("intake:write");
  const assetId = str(formData, "assetId");
  if (!assetId) throw new Error("Missing asset.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");
  if (asset.status !== "Ordered") throw new Error("Only ordered assets can be received into stock.");

  const canFinance = session.can("finance:view");
  const purchaseOrderId = str(formData, "purchaseOrderId") ?? asset.purchaseOrderId;
  const cost =
    canFinance && str(formData, "acquisitionCost")
      ? Number(str(formData, "acquisitionCost"))
      : asset.acquisitionCost;

  if (!purchaseOrderId) throw new Error("Link a purchase order before moving to stock.");
  if (!cost || cost <= 0) throw new Error("Acquisition cost is required for stock intake.");

  const purchaseDate = str(formData, "purchaseDate")
    ? new Date(str(formData, "purchaseDate")!)
    : asset.purchaseDate ?? new Date();
  const warrantyExpiry = str(formData, "warrantyExpiry")
    ? new Date(str(formData, "warrantyExpiry")!)
    : asset.warrantyExpiry;

  await prisma.asset.update({
    where: { id: assetId },
    data: {
      status: "In Stock",
      purchaseOrderId,
      acquisitionCost: cost,
      currency: canFinance ? (str(formData, "currency") ?? asset.currency ?? "NGN") : asset.currency ?? "NGN",
      purchaseDate,
      warrantyExpiry,
    },
  });

  await writeAudit({
    entityType: "Asset",
    entityId: assetId,
    assetId,
    action: "STOCK_RECEIVED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: asset.status, acquisitionCost: asset.acquisitionCost },
    after: { status: "In Stock", acquisitionCost: cost, purchaseOrderId },
  });

  revalidatePath("/intake");
  revalidatePath("/assets");
  revalidatePath("/dashboard");
}
