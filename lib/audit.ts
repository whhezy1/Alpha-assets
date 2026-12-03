import { prisma } from "./db";

type AuditInput = {
  entityType: string;
  entityId: string;
  action: string;
  actorId?: string | null;
  actorName: string;
  ip?: string;
  before?: unknown;
  after?: unknown;
  assetId?: string | null;
};

export async function writeAudit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      actorId: input.actorId ?? null,
      actorName: input.actorName,
      ip: input.ip ?? "197.210.20.11",
      beforeJson: input.before === undefined ? null : JSON.stringify(input.before),
      afterJson: input.after === undefined ? null : JSON.stringify(input.after),
      assetId: input.assetId ?? null,
    },
  });
}
