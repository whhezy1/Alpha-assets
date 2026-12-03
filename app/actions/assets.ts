"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireCan, clientIp } from "@/lib/guard";
import { writeAudit } from "@/lib/audit";

function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  return v.trim();
}

function num(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (v === null) return null;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function date(fd: FormData, key: string): Date | null {
  const v = str(fd, key);
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const ALLOWED: Record<string, string[]> = {
  Ordered: ["In Stock"],
  "In Stock": ["Assigned", "Retired/Disposed"],
  Assigned: ["Under Repair", "Missing/Lost", "In Stock", "Retired/Disposed"],
  "Under Repair": ["Assigned", "In Stock", "Missing/Lost"],
  "Missing/Lost": ["In Stock", "Retired/Disposed"],
  "Retired/Disposed": [],
};

async function nextTag(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `AMG-IT-${year}-`;
  const last = await prisma.asset.findFirst({
    where: { tag: { startsWith: prefix } },
    orderBy: { tag: "desc" },
    select: { tag: true },
  });
  const n = last ? Number(last.tag.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export async function createAsset(formData: FormData): Promise<void> {
  const session = await requireCan("asset:write");
  const name = str(formData, "name");
  const categoryId = str(formData, "categoryId");
  const siteId = str(formData, "siteId");
  if (!name || !categoryId || !siteId) throw new Error("Name, category and site are required.");

  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site) throw new Error("Unknown site.");

  const category = await prisma.assetCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw new Error("Unknown category.");

  const software = category.kind === "SOFTWARE";
  const canFinance = session.can("finance:view");
  const tag = await nextTag();
  const cost = canFinance ? num(formData, "acquisitionCost") : null;
  const seats = num(formData, "seats");

  const asset = await prisma.asset.create({
    data: {
      tag,
      name,
      assetType: software ? "SOFTWARE" : "HARDWARE",
      categoryId,
      manufacturer: str(formData, "manufacturer"),
      model: str(formData, "model"),
      serial: str(formData, "serial"),
      macAddress: str(formData, "macAddress"),
      imei: str(formData, "imei"),
      status: str(formData, "status") ?? (software ? "In Stock" : "In Stock"),
      condition: str(formData, "condition") ?? "Excellent",
      countryId: site.countryId,
      businessUnitId: site.businessUnitId,
      siteId,
      custodianId: str(formData, "custodianId"),
      acquisitionCost: cost,
      currency: canFinance ? (str(formData, "currency") ?? "NGN") : "NGN",
      purchaseDate: date(formData, "purchaseDate") ?? new Date(),
      warrantyExpiry: date(formData, "warrantyExpiry"),
      seats: software ? (seats ?? 1) : null,
      assignedSeats: software ? 0 : null,
      renewalDate: software ? date(formData, "renewalDate") : null,
      unitCost: software ? cost : null,
      notes: str(formData, "notes"),
    },
  });

  await writeAudit({
    entityType: "Asset",
    entityId: asset.id,
    assetId: asset.id,
    action: "CREATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { tag: asset.tag, name: asset.name, status: asset.status },
  });

  revalidatePath("/assets");
  revalidatePath("/dashboard");
  redirect(`/assets/${asset.id}`);
}

export async function transitionAsset(formData: FormData): Promise<void> {
  const session = await requireCan("asset:write");
  const assetId = str(formData, "assetId");
  const toStatus = str(formData, "toStatus");
  if (!assetId || !toStatus) throw new Error("Missing asset or target state.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");

  const allowed = ALLOWED[asset.status] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new Error(`Illegal transition ${asset.status} → ${toStatus}.`);
  }

  if (toStatus === "Assigned" && !str(formData, "custodianId") && !asset.custodianId) {
    throw new Error("A named custodian is required before assignment.");
  }

  if (toStatus === "In Stock" && asset.status === "Ordered") {
    if (!asset.acquisitionCost || !asset.purchaseOrderId) {
      throw new Error("Ordered assets need a purchase order and acquisition cost before stock intake.");
    }
  }

  if (toStatus === "Retired/Disposed") {
    const disposal = await prisma.disposalRequest.findFirst({
      where: {
        assetId,
        status: "COMPLETED",
        certificateName: { not: null },
      },
    });
    if (!disposal) {
      throw new Error("Dual approval and a sanitization certificate are required before disposal.");
    }
  }

  const before = { status: asset.status, custodianId: asset.custodianId };
  const custodianId = toStatus === "Assigned" ? (str(formData, "custodianId") ?? asset.custodianId) : asset.custodianId;

  const updated = await prisma.asset.update({
    where: { id: assetId },
    data: {
      status: toStatus,
      custodianId: toStatus === "In Stock" ? null : custodianId,
      condition: str(formData, "condition") ?? asset.condition,
    },
  });

  if (toStatus === "Assigned" && custodianId) {
    await prisma.custodyRecord.create({
      data: {
        assetId,
        fromUserId: session.user.id,
        toUserId: custodianId,
        type: asset.custodianId ? "TRANSFER" : "HANDOVER",
        status: "PENDING",
        notes: str(formData, "note") ?? "Handover created from lifecycle action.",
      },
    });
  }

  await writeAudit({
    entityType: "Asset",
    entityId: assetId,
    assetId,
    action: "STATUS_CHANGED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before,
    after: { status: updated.status, custodianId: updated.custodianId },
  });

  revalidatePath("/assets");
  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/dashboard");
  revalidatePath("/custody");
}

export async function updateAsset(formData: FormData): Promise<void> {
  const session = await requireCan("asset:write");
  const assetId = str(formData, "assetId");
  if (!assetId) throw new Error("Missing asset.");

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error("Asset not found.");

  const before = {
    name: asset.name,
    serial: asset.serial,
    condition: asset.condition,
    notes: asset.notes,
    siteId: asset.siteId,
  };

  const siteId = str(formData, "siteId") ?? asset.siteId;
  const site = siteId ? await prisma.site.findUnique({ where: { id: siteId } }) : null;

  await prisma.asset.update({
    where: { id: assetId },
    data: {
      name: str(formData, "name") ?? asset.name,
      manufacturer: str(formData, "manufacturer"),
      model: str(formData, "model"),
      serial: str(formData, "serial"),
      macAddress: str(formData, "macAddress"),
      imei: str(formData, "imei"),
      condition: str(formData, "condition") ?? asset.condition,
      notes: str(formData, "notes"),
      siteId,
      countryId: site?.countryId ?? asset.countryId,
      businessUnitId: site?.businessUnitId ?? asset.businessUnitId,
    },
  });

  await writeAudit({
    entityType: "Asset",
    entityId: assetId,
    assetId,
    action: "UPDATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before,
    after: {
      name: str(formData, "name"),
      serial: str(formData, "serial"),
      condition: str(formData, "condition"),
      notes: str(formData, "notes"),
      siteId,
    },
  });

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets");
}
