import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { assetIssuesMap, checkAsset } from "./asset-quality";
import type { ManagedAsset } from "@/components/AssetManager";

export type AdminAssetsParams = {
  q?: string | null;
  status?: string | null;
  attention?: boolean;
  page?: number;
  pageSize?: number;
};

export type AdminAssetsResult = {
  assets: ManagedAsset[];
  total: number;
  attentionCount: number;
  page: number;
  totalPages: number;
  pageSize: number;
};

const MAX_PAGE_SIZE = 100;

/**
 * Paginated backend asset-checker query. Search/status filter in the database;
 * data-quality ("needs attention") filtering resolves prone IDs from one lean
 * scalar scan (duplicate serials need a global view, malformed MAC/IMEI and
 * inverted dates cannot be expressed as a simple where clause), then the page
 * itself is fetched with skip/take — the browser never receives the estate.
 */
export async function fetchAdminAssetsPage(params: AdminAssetsParams): Promise<AdminAssetsResult> {
  const q = params.q?.trim() ?? "";
  const status = params.status && params.status !== "all" ? params.status : null;
  const attention = Boolean(params.attention);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, params.pageSize ?? 40));
  const requestedPage = Math.max(1, params.page ?? 1);

  const where: Prisma.AssetWhereInput = {};
  if (status) where.status = status === "Available" ? "In Stock" : status;
  if (q) {
    where.OR = [
      { tag: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
      { serial: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
      { site: { name: { contains: q, mode: "insensitive" } } },
      { custodian: { name: { contains: q, mode: "insensitive" } } },
      { externalCustodian: { firstName: { contains: q, mode: "insensitive" } } },
      { externalCustodian: { lastName: { contains: q, mode: "insensitive" } } },
    ];
  }

  const scan = await prisma.asset.findMany({
    select: {
      id: true,
      tag: true,
      serial: true,
      macAddress: true,
      imei: true,
      purchaseDate: true,
      warrantyExpiry: true,
      assetType: true,
      status: true,
      custodianId: true,
      externalCustodianId: true,
      seats: true,
      renewalDate: true,
    },
  });
  const issueMap = assetIssuesMap(scan);
  const proneIds = scan.filter((a) => (issueMap.get(a.id)?.length ?? 0) > 0).map((a) => a.id);
  const attentionCount = proneIds.length;

  const finalWhere: Prisma.AssetWhereInput = attention
    ? { ...where, id: { in: proneIds.length ? proneIds : ["__none__"] } }
    : where;

  const [total, rows] = await Promise.all([
    prisma.asset.count({ where: finalWhere }),
    prisma.asset.findMany({
      where: finalWhere,
      select: {
        id: true, tag: true, name: true, assetType: true, status: true, condition: true,
        categoryId: true, serial: true, macAddress: true, imei: true,
        manufacturer: true, model: true, custodianId: true, externalCustodianId: true,
        purchaseDate: true, warrantyExpiry: true, acquisitionCost: true, currency: true,
        seats: true, renewalDate: true, notes: true, siteId: true,
        category: { select: { name: true, kind: true } },
        site: { select: { name: true, country: { select: { code: true } } } },
        custodian: { select: { name: true } },
        externalCustodian: { select: { firstName: true, lastName: true } },
      },
      orderBy: { tag: "asc" },
      skip: (requestedPage - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const assets: ManagedAsset[] = rows.map((asset) => ({
    id: asset.id,
    tag: asset.tag,
    name: asset.name,
    assetType: asset.assetType,
    status: asset.status,
    condition: asset.condition,
    categoryId: asset.categoryId,
    categoryName: asset.category.name,
    siteId: asset.siteId,
    siteLabel: asset.site ? `${asset.site.name} · ${asset.site.country.code}` : "—",
    serial: asset.serial,
    macAddress: asset.macAddress,
    imei: asset.imei,
    manufacturer: asset.manufacturer,
    model: asset.model,
    custodianId: asset.custodianId,
    externalCustodianId: asset.externalCustodianId,
    custodianName:
      asset.custodian?.name ??
      (asset.externalCustodian
        ? `${asset.externalCustodian.firstName} ${asset.externalCustodian.lastName}`
        : null),
    purchaseDate: asset.purchaseDate?.toISOString() ?? null,
    warrantyExpiry: asset.warrantyExpiry?.toISOString() ?? null,
    acquisitionCost: asset.acquisitionCost,
    currency: asset.currency,
    seats: asset.seats,
    renewalDate: asset.renewalDate?.toISOString() ?? null,
    notes: asset.notes,
    issues: issueMap.get(asset.id) ?? checkAsset(asset, scan),
  }));

  return { assets, total, attentionCount, page, totalPages, pageSize };
}
