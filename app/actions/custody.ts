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

export async function createHandover(formData: FormData): Promise<void> {
  const session = await requireCan("custody:write");
  const assetId = str(formData, "assetId");
  const toUserId = str(formData, "toUserId");
  if (!assetId || !toUserId) throw new Error("Asset and custodian are required.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");
  if (asset.status === "Retired/Disposed" || asset.status === "Missing/Lost") {
    throw new Error("This asset is not available for custody assignment.");
  }

  const record = await prisma.custodyRecord.create({
    data: {
      assetId,
      fromUserId: session.user.id,
      toUserId,
      type: asset.custodianId ? "TRANSFER" : "HANDOVER",
      status: "PENDING",
      notes: str(formData, "notes") ?? "Handover awaiting digital signature.",
    },
  });

  await writeAudit({
    entityType: "CustodyRecord",
    entityId: record.id,
    assetId,
    action: "HANDOVER_CREATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { assetId, toUserId, type: record.type, status: "PENDING" },
  });

  revalidatePath("/custody");
  revalidatePath("/assets");
  revalidatePath(`/assets/${assetId}`);
}

export async function signHandover(formData: FormData): Promise<void> {
  const session = await requireCan("custody:sign");
  const custodyId = str(formData, "custodyId");
  const signatureData = str(formData, "signatureData");
  const signedName = str(formData, "signedName");
  if (!custodyId) throw new Error("Missing handover record.");

  const record = await prisma.custodyRecord.findUnique({ where: { id: custodyId } });
  if (!record) throw new Error("Handover not found.");
  if (record.status === "SIGNED") return;

  const canOverride =
    session.user.id === record.toUserId || session.role.permissions.includes("custody:write");
  if (!canOverride) throw new Error("Only the receiving custodian can sign this handover.");

  await prisma.custodyRecord.update({
    where: { id: custodyId },
    data: {
      status: "SIGNED",
      signedById: session.user.id,
      signatureData: signatureData ?? "data:image/svg+xml;base64,c2lnbmVk",
      signedAt: new Date(),
      notes: signedName ? `${record.notes ?? ""} — signed by ${signedName}`.trim() : record.notes,
    },
  });

  await prisma.asset.update({
    where: { id: record.assetId },
    data: { status: "Assigned", custodianId: record.toUserId },
  });

  await writeAudit({
    entityType: "CustodyRecord",
    entityId: custodyId,
    assetId: record.assetId,
    action: "CUSTODY_SIGNED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { status: "SIGNED", custodianId: record.toUserId, assetStatus: "Assigned" },
  });

  revalidatePath("/custody");
  revalidatePath("/assets");
  revalidatePath("/dashboard");
  revalidatePath(`/assets/${record.assetId}`);
}

export async function returnAsset(formData: FormData): Promise<void> {
  const session = await requireCan("custody:write");
  const assetId = str(formData, "assetId");
  const condition = str(formData, "condition") ?? "Good";
  if (!assetId) throw new Error("Missing asset.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");

  await prisma.asset.update({
    where: { id: assetId },
    data: { status: "In Stock", custodianId: null, condition },
  });

  await prisma.custodyRecord.create({
    data: {
      assetId,
      fromUserId: asset.custodianId,
      toUserId: session.user.id,
      type: "RETURN",
      status: "SIGNED",
      signedById: session.user.id,
      notes: `Returned to IT stock. Condition graded: ${condition}.`,
      signedAt: new Date(),
    },
  });

  await writeAudit({
    entityType: "Asset",
    entityId: assetId,
    assetId,
    action: "RETURNED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: asset.status, custodianId: asset.custodianId },
    after: { status: "In Stock", condition },
  });

  revalidatePath("/custody");
  revalidatePath("/assets");
  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/dashboard");
}
