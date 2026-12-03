import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { CustodyClient } from "./CustodyClient";

export const dynamic = "force-dynamic";

export default async function CustodyPage() {
  const session = await requireSession();
  const selfId = session.role.scope === "self" ? session.user.id : null;
  const siteId = session.role.scope === "site" ? session.user.siteId : null;

  const pendingWhere = selfId
    ? { status: "PENDING", toUserId: selfId }
    : siteId
      ? { status: "PENDING", asset: { siteId } }
      : { status: "PENDING" };
  const activeWhere = selfId
    ? { status: "Assigned", custodianId: selfId }
    : siteId
      ? { status: "Assigned", siteId }
      : { status: "Assigned" };
  const returnsWhere = selfId
    ? { status: "SIGNED", toUserId: selfId }
    : siteId
      ? { status: "SIGNED", asset: { siteId } }
      : { status: "SIGNED" };

  const [pending, active, returns, people] = await Promise.all([
    prisma.custodyRecord.findMany({
      where: pendingWhere,
      include: {
        asset: { include: { category: true, site: true } },
        fromUser: true,
        toUser: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.asset.findMany({
      where: activeWhere,
      include: { category: true, site: true, country: true, custodian: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.custodyRecord.findMany({
      where: returnsWhere,
      include: { asset: true, fromUser: true, toUser: true, signedBy: true },
      orderBy: { signedAt: "desc" },
      take: 40,
    }),
    prisma.user.findMany({
      where: { role: { in: ["staff", "custodian", "engineer", "site_lead", "manager"] } },
      include: { site: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <CustodyClient
      pending={pending.map((c) => ({
        id: c.id,
        assetId: c.asset.id,
        tag: c.asset.tag,
        assetName: c.asset.name,
        category: c.asset.category.name,
        site: c.asset.site?.name ?? "—",
        from: c.fromUser?.name ?? "IT Store",
        to: c.toUser.name,
        toId: c.toUser.id,
        type: c.type,
        notes: c.notes,
        createdAt: c.createdAt.toISOString(),
      }))}
      active={active.map((a) => ({
        id: a.id,
        tag: a.tag,
        name: a.name,
        category: a.category.name,
        site: a.site?.name ?? "—",
        country: a.country?.code ?? "NG",
        custodian: a.custodian?.name ?? "—",
        custodianId: a.custodianId,
        condition: a.condition,
        updatedAt: a.updatedAt.toISOString(),
      }))}
      returns={returns.map((c) => ({
        id: c.id,
        tag: c.asset.tag,
        assetName: c.asset.name,
        type: c.type,
        from: c.fromUser?.name ?? "—",
        to: c.toUser.name,
        signedBy: c.signedBy?.name ?? null,
        notes: c.notes,
        at: (c.signedAt ?? c.createdAt).toISOString(),
      }))}
      people={people.map((u) => ({
        id: u.id,
        name: u.name,
        title: u.title ?? "",
        site: u.site?.name ?? "",
      }))}
      canWrite={session.can("custody:write")}
      canSign={session.can("custody:sign")}
      currentUserId={session.user.id}
    />
  );
}
