import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/");

  // Newest activity timestamp drives the bell's green "new activity" dot
  // (AppShell compares it against the user's persisted seen-state). One
  // cheap indexed query instead of per-page alert counting.
  const latest = await prisma.auditLog.findFirst({
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const alertLatestAt = latest?.createdAt.toISOString() ?? null;

  return (
    <AppShell
      user={session.user}
      roleKey={session.role.key}
      roleShort={session.role.short}
      permissions={session.role.permissions}
      alertLatestAt={alertLatestAt}
    >
      {children}
    </AppShell>
  );
}
