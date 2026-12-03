import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { LicensesClient } from "./LicensesClient";

export const dynamic = "force-dynamic";

export default async function LicensesPage() {
  const session = await requireSession();
  if (!session.can("license:read")) redirect("/dashboard");

  const [licenses, assignments, users] = await Promise.all([
    prisma.asset.findMany({
      where: { assetType: "SOFTWARE" },
      include: { category: true, site: true, country: true },
      orderBy: { renewalDate: "asc" },
    }),
    prisma.licenseAssignment.findMany({
      include: { user: { include: { site: true } }, asset: true },
      orderBy: { assignedAt: "desc" },
    }),
    prisma.user.findMany({
      where: { role: { in: ["staff", "custodian", "engineer", "site_lead", "manager", "finance"] } },
      include: { site: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <LicensesClient
      licenses={licenses.map((l) => ({
        id: l.id,
        tag: l.tag,
        name: l.name,
        category: l.category.name,
        vendor: l.manufacturer ?? "—",
        seats: l.seats ?? 0,
        assignedSeats: l.assignedSeats ?? 0,
        renewalDate: l.renewalDate ? l.renewalDate.toISOString() : null,
        unitCost: l.unitCost,
        acquisitionCost: l.acquisitionCost,
        currency: l.currency ?? "USD",
        site: l.site?.name ?? "—",
        country: l.country?.code ?? "NG",
      }))}
      assignments={assignments.map((a) => ({
        id: a.id,
        assetId: a.assetId,
        licenseName: a.asset.name,
        licenseTag: a.asset.tag,
        userId: a.userId,
        userName: a.user.name,
        site: a.user.site?.name ?? "—",
        assignedAt: a.assignedAt.toISOString(),
        lastActiveAt: a.lastActiveAt ? a.lastActiveAt.toISOString() : null,
        status: a.status,
      }))}
      users={users.map((u) => ({ id: u.id, name: u.name, site: u.site?.name ?? "" }))}
      canWrite={session.can("license:write")}
      canFinance={session.can("finance:view")}
    />
  );
}
