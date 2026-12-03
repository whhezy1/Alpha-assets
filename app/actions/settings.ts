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

export async function updateCategory(formData: FormData): Promise<void> {
  const session = await requireCan("settings:write");
  const categoryId = str(formData, "categoryId");
  const months = Number(str(formData, "depreciationMonths") ?? "0");
  if (!categoryId || !months) throw new Error("Category and depreciation months are required.");

  const category = await prisma.assetCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw new Error("Category not found.");

  await prisma.assetCategory.update({
    where: { id: categoryId },
    data: { depreciationMonths: months },
  });

  await writeAudit({
    entityType: "AssetCategory",
    entityId: categoryId,
    action: "CATEGORY_UPDATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { depreciationMonths: category.depreciationMonths },
    after: { depreciationMonths: months },
  });

  revalidatePath("/settings");
}

export async function toggleConnector(formData: FormData): Promise<void> {
  const session = await requireCan("settings:write");
  const connectorId = str(formData, "connectorId");
  if (!connectorId) throw new Error("Missing connector.");

  const connector = await prisma.integrationConnector.findUnique({ where: { id: connectorId } });
  if (!connector) throw new Error("Connector not found.");

  const next = connector.status === "CONNECTED" ? "MOCK" : "CONNECTED";
  await prisma.integrationConnector.update({
    where: { id: connectorId },
    data: { status: next, lastSyncAt: new Date() },
  });

  await writeAudit({
    entityType: "IntegrationConnector",
    entityId: connectorId,
    action: "CONNECTOR_STATUS_CHANGED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: connector.status },
    after: { status: next },
  });

  revalidatePath("/settings");
}
