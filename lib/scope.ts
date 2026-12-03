import type { Prisma } from "@prisma/client";
import type { Session } from "./session";

/**
 * Row-level visibility derived from the signed-in role's scope.
 *
 * - global  → the whole estate (IT leadership, field engineers, finance, audit)
 * - site    → only assets at the user's assigned site
 * - self    → only assets the user personally holds (hardware custody or software seat)
 *
 * Server-side guards still enforce write permissions; this shapes reads.
 */
export function assetScope(session: Session): Prisma.AssetWhereInput {
  if (session.role.scope === "site") {
    return session.user.siteId
      ? { siteId: session.user.siteId }
      : { id: "__no_site_assigned__" };
  }

  if (session.role.scope === "self") {
    return {
      OR: [
        { custodianId: session.user.id },
        { licenseSeats: { some: { userId: session.user.id, status: "ACTIVE" } } },
      ],
    };
  }

  return {};
}

/** True when the given asset row is visible under the role's scope. */
export function canSeeAsset(
  session: Session,
  asset: { siteId: string | null; custodianId: string | null },
): boolean {
  if (session.role.scope === "site") {
    return Boolean(session.user.siteId) && asset.siteId === session.user.siteId;
  }
  if (session.role.scope === "self") {
    return asset.custodianId === session.user.id;
  }
  return true;
}
