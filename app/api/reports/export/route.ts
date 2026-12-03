import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { toNgn } from "@/lib/currency";

export const dynamic = "force-dynamic";

const DAY = 86400000;

function esc(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csv(rows: Array<Array<unknown>>): string {
  return rows.map((row) => row.map(esc).join(",")).join("\r\n");
}

function bookValue(cost: number | null, months: number, purchaseDate: Date | null): number {
  if (!cost) return 0;
  if (months <= 0 || !purchaseDate) return cost;
  const age = Math.max(0, (Date.now() - purchaseDate.getTime()) / (30 * DAY));
  return Math.max(0, cost * (1 - Math.min(1, age / months)));
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (!session.can("report:read")) {
    return NextResponse.json({ error: "Not authorized to export reports" }, { status: 403 });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "assets";
  const canFinance = session.can("finance:view");

  const assets = await prisma.asset.findMany({
    include: { category: true, site: true, businessUnit: true, country: true, custodian: true },
    orderBy: { tag: "asc" },
  });

  let rows: Array<Array<unknown>>;
  let filename: string;

  if (type === "tco") {
    filename = "alphamead-tco-summary.csv";
    const categories = new Map<string, { label: string; kind: string; count: number; tco: number }>();
    for (const asset of assets) {
      const entry = categories.get(asset.categoryId) ?? {
        label: asset.category.name,
        kind: asset.category.kind,
        count: 0,
        tco: 0,
      };
      entry.count += 1;
      entry.tco += toNgn(asset.acquisitionCost, asset.currency);
      categories.set(asset.categoryId, entry);
    }
    rows = [
      ["Category", "Kind", "Assets", ...(canFinance ? ["TCO (NGN)"] : [])],
      ...[...categories.values()]
        .sort((a, b) => b.tco - a.tco)
        .map((c) => [c.label, c.kind, c.count, ...(canFinance ? [Math.round(c.tco)] : [])]),
    ];
  } else if (type === "depreciation") {
    filename = "alphamead-depreciation.csv";
    const categories = new Map<
      string,
      { label: string; kind: string; months: number; count: number; tco: number; book: number }
    >();
    for (const asset of assets) {
      const entry = categories.get(asset.categoryId) ?? {
        label: asset.category.name,
        kind: asset.category.kind,
        months: asset.category.depreciationMonths,
        count: 0,
        tco: 0,
        book: 0,
      };
      entry.count += 1;
      entry.tco += toNgn(asset.acquisitionCost, asset.currency);
      entry.book += toNgn(
        bookValue(asset.acquisitionCost, asset.category.depreciationMonths, asset.purchaseDate),
        asset.currency,
      );
      categories.set(asset.categoryId, entry);
    }
    rows = [
      ["Category", "Kind", "Life (months)", "Assets", ...(canFinance ? ["TCO (NGN)", "Book value (NGN)"] : [])],
      ...[...categories.values()]
        .sort((a, b) => b.tco - a.tco)
        .map((c) => [
          c.label,
          c.kind,
          c.months,
          c.count,
          ...(canFinance ? [Math.round(c.tco), Math.round(c.book)] : []),
        ]),
    ];
  } else {
    filename = "alphamead-asset-register.csv";
    rows = [
      [
        "Asset tag",
        "Name",
        "Type",
        "Category",
        "Manufacturer",
        "Model",
        "Serial",
        "Status",
        "Condition",
        "Country",
        "Business unit",
        "Site",
        "Custodian",
        "Purchase date",
        "Warranty expiry",
        ...(canFinance ? ["Acquisition cost", "Currency", "Cost (NGN)"] : []),
      ],
      ...assets.map((a) => [
        a.tag,
        a.name,
        a.assetType,
        a.category.name,
        a.manufacturer ?? "",
        a.model ?? "",
        a.serial ?? "",
        a.status,
        a.condition,
        a.country?.code ?? "",
        a.businessUnit?.name ?? "",
        a.site?.name ?? "",
        a.custodian?.name ?? "",
        a.purchaseDate ? a.purchaseDate.toISOString().slice(0, 10) : "",
        a.warrantyExpiry ? a.warrantyExpiry.toISOString().slice(0, 10) : "",
        ...(canFinance
          ? [a.acquisitionCost ?? "", a.currency ?? "", Math.round(toNgn(a.acquisitionCost, a.currency))]
          : []),
      ]),
    ];
  }

  return new NextResponse(csv(rows), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
