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

export async function requestDisposal(formData: FormData): Promise<void> {
  const session = await requireCan("disposal:request");
  const assetId = str(formData, "assetId");
  const reason = str(formData, "reason");
  if (!assetId || !reason) throw new Error("Asset and reason are required.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");
  if (asset.status === "Retired/Disposed") throw new Error("Asset is already disposed.");

  const existing = await prisma.disposalRequest.findFirst({
    where: { assetId, status: { in: ["PENDING", "IT_APPROVED", "APPROVED"] } },
  });
  if (existing) throw new Error("An open disposal request already exists for this asset.");

  const request = await prisma.disposalRequest.create({
    data: { assetId, reason, requestedById: session.user.id, status: "PENDING" },
  });

  await writeAudit({
    entityType: "DisposalRequest",
    entityId: request.id,
    assetId,
    action: "DISPOSAL_REQUESTED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { assetId, reason, status: "PENDING" },
  });

  revalidatePath("/disposal");
}

export async function approveDisposal(formData: FormData): Promise<void> {
  const session = await requireCan("disposal:approve:it");
  const requestId = str(formData, "requestId");
  if (!requestId) throw new Error("Missing disposal request.");

  const request = await prisma.disposalRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("Disposal request not found.");

  const next = await prisma.disposalRequest.update({
    where: { id: requestId },
    data: {
      itApprovedById: session.user.id,
      status: request.financeApprovedById ? "APPROVED" : "IT_APPROVED",
    },
  });

  await writeAudit({
    entityType: "DisposalRequest",
    entityId: requestId,
    assetId: request.assetId,
    action: "DISPOSAL_IT_APPROVED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: request.status },
    after: { status: next.status },
  });

  revalidatePath("/disposal");
}

export async function financeApproveDisposal(formData: FormData): Promise<void> {
  const session = await requireCan("disposal:approve:finance");
  const requestId = str(formData, "requestId");
  if (!requestId) throw new Error("Missing disposal request.");

  const request = await prisma.disposalRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("Disposal request not found.");

  const next = await prisma.disposalRequest.update({
    where: { id: requestId },
    data: {
      financeApprovedById: session.user.id,
      status: request.itApprovedById ? "APPROVED" : "PENDING",
    },
  });

  await writeAudit({
    entityType: "DisposalRequest",
    entityId: requestId,
    assetId: request.assetId,
    action: "DISPOSAL_FINANCE_APPROVED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: request.status },
    after: { status: next.status },
  });

  revalidatePath("/disposal");
}

export async function attachCertificate(formData: FormData): Promise<void> {
  const session = await requireCan("disposal:approve:it");
  const requestId = str(formData, "requestId");
  const certificateName = str(formData, "certificateName");
  const certificateRef = str(formData, "certificateRef");
  if (!requestId || !certificateName) throw new Error("Certificate name is required.");

  const request = await prisma.disposalRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("Disposal request not found.");
  if (!request.itApprovedById || !request.financeApprovedById) {
    throw new Error("Both IT and Finance approvals are required before disposal.");
  }

  await prisma.disposalRequest.update({
    where: { id: requestId },
    data: {
      status: "COMPLETED",
      certificateName,
      certificateRef,
      completedAt: new Date(),
    },
  });

  await prisma.asset.update({
    where: { id: request.assetId },
    data: { status: "Retired/Disposed" },
  });

  await writeAudit({
    entityType: "DisposalRequest",
    entityId: requestId,
    assetId: request.assetId,
    action: "DISPOSAL_COMPLETED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: request.status },
    after: { status: "COMPLETED", certificateName, certificateRef, assetStatus: "Retired/Disposed" },
  });

  revalidatePath("/disposal");
  revalidatePath("/assets");
  revalidatePath("/dashboard");
}
