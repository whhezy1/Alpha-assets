import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { assetScope } from "@/lib/scope";
import { daysUntil } from "@/lib/format";
import AssetsClient, { type AssetRow, type Option } from "./AssetsClient";

export const dynamic = "force-dynamic";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const openNew = params.new === "1";

  const [assets, categories, sites, custodians, externalCustodians] = await Promise.all([
    prisma.asset.findMany({
      where: assetScope(session),
      select: {
        id: true,
        tag: true,
        name: true,
        model: true,
        assetType: true,
        status: true,
        condition: true,
        siteId: true,
        custodianId: true,
        serial: true,
        warrantyExpiry: true,
        renewalDate: true,
        acquisitionCost: true,
        currency: true,
        seats: true,
        assignedSeats: true,
        category: { select: { name: true, kind: true } },
        site: { select: { name: true } },
        country: { select: { code: true } },
        businessUnit: { select: { name: true } },
        custodian: { select: { name: true } },
        externalCustodian: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assetCategory.findMany({ select: { id: true, name: true, kind: true }, orderBy: { name: "asc" } }),
    prisma.site.findMany({
      select: { id: true, name: true, country: { select: { code: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: { in: ["super_admin", "head_of_it", "manager"] } },
      select: { id: true, name: true, site: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.externalUser.findMany({
      where: { active: true },
      select: { id: true, firstName: true, lastName: true, department: true },
      orderBy: { lastName: "asc" },
    }),
  ]);

  const rows: AssetRow[] = assets.map((a) => ({
    id: a.id,
    tag: a.tag,
    name: a.name,
    model: a.model,
    assetType: a.assetType,
    category: a.category.name,
    categoryKind: a.category.kind,
    status: a.status,
    condition: a.condition,
    site: a.site?.name ?? "—",
    siteId: a.siteId,
    country: a.country?.code ?? "NG",
    businessUnit: a.businessUnit?.name ?? "—",
    custodian:
      a.custodian?.name ??
      (a.externalCustodian ? `${a.externalCustodian.firstName} ${a.externalCustodian.lastName}` : null),
    custodianId: a.custodianId,
    serial: a.serial,
    warrantyExpiry: a.warrantyExpiry ? a.warrantyExpiry.toISOString() : null,
    warrantyDays: daysUntil(a.warrantyExpiry),
    renewalDate: a.renewalDate ? a.renewalDate.toISOString() : null,
    acquisitionCost: a.acquisitionCost,
    currency: a.currency,
    seats: a.seats,
    assignedSeats: a.assignedSeats,
  }));

  const categoryOptions: Option[] = categories.map((c) => ({ id: c.id, label: c.name, kind: c.kind }));
  const siteOptions: Option[] = sites.map((s) => ({ id: s.id, label: `${s.name} · ${s.country.code}` }));
  const custodianOptions: Option[] = custodians.map((u) => ({
    id: u.id,
    label: `${u.name}${u.site ? ` · ${u.site.name}` : ""}`,
  }));
  const externalCustodianOptions: Option[] = externalCustodians.map((u) => ({
    id: `ext:${u.id}`,
    label: `${u.firstName} ${u.lastName} · ${u.department}`,
  }));

  return (
    <AssetsClient
      rows={rows}
      categories={categoryOptions}
      sites={siteOptions}
      custodians={custodianOptions}
      externalCustodians={externalCustodianOptions}
      canWrite={session.can("asset:write")}
      canFinance={session.can("finance:view")}
      openNew={openNew}
    />
  );
}
