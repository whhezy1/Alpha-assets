import Link from "next/link";
import {
  Boxes,
  CheckCircle2,
  Wrench,
  AlertTriangle,
  ShieldAlert,
  CalendarClock,
  KeyRound,
  ClipboardX,
  Plus,
  ScanLine,
  Download,
  Activity,
  Building2,
  Server,
  CircleDot,
  ArrowUpRight,
  Globe2,
  BadgeCheck,
  Timer,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { buildAlerts } from "@/lib/alerts";
import { AlertsCenter } from "@/components/AlertsCenter";
import type { RoleKey } from "@/lib/rbac";
import { assetScope } from "@/lib/scope";
import { LIFECYCLE_STATES, STATUS_META, COUNTRIES } from "@/lib/constants";
import { daysUntil, dateShort, relative, compact } from "@/lib/format";
import { toNgn, ngn } from "@/lib/currency";
import {
  Avatar,
  Badge,
  PageHeader,
  Panel,
  Progress,
  SectionTitle,
  StatCard,
  btn,
  cn,
} from "@/components/ui";

export const dynamic = "force-dynamic";

const FLAGS: Record<string, string> = { NG: "🇳🇬", GH: "🇬🇭", CI: "🇨🇮" };

export default async function DashboardPage() {
  const session = await requireSession();
  const scope = assetScope(session);
  const canFinance = session.can("finance:view");
  const selfId = session.role.scope === "self" ? session.user.id : null;
  const siteId = session.role.scope === "site" ? session.user.siteId : null;

  const [
    assets,
    logs,
    pendingCustody,
    openDisposals,
    openOffboarding,
    overdueLoaners,
    openVariances,
    cycleCounts,
    pendingDisposalsList,
    pendingCustodyList,
    overdueLoanersList,
    openRepairsList,
    openVariancesList,
    connectorsList,
  ] =
    await Promise.all([
      prisma.asset.findMany({
        where: scope,
        include: { category: true, site: true, country: true, businessUnit: true, custodian: true },
      }),
      prisma.auditLog.findMany({
        where: { createdAt: { gte: new Date(new Date().getTime() - 7 * 86400000) } },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.custodyRecord.count({
        where: selfId
          ? { status: "PENDING", toUserId: selfId }
          : siteId
            ? { status: "PENDING", asset: { siteId } }
            : { status: "PENDING" },
      }),
      prisma.disposalRequest.count({
        where: {
          status: { in: ["PENDING", "IT_APPROVED", "APPROVED"] },
          ...(selfId ? { asset: scope } : siteId ? { asset: { siteId } } : {}),
        },
      }),
      prisma.offboardingCase.count({ where: { status: "OPEN" } }),
      prisma.loanerCheckout.count({
        where: {
          returnedAt: null,
          dueDate: { lt: new Date() },
          ...(selfId ? { custodianId: selfId } : siteId ? { asset: { siteId } } : {}),
        },
      }),
      prisma.variance.count({
        where: {
          resolved: false,
          ...(selfId ? { asset: scope } : siteId ? { cycleCount: { siteId } } : {}),
        },
      }),
      prisma.cycleCount.findMany({
        where: selfId ? { id: "__none__" } : siteId ? { siteId } : {},
        orderBy: { createdAt: "desc" },
      }),
      prisma.disposalRequest.findMany({
        where: { status: { in: ["PENDING", "IT_APPROVED"] } },
        include: { asset: { select: { tag: true, name: true } } },
        orderBy: { createdAt: "asc" },
        take: 20,
      }),
      prisma.custodyRecord.findMany({
        where: { status: "PENDING" },
        include: {
          asset: { select: { tag: true, name: true } },
          toUser: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 20,
      }),
      prisma.loanerCheckout.findMany({
        where: { returnedAt: null, dueDate: { lt: new Date() } },
        include: {
          asset: { select: { tag: true, name: true } },
          custodian: { select: { name: true } },
        },
        orderBy: { dueDate: "asc" },
        take: 20,
      }),
      prisma.repairTicket.findMany({
        where: { resolvedAt: null },
        include: { asset: { select: { tag: true, name: true } } },
        orderBy: { createdAt: "asc" },
        take: 30,
      }),
      prisma.variance.findMany({
        where: { resolved: false },
        include: { asset: { select: { tag: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.integrationConnector.findMany({
        select: { key: true, name: true, status: true, lastSyncAt: true },
      }),
    ]);

  const hardware = assets.filter((a) => a.assetType === "HARDWARE");
  const software = assets.filter((a) => a.assetType === "SOFTWARE");
  const countStatus = (s: string) => hardware.filter((a) => a.status === s).length;

  const assigned = countStatus("Assigned");
  const inStock = countStatus("In Stock");
  const underRepair = countStatus("Under Repair");
  const missing = countStatus("Missing/Lost");
  const ordered = countStatus("Ordered");
  const retired = countStatus("Retired/Disposed");

  const seats = software.reduce((n, a) => n + (a.seats ?? 0), 0);
  const seatsUsed = software.reduce((n, a) => n + (a.assignedSeats ?? 0), 0);
  const utilisation = seats ? Math.round((seatsUsed / seats) * 100) : 0;

  const tco = assets.reduce((sum, a) => sum + toNgn(a.acquisitionCost, a.currency), 0);

  const alerts = buildAlerts(
    {
      assets: assets.map((a) => ({
        ...a,
        categoryKind: a.category.kind,
        siteName: a.site?.name ?? null,
      })),
      logs,
      pendingDisposals: pendingDisposalsList,
      pendingCustody: pendingCustodyList,
      overdueLoaners: overdueLoanersList,
      openRepairs: openRepairsList,
      openVariances: openVariancesList,
      connectors: connectorsList,
    },
    { role: session.role.key as RoleKey, userId: session.user.id },
  );

  const warrantyWindow = hardware
    .filter((a) => {
      const d = daysUntil(a.warrantyExpiry);
      return d !== null && d >= 0 && d <= 120;
    })
    .sort((a, b) => (daysUntil(a.warrantyExpiry) ?? 0) - (daysUntil(b.warrantyExpiry) ?? 0));

  const warranty90 = warrantyWindow.filter((a) => (daysUntil(a.warrantyExpiry) ?? 999) <= 90).length;

  const renewals = software
    .filter((a) => {
      const d = daysUntil(a.renewalDate);
      return d !== null && d <= 120;
    })
    .sort((a, b) => (daysUntil(a.renewalDate) ?? 0) - (daysUntil(b.renewalDate) ?? 0));

  const renewal30 = renewals.filter((a) => (daysUntil(a.renewalDate) ?? 999) <= 30).length;

  const countryCounts = COUNTRIES.map((c) => ({
    ...c,
    count: hardware.filter((a) => a.country?.code === c.code).length,
  }));
  const maxCountry = Math.max(1, ...countryCounts.map((c) => c.count));

  const buCounts = Object.values(
    hardware.reduce<Record<string, { name: string; count: number }>>((acc, a) => {
      const name = a.businessUnit?.name ?? "Unassigned";
      acc[name] = acc[name] ?? { name, count: 0 };
      acc[name].count += 1;
      return acc;
    }, {}),
  ).sort((a, b) => b.count - a.count);

  const completedCounts = cycleCounts.filter((c) => c.status === "COMPLETED");
  const expectedTotal = completedCounts.reduce((n, c) => n + c.expected, 0);
  const varianceRate = expectedTotal ? ((openVariances / expectedTotal) * 100).toFixed(1) : "0.0";

  const statusRows = LIFECYCLE_STATES.map((s) => ({
    status: s,
    count: countStatus(s),
    pct: hardware.length ? Math.round((countStatus(s) / hardware.length) * 100) : 0,
  }));

  const firstName = session.user.name.split(" ")[0];
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const canSeeDisposal =
    session.can("disposal:request") ||
    session.can("disposal:approve:it") ||
    session.can("disposal:approve:finance") ||
    session.can("auditlog:read");
  const canSeeOnboarding =
    session.can("custody:write") ||
    session.can("license:write") ||
    session.can("asset:write") ||
    session.can("auditlog:read");
  const canSeeAudits = session.can("audit:write") || session.can("auditlog:read");

  const actions = [
    {
      href: "/custody",
      icon: CheckCircle2,
      title: `${pendingCustody} handovers awaiting signature`,
      detail: "Digital custody acceptance pending",
      tone: pendingCustody ? "warning" : "brand",
      show: true,
    },
    {
      href: "/disposal",
      icon: ShieldAlert,
      title: `${openDisposals} disposal approvals in queue`,
      detail: "Dual IT + Finance approval required",
      tone: openDisposals ? "warning" : "brand",
      show: canSeeDisposal,
    },
    {
      href: "/onboarding",
      icon: Building2,
      title: `${openOffboarding} open offboarding clearances`,
      detail: "Device return and seat reclamation gates",
      tone: openOffboarding ? "warning" : "brand",
      show: canSeeOnboarding,
    },
    {
      href: "/repairs",
      icon: Timer,
      title: `${overdueLoaners} overdue loaner checkouts`,
      detail: "Past due date and not yet returned",
      tone: overdueLoaners ? "danger" : "brand",
      show: true,
    },
    {
      href: "/audits",
      icon: ClipboardX,
      title: `${openVariances} open audit variances`,
      detail: `Variance rate ${varianceRate}% of counted assets`,
      tone: openVariances ? "danger" : "brand",
      show: canSeeAudits,
    },
  ].filter((a) => a.show);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={`${today} · ${session.role.short}`}
        title={`Good day, ${firstName}`}
        description={
          session.role.scope === "site"
            ? `Site-scoped asset posture for ${session.user.siteName ?? "your site"} — lifecycle, custody, renewals, and compliance exceptions.`
            : session.role.scope === "self"
              ? "Your assigned devices, custody records, and open requests."
              : "Group-wide asset posture across Nigeria, Ghana, and Côte d'Ivoire — lifecycle, custody, renewals, and compliance exceptions."
        }
        actions={
          <>
            <Link href="/assets?new=1" className={btn.primary}>
              <Plus /> Register asset
            </Link>
            <Link href="/audits" className={btn.secondary}>
              <ScanLine /> Scan
            </Link>
            <Link href="/reports" className={btn.secondary}>
              <Download /> Export
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-raised/50 px-3 py-2 text-[11px] text-muted">
        <span className="flex items-center gap-1.5 text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent pulse-dot" /> All systems operational
        </span>
        <span className="text-muted-2">·</span>
        <span>Neon Postgres primary · 150ms p95</span>
        <span className="text-muted-2">·</span>
        <span>Entra ID sync {relative(logs[0]?.createdAt ?? new Date())}</span>
        <span className="text-muted-2">·</span>
        <span className="flex items-center gap-1">
          <BadgeCheck className="h-3 w-3 text-brand" /> ISO 9001:2015 controls active
        </span>
        <span className="ml-auto hidden items-center gap-1 sm:flex">
          <Activity className="h-3 w-3" /> {compact(assets.length)} records indexed
        </span>
      </div>

      {/* Alerts Center */}
      <section id="alerts" className="mb-4 scroll-mt-24" aria-label="Alerts">
        <Panel>
          <SectionTitle
            title="Alerts center"
            hint="Warranty & renewal horizons, approvals queue, live activity, and data-quality flags — tailored to your role"
            action={
              <Badge tone={alerts.some((a) => a.severity === "critical") ? "danger" : alerts.length ? "warning" : "brand"}>
                {alerts.length} active
              </Badge>
            }
          />
          <AlertsCenter alerts={alerts} currentRole={session.role.key} />
        </Panel>
      </section>

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total tracked assets"
          value={compact(assets.length)}
          sub={`${hardware.length} hardware · ${software.length} entitlements`}
          icon={<Boxes />}
          tone="brand"
        />
        <StatCard
          label="Assigned to custodians"
          value={assigned}
          sub={`${Math.round((assigned / Math.max(1, hardware.length)) * 100)}% of hardware estate`}
          icon={<CheckCircle2 />}
          tone="brand"
        />
        <StatCard
          label="In stock / available"
          value={inStock}
          sub={`${ordered} ordered and awaiting intake`}
          icon={<Server />}
          tone="info"
        />
        <StatCard
          label="Under repair"
          value={underRepair}
          sub={`${openDisposals} disposal approvals in queue`}
          icon={<Wrench />}
          tone="warning"
        />
        <StatCard
          label="Missing / lost"
          value={missing}
          sub={`${openVariances} open variances to resolve`}
          icon={<AlertTriangle />}
          tone="danger"
        />
        <StatCard
          label="Warranty ≤ 90 days"
          value={warranty90}
          sub={`${warrantyWindow.length} within 120-day refresh window`}
          icon={<CalendarClock />}
          tone="warning"
        />
        <StatCard
          label="Licence utilisation"
          value={`${utilisation}%`}
          sub={`${compact(seatsUsed)} of ${compact(seats)} seats active`}
          icon={<KeyRound />}
          tone="info"
        />
        <StatCard
          label="Audit variance rate"
          value={`${varianceRate}%`}
          sub={`${openVariances} unresolved exceptions`}
          icon={<ClipboardX />}
          tone={Number(varianceRate) > 5 ? "danger" : "brand"}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Lifecycle */}
        <Panel className="xl:col-span-2">
          <SectionTitle
            title="Lifecycle distribution"
            hint={`${hardware.length} hardware assets across the strict six-state machine`}
            action={
              <Link href="/assets" className={btn.ghost}>
                Open registry <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
              {statusRows.map((row) =>
                row.count ? (
                  <div
                    key={row.status}
                    style={{
                      width: `${(row.count / Math.max(1, hardware.length)) * 100}%`,
                      backgroundColor: STATUS_META[row.status]?.dot,
                    }}
                    title={`${row.status}: ${row.count}`}
                  />
                ) : null,
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {statusRows.map((row) => (
                <div key={row.status} className="flex items-center gap-2.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: STATUS_META[row.status]?.dot }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[11px] text-muted">{row.status}</span>
                      <span className="text-[12px] font-semibold tabular text-foreground">{row.count}</span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${row.pct}%`,
                          backgroundColor: STATUS_META[row.status]?.dot,
                          opacity: 0.75,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-2">Acquisition TCO</p>
                <p className="mt-1 text-[15px] font-semibold text-foreground">
                  {canFinance ? ngn(tco) : "Restricted"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-2">Retired / disposed</p>
                <p className="mt-1 text-[15px] font-semibold text-foreground">{retired}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-2">Cycle counts</p>
                <p className="mt-1 text-[15px] font-semibold text-foreground">
                  {completedCounts.length} complete · {cycleCounts.filter((c) => c.status === "IN_PROGRESS").length} live
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-2">Data residency</p>
                <p className="mt-1 flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
                  <Globe2 className="h-3.5 w-3.5 text-brand" /> 3 countries
                </p>
              </div>
            </div>
          </div>
        </Panel>

        {/* Action queue */}
        <Panel>
          <SectionTitle
            title="Action queue"
            hint="Items that need an owner today"
            action={<Badge tone="warning">{actions.filter((a) => a.tone !== "brand").length} open</Badge>}
          />
          <div className="divide-y divide-line">
            {actions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-raised"
              >
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-lg border",
                    action.tone === "danger"
                      ? "border-danger/25 bg-danger/10 text-danger"
                      : action.tone === "warning"
                        ? "border-warning/25 bg-warning/10 text-warning"
                        : "border-accent/25 bg-accent/10 text-accent",
                  )}
                >
                  <action.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-foreground">
                    {action.title}
                  </span>
                  <span className="block truncate text-[10px] text-muted-2">{action.detail}</span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-2" />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Country coverage */}
        <Panel>
          <SectionTitle title="Coverage by country" hint="Hardware estate distribution" />
          <div className="space-y-3 p-4">
            {countryCounts.map((c) => (
              <div key={c.code}>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span>{c.flag}</span> {c.name}
                  </span>
                  <span className="font-semibold tabular text-foreground">{c.count}</span>
                </div>
                <Progress value={(c.count / maxCountry) * 100} tone="brand" />
              </div>
            ))}
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-2">
                Business units
              </p>
              <div className="space-y-2">
                {buCounts.slice(0, 6).map((bu) => (
                  <div key={bu.name} className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-muted">{bu.name}</span>
                    <span className="tabular text-foreground">{bu.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        {/* Warranty radar */}
        <Panel>
          <SectionTitle
            title="Warranty radar"
            hint="Hardware expiring within 120 days"
            action={<Badge tone="warning">{warranty90} ≤ 90d</Badge>}
          />
          <div className="divide-y divide-line">
            {warrantyWindow.slice(0, 6).map((a) => {
              const d = daysUntil(a.warrantyExpiry) ?? 0;
              return (
                <Link
                  key={a.id}
                  href={`/assets/${a.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-raised"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium text-foreground">{a.name}</span>
                    <span className="block truncate font-[family-name:var(--font-mono)] text-[10px] text-muted-2">
                      {a.tag} · {a.site?.name}
                    </span>
                  </span>
                  <Badge tone={d <= 30 ? "danger" : d <= 60 ? "warning" : "neutral"}>
                    {d}d
                  </Badge>
                </Link>
              );
            })}
            {warrantyWindow.length === 0 && (
              <p className="px-4 py-6 text-center text-xs text-muted-2">No warranties expiring soon.</p>
            )}
          </div>
        </Panel>

        {/* Renewals */}
        <Panel>
          <SectionTitle
            title="Licence renewals"
            hint="90 / 60 / 30-day alerts"
            action={<Badge tone={renewal30 ? "danger" : "brand"}>{renewal30} ≤ 30d</Badge>}
          />
          <div className="divide-y divide-line">
            {renewals.slice(0, 6).map((a) => {
              const d = daysUntil(a.renewalDate) ?? 0;
              return (
                <Link
                  key={a.id}
                  href="/licenses"
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-raised"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-surface-raised text-muted">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium text-foreground">{a.name}</span>
                    <span className="block text-[10px] text-muted-2">
                      {a.assignedSeats}/{a.seats} seats · {dateShort(a.renewalDate)}
                    </span>
                  </span>
                  <Badge tone={d <= 30 ? "danger" : d <= 60 ? "warning" : "neutral"}>{d}d</Badge>
                </Link>
              );
            })}
            {renewals.length === 0 && (
              <p className="px-4 py-6 text-center text-xs text-muted-2">No renewals in the next 120 days.</p>
            )}
          </div>
        </Panel>
      </div>

      {/* Recent activity */}
      <Panel className="mt-4">
        <SectionTitle
          title="Recent audit activity"
          hint="Append-only chain of events across the group"
          action={
            <Link href="/audit-log" className={btn.ghost}>
              Full audit trail <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-muted-2">
                <th className="px-4 py-2 font-medium">Actor</th>
                <th className="px-4 py-2 font-medium">Action</th>
                <th className="px-4 py-2 font-medium">Entity</th>
                <th className="px-4 py-2 font-medium">IP</th>
                <th className="px-4 py-2 text-right font-medium">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.slice(0, 8).map((log) => (
                <tr key={log.id} className="text-[12px] hover:bg-surface-raised/50">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Avatar name={log.actorName} hue={(log.actorName.length * 37) % 360} size={22} />
                      <span className="truncate text-foreground">{log.actorName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={log.action.includes("MISSING") || log.action.includes("VARIANCE") ? "danger" : log.action.includes("APPROV") ? "warning" : "neutral"}>
                      {log.action.replaceAll("_", " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-muted">{log.entityType}</td>
                  <td className="px-4 py-2.5 font-[family-name:var(--font-mono)] text-[10px] text-muted-2">
                    {log.ip}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-muted">{relative(log.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-2">
        <span className="flex items-center gap-1.5">
          <CircleDot className="h-3 w-3 text-accent" /> Data refreshed for {session.user.countryName ?? "Nigeria"} · {session.user.businessUnitName ?? "Group"}
        </span>
        <span className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" /> Indicative FX roll-up · verify with Finance before filing
        </span>
      </div>
    </div>
  );
}
