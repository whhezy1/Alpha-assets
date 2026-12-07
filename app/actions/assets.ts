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

export type ImportRow = {
  name: string;
  category: string;
  site: string;
  manufacturer?: string;
  model?: string;
  serial?: string;
  macAddress?: string;
  imei?: string;
  status?: string;
  condition?: string;
  custodian?: string;
  purchaseDate?: string;
  warrantyExpiry?: string;
  cost?: string;
  currency?: string;
  seats?: string;
  renewalDate?: string;
  notes?: string;
};

export type ImportResult = {
  ok: boolean;
  imported: number;
  skipped: number;
  errors: string[];
};

const STATUS_VALUES = [
  "Ordered",
  "In Stock",
  "Assigned",
  "Under Repair",
  "Missing/Lost",
  "Retired/Disposed",
];

const CONDITION_VALUES = ["Excellent", "Good", "Fair", "Poor"];

function pick(value: string | undefined, allowed: string[], fallback: string): string {
  if (!value) return fallback;
  const match = allowed.find((candidate) => candidate.toLowerCase() === value.trim().toLowerCase());
  return match ?? fallback;
}

function parseDateValue(value: string | undefined): Date | null {
  if (!value) return null;
  const cleaned = value.trim();
  if (!cleaned) return null;
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseNumberValue(value: string | undefined): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Bulk-create assets from a parsed CSV. Every row is validated against the
 * seeded categories, sites and custodians, so bad rows are reported instead of
 * silently creating orphan records.
 */
export async function importAssets(rows: ImportRow[]): Promise<ImportResult> {
  const session = await requireCan("asset:write");
  const errors: string[] = [];

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, imported: 0, skipped: 0, errors: ["No rows to import."] };
  }
  if (rows.length > 2000) {
    return {
      ok: false,
      imported: 0,
      skipped: rows.length,
      errors: ["Import at most 2,000 rows at a time."],
    };
  }

  const [categories, sites, users] = await Promise.all([
    prisma.assetCategory.findMany(),
    prisma.site.findMany({ include: { country: true } }),
    prisma.user.findMany({ select: { id: true, name: true, email: true } }),
  ]);

  const categoryByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c]));
  const siteByName = new Map<string, (typeof sites)[number]>();
  sites.forEach((site) => {
    siteByName.set(site.name.trim().toLowerCase(), site);
    siteByName.set(`${site.name.trim().toLowerCase()} · ${site.country.code.toLowerCase()}`, site);
  });
  const userByKey = new Map<string, (typeof users)[number]>();
  users.forEach((user) => {
    userByKey.set(user.email.trim().toLowerCase(), user);
    userByKey.set(user.name.trim().toLowerCase(), user);
  });

  const year = new Date().getFullYear();
  const prefix = `AMG-IT-${year}-`;
  const last = await prisma.asset.findFirst({
    where: { tag: { startsWith: prefix } },
    orderBy: { tag: "desc" },
    select: { tag: true },
  });
  let counter = last ? Number(last.tag.slice(prefix.length)) + 1 : 1;
  if (!Number.isFinite(counter) || counter < 1) counter = 1;

  const canFinance = session.can("finance:view");
  let imported = 0;

  for (const [index, row] of rows.entries()) {
    const line = index + 2; // header is row 1 in the file
    try {
      const name = (row.name ?? "").trim();
      const categoryName = (row.category ?? "").trim();
      const siteName = (row.site ?? "").trim();

      if (!name) throw new Error("Name is required.");
      const category = categoryByName.get(categoryName.toLowerCase());
      if (!category) throw new Error(`Unknown category “${categoryName}”.`);
      const site = siteByName.get(siteName.toLowerCase());
      if (!site) throw new Error(`Unknown site “${siteName}”.`);

      let custodianId: string | null = null;
      const custodianKey = (row.custodian ?? "").trim().toLowerCase();
      if (custodianKey) {
        const user = userByKey.get(custodianKey);
        if (!user) throw new Error(`Unknown custodian “${row.custodian}”.`);
        custodianId = user.id;
      }

      const software = category.kind === "SOFTWARE";
      const status = pick(row.status, STATUS_VALUES, "In Stock");
      if (status === "Assigned" && !custodianId) {
        throw new Error("Custodian email is required when Status is Assigned.");
      }
      const condition = pick(row.condition, CONDITION_VALUES, "Excellent");
      const cost = canFinance ? parseNumberValue(row.cost) : null;
      const seats = parseNumberValue(row.seats);
      const tag = `${prefix}${String(counter).padStart(4, "0")}`;
      counter += 1;

      const asset = await prisma.asset.create({
        data: {
          tag,
          name,
          assetType: software ? "SOFTWARE" : "HARDWARE",
          categoryId: category.id,
          manufacturer: row.manufacturer?.trim() || null,
          model: row.model?.trim() || null,
          serial: row.serial?.trim() || null,
          macAddress: row.macAddress?.trim() || null,
          imei: row.imei?.trim() || null,
          status,
          condition,
          countryId: site.countryId,
          businessUnitId: site.businessUnitId,
          siteId: site.id,
          custodianId: status === "Assigned" ? custodianId : null,
          acquisitionCost: cost,
          currency: canFinance
            ? row.currency?.trim().toUpperCase() || "NGN"
            : "NGN",
          purchaseDate: parseDateValue(row.purchaseDate) ?? new Date(),
          warrantyExpiry: parseDateValue(row.warrantyExpiry),
          seats: software ? Math.trunc(seats ?? 1) : null,
          assignedSeats: software ? 0 : null,
          renewalDate: software ? parseDateValue(row.renewalDate) : null,
          unitCost: software ? cost : null,
          notes: row.notes?.trim() || null,
        },
      });

      await writeAudit({
        entityType: "Asset",
        entityId: asset.id,
        assetId: asset.id,
        action: "IMPORTED",
        actorId: session.user.id,
        actorName: session.user.name,
        ip: await clientIp(),
        after: { tag: asset.tag, name: asset.name, status: asset.status, source: "CSV import" },
      });

      imported += 1;
    } catch (error) {
      errors.push(`Row ${line}: ${error instanceof Error ? error.message : "could not import."}`);
    }
  }

  revalidatePath("/assets");
  revalidatePath("/dashboard");
  revalidatePath("/intake");

  return {
    ok: imported > 0,
    imported,
    skipped: errors.length,
    errors,
  };
}
