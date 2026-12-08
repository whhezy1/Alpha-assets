import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/");

  // Critical-alert count for the top-bar bell badge (warranty/renewal due
  // within 30 days or overdue, Missing/Lost assets, and — for Super Admin —
  // disposals awaiting Finance approval). Four parallel counts; cheap table
  // scans on the small estate, next to the Neon database in lhr1.
  const in30Days = new Date(new Date().getTime() + 30 * 86400000);
  const [warrantyCritical, renewalCritical, missingCount, financePending] = await Promise.all([
    prisma.asset.count({
      where: {
        assetType: "HARDWARE",
        warrantyExpiry: { not: null, lte: in30Days },
        status: { not: "Retired/Disposed" },
      },
    }),
    prisma.asset.count({
      where: { assetType: "SOFTWARE", renewalDate: { not: null, lte: in30Days } },
    }),
    prisma.asset.count({ where: { status: "Missing/Lost" } }),
    session.role.key === "super_admin"
      ? prisma.disposalRequest.count({ where: { status: "IT_APPROVED" } })
      : Promise.resolve(0),
  ]);
  const alertCriticalCount = warrantyCritical + renewalCritical + missingCount + financePending;

  return (
    <AppShell
      user={session.user}
      roleKey={session.role.key}
      roleShort={session.role.short}
      permissions={session.role.permissions}
      alertCriticalCount={alertCriticalCount}
    >
      {children}
    </AppShell>
  );
}
