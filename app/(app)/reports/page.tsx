import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { assetScope } from "@/lib/scope";
import { toNgn, ngn } from "@/lib/currency";
import { ReportsClient } from "./ReportsClient";

export const dynamic = "force-dynamic";

const DAY = 86400000;

function ageMonths(purchaseDate: Date | null): number {
  if (!purchaseDate) return 0;
  return Math.max(0, (Date.now() - purchaseDate.getTime()) / (30 * DAY));
}

function bookValue(
  cost: number | null,
  months: number,
  purchaseDate: Date | null,
): number {
  if (!cost) return 0;
  if (months <= 0 || !purchaseDate) return cost;
  const ratio = Math.min(1, ageMonths(purchaseDate) / months);
  return Math.max(0, cost * (1 - ratio));
}

function annualDepreciation(cost: number | null, months: number): number {
  if (!cost || months <= 0) return 0;
  return (cost / months) * 12;
}

export default async function ReportsPage() {
  const session = await requireSession();
  if (!session.can("report:read")) redirect("/dashboard");
  const canFinance = session.can("finance:view");
  const siteId = session.role.scope === "site" ? session.user.siteId : null;

  const [assets, custody, cycleCounts, variances, disposals, connectors] = await Promise.all([
    prisma.asset.findMany({
      where: assetScope(session),
      include: { category: true, site: true, businessUnit: true, country: true },
      orderBy: { name: "asc" },
    }),
    prisma.custodyRecord.findMany({
      where: siteId ? { asset: { siteId } } : {},
      select: { status: true },
    }),
    prisma.cycleCount.findMany({
      where: siteId ? { siteId } : {},
      orderBy: { createdAt: "desc" },
    }),
    prisma.variance.findMany({
      where: { resolved: false, ...(siteId ? { cycleCount: { siteId } } : {}) },
      select: { type: true },
    }),
    prisma.disposalRequest.findMany({
      where: siteId ? { asset: { siteId } } : {},
      select: { status: true },
    }),
    prisma.integrationConnector.findMany({ orderBy: { name: "asc" } }),
  ]);

  const hardware = assets.filter((a) => a.assetType === "HARDWARE");
  const software = assets.filter((a) => a.assetType === "SOFTWARE");

  type Row = {
    key: string;
    label: string;
    sub: string;
    count: number;
    tco: number;
    book: number;
    annual: number;
  };

  const categoryMap = new Map<string, Row & { months: number; kind: string }>();
  const siteMap = new Map<string, Row>();
  const buMap = new Map<string, Row>();
  const countryMap = new Map<string, Row>();

  let totalTco = 0;
  let totalBook = 0;
  let totalAnnual = 0;

  for (const asset of assets) {
    const cost = toNgn(asset.acquisitionCost, asset.currency);
    const months = asset.category.depreciationMonths;
    const book = toNgn(bookValue(asset.acquisitionCost, months, asset.purchaseDate), asset.currency);
    const annual = toNgn(annualDepreciation(asset.acquisitionCost, months), asset.currency);
    totalTco += cost;
    totalBook += book;
    totalAnnual += annual;

    const cat = categoryMap.get(asset.categoryId) ?? {
      key: asset.categoryId,
      label: asset.category.name,
      sub: asset.category.kind.replaceAll("_", " "),
      count: 0,
      tco: 0,
      book: 0,
      annual: 0,
      months,
      kind: asset.category.kind,
    };
    cat.count += 1;
    cat.tco += cost;
    cat.book += book;
    cat.annual += annual;
    categoryMap.set(asset.categoryId, cat);

    const siteKey = asset.siteId ?? "unassigned";
    const site = siteMap.get(siteKey) ?? {
      key: siteKey,
      label: asset.site?.name ?? "Unassigned",
      sub: asset.country?.code ?? "—",
      count: 0,
      tco: 0,
      book: 0,
      annual: 0,
    };
    site.count += 1;
    site.tco += cost;
    site.book += book;
    site.annual += annual;
    siteMap.set(siteKey, site);

    const buKey = asset.businessUnitId ?? "unassigned";
    const bu = buMap.get(buKey) ?? {
      key: buKey,
      label: asset.businessUnit?.name ?? "Unassigned",
      sub: "Business unit",
      count: 0,
      tco: 0,
      book: 0,
      annual: 0,
    };
    bu.count += 1;
    bu.tco += cost;
    bu.book += book;
    bu.annual += annual;
    buMap.set(buKey, bu);

    const country = countryMap.get(asset.country?.code ?? "—") ?? {
      key: asset.country?.code ?? "—",
      label: asset.country?.name ?? "Unassigned",
      sub: asset.country?.code ?? "—",
      count: 0,
      tco: 0,
      book: 0,
      annual: 0,
    };
    country.count += 1;
    country.tco += cost;
    country.book += book;
    country.annual += annual;
    countryMap.set(country.key, country);
  }

  const byCategory = [...categoryMap.values()].sort((a, b) => b.tco - a.tco);
  const bySite = [...siteMap.values()].sort((a, b) => b.tco - a.tco);
  const byBu = [...buMap.values()].sort((a, b) => b.tco - a.tco);
  const byCountry = [...countryMap.values()].sort((a, b) => b.tco - a.tco);

  // Aging buckets for hardware
  const now = Date.now();
  const aging = [
    { label: "0 – 12 months", count: 0, cost: 0 },
    { label: "1 – 2 years", count: 0, cost: 0 },
    { label: "2 – 3 years", count: 0, cost: 0 },
    { label: "3+ years", count: 0, cost: 0 },
  ];
  for (const asset of hardware) {
    const cost = toNgn(asset.acquisitionCost, asset.currency);
    const age = asset.purchaseDate ? (now - asset.purchaseDate.getTime()) / (30 * DAY) : 0;
    const index = age <= 12 ? 0 : age <= 24 ? 1 : age <= 36 ? 2 : 3;
    aging[index].count += 1;
    aging[index].cost += cost;
  }

  const warrantyLive = hardware.filter(
    (a) => a.warrantyExpiry && a.warrantyExpiry.getTime() > now,
  ).length;
  const warrantyExpiring = hardware.filter((a) => {
    if (!a.warrantyExpiry) return false;
    const d = a.warrantyExpiry.getTime() - now;
    return d > 0 && d <= 90 * DAY;
  }).length;

  const renewal90 = software.filter((a) => {
    if (!a.renewalDate) return false;
    const d = a.renewalDate.getTime() - now;
    return d >= 0 && d <= 90 * DAY;
  });
  const renewalExposure = renewal90.reduce(
    (sum, a) => sum + toNgn(a.acquisitionCost, a.currency),
    0,
  );

  const signedCustody = custody.filter((c) => c.status === "SIGNED").length;
  const custodyRate = custody.length ? Math.round((signedCustody / custody.length) * 100) : 100;
  const completedCounts = cycleCounts.filter((c) => c.status === "COMPLETED").length;
  const countRate = cycleCounts.length
    ? Math.round((completedCounts / cycleCounts.length) * 100)
    : 0;
  const missingAssets = hardware.filter((a) => a.status === "Missing/Lost").length;
  const varianceCount = variances.length;
  const completedDisposals = disposals.filter((d) => d.status === "COMPLETED").length;
  const disposalCompleteRate = disposals.length
    ? Math.round((completedDisposals / disposals.length) * 100)
    : 100;
  const assignedRate = hardware.length
    ? Math.round(
        (hardware.filter((a) => a.status === "Assigned").length / hardware.length) * 100,
      )
    : 0;
  const warrantyRate = hardware.length
    ? Math.round((warrantyLive / hardware.length) * 100)
    : 0;

  const complianceScore = Math.round(
    custodyRate * 0.25 +
      countRate * 0.2 +
      disposalCompleteRate * 0.2 +
      warrantyRate * 0.15 +
      Math.max(0, 100 - varianceCount * 4) * 0.2,
  );

  const connected = connectors.filter((c) => c.status === "CONNECTED").length;

  return (
    <ReportsClient
      canFinance={canFinance}
      totals={{
        assets: assets.length,
        hardware: hardware.length,
        software: software.length,
        tco: totalTco,
        book: totalBook,
        annual: totalAnnual,
        tcoLabel: ngn(totalTco),
        bookLabel: ngn(totalBook),
        annualLabel: ngn(totalAnnual),
        depreciationPct: totalTco ? Math.round(((totalTco - totalBook) / totalTco) * 100) : 0,
      }}
      byCategory={byCategory.map((r) => ({ ...r, months: categoryMap.get(r.key)?.months ?? 0 }))}
      bySite={bySite}
      byBu={byBu}
      byCountry={byCountry}
      aging={aging.map((a) => ({ ...a, label: a.label }))}
      compliance={{
        score: complianceScore,
        custodyRate,
        custodySigned: signedCustody,
        custodyTotal: custody.length,
        countRate,
        countsCompleted: completedCounts,
        countsTotal: cycleCounts.length,
        missingAssets,
        varianceCount,
        completedDisposals,
        disposalTotal: disposals.length,
        assignedRate,
        warrantyLive,
        warrantyExpiring,
        warrantyTotal: hardware.length,
        renewalCount: renewal90.length,
        renewalExposure: ngn(renewalExposure),
      }}
      connectors={{
        total: connectors.length,
        connected,
        list: connectors.map((c) => ({
          name: c.name,
          type: c.type,
          status: c.status,
          lastSyncAt: c.lastSyncAt ? c.lastSyncAt.toISOString() : null,
        })),
      }}
    />
  );
}
