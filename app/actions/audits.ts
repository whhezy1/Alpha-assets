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

export type ScanState = { ok: boolean; message: string; tag?: string } | null;

export async function createCycleCount(formData: FormData): Promise<void> {
  const session = await requireCan("audit:write");
  const siteId = str(formData, "siteId");
  const name = str(formData, "name");
  if (!siteId || !name) throw new Error("Site and count name are required.");

  const expected = await prisma.asset.count({ where: { siteId } });
  const count = await prisma.cycleCount.create({
    data: {
      name,
      siteId,
      status: "PLANNED",
      auditorId: session.user.id,
      expected,
    },
  });

  await writeAudit({
    entityType: "CycleCount",
    entityId: count.id,
    action: "CYCLE_COUNT_CREATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { name, siteId, expected },
  });

  revalidatePath("/audits");
}

export async function startCycleCount(formData: FormData): Promise<void> {
  const session = await requireCan("audit:write");
  const cycleCountId = str(formData, "cycleCountId");
  if (!cycleCountId) throw new Error("Missing cycle count.");

  await prisma.cycleCount.update({
    where: { id: cycleCountId },
    data: { status: "IN_PROGRESS", startedAt: new Date() },
  });

  await writeAudit({
    entityType: "CycleCount",
    entityId: cycleCountId,
    action: "CYCLE_COUNT_STARTED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { status: "IN_PROGRESS" },
  });

  revalidatePath("/audits");
}

export async function recordScan(_prev: ScanState, formData: FormData): Promise<ScanState> {
  const session = await requireCan("audit:write");
  const cycleCountId = str(formData, "cycleCountId");
  const rawTag = str(formData, "tag");
  const offlineSync = str(formData, "offlineSync") === "true";
  if (!cycleCountId || !rawTag) return { ok: false, message: "Scan needs a cycle count and tag." };

  const cycle = await prisma.cycleCount.findUnique({ where: { id: cycleCountId } });
  if (!cycle) return { ok: false, message: "Cycle count not found." };
  if (cycle.status === "COMPLETED") return { ok: false, message: "This count is already completed." };

  const tag = rawTag.toUpperCase().trim();
  const asset = await prisma.asset.findUnique({ where: { tag } });
  if (!asset) {
    return { ok: false, message: `Tag ${tag} is not recognised in the CMDB.`, tag };
  }

  const existing = await prisma.auditScan.findFirst({
    where: { cycleCountId, assetId: asset.id },
  });
  if (existing) {
    return { ok: true, message: `${asset.tag} already scanned in this count.`, tag };
  }

  const misplaced = asset.siteId !== cycle.siteId;
  await prisma.auditScan.create({
    data: {
      cycleCountId,
      assetId: asset.id,
      scannedTag: tag,
      result: misplaced ? "MISPLACED" : "PRESENT",
      scannedById: session.user.id,
      offlineSync,
    },
  });

  if (misplaced) {
    await prisma.variance.create({
      data: {
        cycleCountId,
        assetId: asset.id,
        type: "MISPLACED",
        note: `Scanned at ${cycle.name} but recorded to a different site.`,
      },
    });
  }

  await prisma.cycleCount.update({
    where: { id: cycleCountId },
    data: { scanned: { increment: 1 } },
  });

  await writeAudit({
    entityType: "AuditScan",
    entityId: asset.id,
    assetId: asset.id,
    action: misplaced ? "SCAN_MISPLACED" : "SCAN_VERIFIED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { cycleCountId, tag, result: misplaced ? "MISPLACED" : "PRESENT", offlineSync },
  });

  revalidatePath("/audits");
  return {
    ok: true,
    message: `${asset.tag} — ${asset.name}${misplaced ? " · flagged misplaced" : " verified"}.`,
    tag,
  };
}

export async function completeCycleCount(formData: FormData): Promise<void> {
  const session = await requireCan("audit:write");
  const cycleCountId = str(formData, "cycleCountId");
  if (!cycleCountId) throw new Error("Missing cycle count.");

  const cycle = await prisma.cycleCount.findUnique({
    where: { id: cycleCountId },
    include: { scans: true },
  });
  if (!cycle) throw new Error("Cycle count not found.");
  if (cycle.status === "COMPLETED") return;

  const scannedIds = new Set(cycle.scans.map((s) => s.assetId));
  const siteAssets = await prisma.asset.findMany({
    where: { siteId: cycle.siteId },
    select: { id: true },
  });
  const missing = siteAssets.filter((a) => !scannedIds.has(a.id));

  if (missing.length) {
    await prisma.variance.createMany({
      data: missing.map((a) => ({
        cycleCountId,
        assetId: a.id,
        type: "MISSING",
        note: "Not scanned during physical cycle count.",
      })),
    });
  }

  await prisma.cycleCount.update({
    where: { id: cycleCountId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      scanned: cycle.scans.length,
    },
  });

  await writeAudit({
    entityType: "CycleCount",
    entityId: cycleCountId,
    action: "CYCLE_COUNT_COMPLETED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { status: "COMPLETED", scanned: cycle.scans.length, missing: missing.length },
  });

  revalidatePath("/audits");
  revalidatePath("/dashboard");
}

export async function resolveVariance(formData: FormData): Promise<void> {
  const session = await requireCan("audit:write");
  const varianceId = str(formData, "varianceId");
  if (!varianceId) throw new Error("Missing variance.");

  await prisma.variance.update({ where: { id: varianceId }, data: { resolved: true } });

  await writeAudit({
    entityType: "Variance",
    entityId: varianceId,
    action: "VARIANCE_RESOLVED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { resolved: true },
  });

  revalidatePath("/audits");
  revalidatePath("/dashboard");
}
