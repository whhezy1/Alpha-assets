import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { assetScope } from "@/lib/scope";
import { DisposalClient } from "./DisposalClient";

export const dynamic = "force-dynamic";

export default async function DisposalPage() {
  const session = await requireSession();
  const canRequest = session.can("disposal:request");
  const canApproveIt = session.can("disposal:approve:it");
  const canApproveFinance = session.can("disposal:approve:finance");
  if (!canRequest && !canApproveIt && !canApproveFinance && !session.can("auditlog:read")) {
    redirect("/dashboard");
  }
  const scope = assetScope(session);

  const [requests, assets] = await Promise.all([
    prisma.disposalRequest.findMany({
      where: { asset: scope },
      include: {
        asset: { include: { category: true, site: true, country: true } },
        requestedBy: true,
        itApprovedBy: true,
        financeApprovedBy: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.asset.findMany({
      where: { status: { not: "Retired/Disposed" }, ...scope },
      include: { category: true, site: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const openByAsset = new Set(
    requests.filter((r) => ["PENDING", "IT_APPROVED", "APPROVED"].includes(r.status)).map((r) => r.assetId),
  );

  return (
    <DisposalClient
      requests={requests.map((r) => ({
        id: r.id,
        assetId: r.assetId,
        assetName: r.asset.name,
        tag: r.asset.tag,
        category: r.asset.category.name,
        site: r.asset.site?.name ?? "—",
        country: r.asset.country?.code ?? "NG",
        reason: r.reason,
        status: r.status,
        requestedBy: r.requestedBy.name,
        itApprovedBy: r.itApprovedBy?.name ?? null,
        financeApprovedBy: r.financeApprovedBy?.name ?? null,
        certificateName: r.certificateName,
        certificateRef: r.certificateRef,
        createdAt: r.createdAt.toISOString(),
        completedAt: r.completedAt ? r.completedAt.toISOString() : null,
        acquisitionCost: r.asset.acquisitionCost,
        currency: r.asset.currency,
      }))}
      assets={assets
        .filter((a) => !openByAsset.has(a.id))
        .map((a) => ({
          id: a.id,
          tag: a.tag,
          name: a.name,
          status: a.status,
          site: a.site?.name ?? "",
          category: a.category.name,
        }))}
      canRequest={canRequest}
      canApproveIt={canApproveIt}
      canApproveFinance={canApproveFinance}
      canFinance={session.can("finance:view")}
    />
  );
}
