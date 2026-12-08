import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { buildActivityFeed } from "@/lib/alerts";
import type { RoleKey } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/**
 * Polling endpoint for live activity on the alerts page.
 * GET /api/activity?since=<ISO timestamp>
 * Returns audit activities newer than `since`, mapped through the same
 * builder (and role-visibility rules) as the server-rendered feed.
 */
export async function GET(req: Request) {
  const session = await getSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const url = new URL(req.url);
  const sinceParam = url.searchParams.get("since");
  const since = sinceParam ? new Date(sinceParam) : new Date(0);
  if (Number.isNaN(since.getTime())) {
    return NextResponse.json({ error: "Invalid since timestamp" }, { status: 400 });
  }

  const logs = await prisma.auditLog.findMany({
    where: { createdAt: { gt: since } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const items = buildActivityFeed(
    logs,
    { role: session.role.key as RoleKey, userId: session.user.id },
    30,
  );

  return NextResponse.json(
    {
      items,
      latestTimestamp: logs[0]?.createdAt.toISOString() ?? since.toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
