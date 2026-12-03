import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { AuditLogClient } from "./AuditLogClient";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const session = await requireSession();
  if (!session.can("auditlog:read")) redirect("/dashboard");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 400,
  });

  const actors = [...new Set(logs.map((l) => l.actorName))].sort((a, b) => a.localeCompare(b));
  const entities = [...new Set(logs.map((l) => l.entityType))].sort((a, b) => a.localeCompare(b));
  const actions = [...new Set(logs.map((l) => l.action))].sort((a, b) => a.localeCompare(b));

  return (
    <AuditLogClient
      logs={logs.map((log) => ({
        id: log.id,
        entityType: log.entityType,
        entityId: log.entityId,
        action: log.action,
        actorId: log.actorId,
        actorName: log.actorName,
        ip: log.ip,
        beforeJson: log.beforeJson,
        afterJson: log.afterJson,
        createdAt: log.createdAt.toISOString(),
        assetId: log.assetId,
      }))}
      actors={actors}
      entities={entities}
      actions={actions}
      canExport={session.can("auditlog:read")}
    />
  );
}
