import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/");

  return (
    <AppShell
      user={session.user}
      roleKey={session.role.key}
      roleShort={session.role.short}
      permissions={session.role.permissions}
    >
      {children}
    </AppShell>
  );
}
