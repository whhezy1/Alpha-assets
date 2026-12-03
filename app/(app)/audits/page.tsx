import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { AuditsClient } from "./AuditsClient";

export const dynamic = "force-dynamic";

export default async function AuditsPage() {
  const session = await requireSession();
  if (!session.can("audit:write") && !session.can("auditlog:read")) redirect("/dashboard");
  const siteId = session.role.scope === "site" ? session.user.siteId : null;

  const [counts, variances, scans, sites] = await Promise.all([
    prisma.cycleCount.findMany({
      where: siteId ? { siteId } : {},
      include: {
        site: true,
        auditor: true,
        _count: { select: { scans: true, variances: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.variance.findMany({
      where: { resolved: false, ...(siteId ? { cycleCount: { siteId } } : {}) },
      include: { asset: true, cycleCount: { include: { site: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditScan.findMany({
      where: siteId ? { cycleCount: { siteId } } : {},
      include: { asset: true, scannedBy: true, cycleCount: true },
      orderBy: { scannedAt: "desc" },
      take: 30,
    }),
    prisma.site.findMany({
      where: siteId ? { id: siteId } : {},
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AuditsClient
      counts={counts.map((c) => ({
        id: c.id,
        name: c.name,
        site: c.site.name,
        siteId: c.siteId,
        status: c.status,
        auditor: c.auditor.name,
        expected: c.expected,
        scanned: c.scanned,
        scans: c._count.scans,
        varianceCount: c._count.variances,
        startedAt: c.startedAt ? c.startedAt.toISOString() : null,
        completedAt: c.completedAt ? c.completedAt.toISOString() : null,
      }))}
      variances={variances.map((v) => ({
        id: v.id,
        type: v.type,
        note: v.note,
        assetId: v.assetId,
        assetName: v.asset.name,
        tag: v.asset.tag,
        site: v.cycleCount.site.name,
        countName: v.cycleCount.name,
        createdAt: v.createdAt.toISOString(),
      }))}
      scans={scans.map((s) => ({
        id: s.id,
        tag: s.asset.tag,
        assetName: s.asset.name,
        result: s.result,
        offlineSync: s.offlineSync,
        scannedBy: s.scannedBy.name,
        countName: s.cycleCount.name,
        scannedAt: s.scannedAt.toISOString(),
      }))}
      sites={sites.map((s) => ({ id: s.id, name: s.name }))}
      canWrite={session.can("audit:write")}
    />
  );
}
