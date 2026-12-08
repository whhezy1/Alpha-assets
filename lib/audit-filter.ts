import type { Prisma } from "@prisma/client";

/** Shared AuditLog filter builder (page + CSV export) so both always agree. */
export type AuditFilterParams = {
  q?: string | null;
  actor?: string | null;
  entity?: string | null;
  action?: string | null;
};

export function auditWhere({ q, actor, entity, action }: AuditFilterParams): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  if (actor && actor !== "all") where.actorName = actor;
  if (entity && entity !== "all") where.entityType = entity;
  if (action && action !== "all") where.action = action;
  const term = q?.trim();
  if (term) {
    where.OR = [
      { action: { contains: term, mode: "insensitive" } },
      { entityType: { contains: term, mode: "insensitive" } },
      { entityId: { contains: term, mode: "insensitive" } },
      { actorName: { contains: term, mode: "insensitive" } },
      { ip: { contains: term, mode: "insensitive" } },
      { afterJson: { contains: term, mode: "insensitive" } },
      { beforeJson: { contains: term, mode: "insensitive" } },
    ];
  }
  return where;
}

export function auditQueryString(params: AuditFilterParams & { page?: number }): string {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.actor && params.actor !== "all") sp.set("actor", params.actor);
  if (params.entity && params.entity !== "all") sp.set("entity", params.entity);
  if (params.action && params.action !== "all") sp.set("action", params.action);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}
