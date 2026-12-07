import { redirect } from "next/navigation";
import {
  UserPlus,
  UserMinus,
  CheckCircle2,
  Circle,
  PackageCheck,
  KeyRound,
  ShieldCheck,
  CalendarClock,
  ArrowRight,
  Clock,
  Lock,
  Laptop,
  Building2,
  AlertTriangle,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import {
  clearOffboarding,
  reclaimLicenseSeat,
  recordDeviceReturn,
  toggleOnboardingItem,
} from "@/app/actions/onboarding";
import { dateShort, daysUntil } from "@/lib/format";
import {
  Badge,
  PageHeader,
  Panel,
  Progress,
  SectionTitle,
  btn,
  cn,
} from "@/components/ui";

export const dynamic = "force-dynamic";

function parseItems(json: string): { label: string; done: boolean }[] {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((i): i is { label: string; done: boolean } => Boolean(i) && typeof i === "object")
      .map((i) => ({ label: String(i.label ?? "Task"), done: Boolean(i.done) }));
  } catch {
    return [];
  }
}

export default async function OnboardingPage() {
  const session = await requireSession();
  const canManageOnboarding = session.can("asset:write");
  const canRecordReturn = session.can("custody:write");
  const canReclaim = session.can("license:write");
  const canAssure = session.can("auditlog:read");
  if (!canManageOnboarding && !canRecordReturn && !canReclaim && !canAssure) {
    redirect("/dashboard");
  }

  const [tasks, cases, sites] = await Promise.all([
    prisma.onboardingTask.findMany({ orderBy: { startDate: "asc" } }),
    prisma.offboardingCase.findMany({ orderBy: { lastDay: "asc" } }),
    prisma.site.findMany({ orderBy: { name: "asc" } }),
  ]);

  const siteName = new Map(sites.map((s) => [s.id, s.name]));

  const onboarding = tasks.map((t) => {
    const items = parseItems(t.itemsJson);
    return {
      id: t.id,
      name: t.employeeName,
      email: t.employeeEmail,
      title: t.jobTitle,
      site: t.siteId ? siteName.get(t.siteId) ?? "—" : "—",
      startDate: t.startDate.toISOString(),
      status: t.status,
      items,
      done: items.filter((i) => i.done).length,
    };
  });

  const offboarding = cases.map((c) => ({
    id: c.id,
    name: c.employeeName,
    email: c.employeeEmail,
    title: c.jobTitle,
    lastDay: c.lastDay.toISOString(),
    status: c.status,
    devicesOutstanding: c.devicesOutstanding,
    devicesReturned: c.devicesReturned,
    licensesToReclaim: c.licensesToReclaim,
    licensesReclaimed: c.licensesReclaimed,
    clearedAt: c.clearedAt ? c.clearedAt.toISOString() : null,
  }));

  const activeOnboarding = onboarding.filter((o) => o.status !== "COMPLETE").length;
  const openOffboarding = offboarding.filter((o) => o.status !== "CLEARED").length;
  const blocked = offboarding.filter(
    (o) =>
      o.status !== "CLEARED" &&
      (o.devicesReturned < o.devicesOutstanding || o.licensesReclaimed < o.licensesToReclaim),
  ).length;
  const completed = onboarding.filter((o) => o.status === "COMPLETE").length;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="People operations"
        title="Onboarding & Offboarding"
        description="Provision hardware and seats before day one. On exit, device return and licence reclamation are hard gates before clearance is granted."
        actions={
          <a href="#offboarding" className={btn.secondary}>
            <ShieldCheck /> Exit clearance gates
          </a>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Active onboarding", value: activeOnboarding, icon: UserPlus, tone: "text-info", sub: `${onboarding.length} total joiners` },
          { label: "Onboarded", value: completed, icon: CheckCircle2, tone: "text-accent", sub: "All checklist items signed" },
          { label: "Open offboarding", value: openOffboarding, icon: UserMinus, tone: openOffboarding ? "text-warning" : "text-accent", sub: "Exit clearances in flight" },
          { label: "Blocked by gates", value: blocked, icon: AlertTriangle, tone: blocked ? "text-danger" : "text-accent", sub: "Devices or seats outstanding" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-surface-raised/50 px-3 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-2">{s.label}</span>
              <s.icon className={cn("h-3.5 w-3.5", s.tone)} />
            </div>
            <p className="mt-1.5 text-[20px] font-semibold leading-none tabular text-foreground">{s.value}</p>
            <p className="mt-1 text-[10px] text-muted-2">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Onboarding */}
        <Panel className="overflow-hidden">
          <SectionTitle
            title="Onboarding runway"
            hint="Laptop, seat, MDM, custody, and security briefing"
            action={<Badge tone="info">{activeOnboarding} in progress</Badge>}
          />
          <div className="divide-y divide-line">
            {onboarding.map((t) => {
              const d = daysUntil(t.startDate);
              const pct = t.items.length ? Math.round((t.done / t.items.length) * 100) : 0;
              const complete = t.status === "COMPLETE";
              return (
                <div key={t.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-lg border text-[11px] font-semibold",
                          complete
                            ? "border-accent/25 bg-accent/10 text-accent"
                            : "border-info/25 bg-info/10 text-info",
                        )}
                      >
                        {t.name
                          .split(" ")
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-[13px] font-medium text-foreground">{t.name}</p>
                          <Badge tone={complete ? "brand" : "info"}>{complete ? "Complete" : "In progress"}</Badge>
                          {!complete && d !== null && d <= 7 && (
                            <Badge tone={d < 0 ? "danger" : "warning"}>
                              {d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? "Starts today" : `Starts in ${d}d`}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-2">{t.title} · {t.email}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-2">
                          <span className="flex items-center gap-1">
                            <Building2 className="h-3 w-3" /> {t.site}
                          </span>
                          <span className="flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" /> Start {dateShort(t.startDate)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] tabular text-muted">
                      {t.done}/{t.items.length}
                    </span>
                  </div>

                  <Progress
                    value={pct}
                    tone={complete ? "brand" : pct >= 50 ? "info" : "warning"}
                    className="mt-2.5"
                  />

                  <div className="mt-2 space-y-1">
                    {t.items.map((item, index) => (
                      <form key={`${t.id}-${index}`} action={toggleOnboardingItem}>
                        <input type="hidden" name="taskId" value={t.id} />
                        <input type="hidden" name="index" value={index} />
                        <button
                          type="submit"
                          disabled={!canManageOnboarding}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition",
                            canManageOnboarding ? "hover:bg-surface-raised" : "cursor-default",
                            item.done ? "text-muted" : "text-foreground",
                          )}
                        >
                          {item.done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-muted-2" />
                          )}
                          <span className={cn("flex-1", item.done && "line-through opacity-70")}>{item.label}</span>
                          {!item.done && canManageOnboarding && (
                            <span className="text-[9px] uppercase tracking-wider text-muted-2">Tick</span>
                          )}
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              );
            })}
            {onboarding.length === 0 && (
              <p className="p-10 text-center text-xs text-muted-2">No onboarding tasks in the queue.</p>
            )}
          </div>
        </Panel>

        {/* Offboarding */}
        <Panel className="overflow-hidden scroll-mt-24" id="offboarding">
          <SectionTitle
            title="Exit clearance"
            hint="Devices returned and seats reclaimed before clearance"
            action={<Badge tone={blocked ? "danger" : "brand"}>{blocked} blocked</Badge>}
          />
          <div className="divide-y divide-line">
            {offboarding.map((c) => {
              const deviceGate = c.devicesReturned >= c.devicesOutstanding;
              const seatGate = c.licensesReclaimed >= c.licensesToReclaim;
              const cleared = c.status === "CLEARED";
              const devicePct = c.devicesOutstanding
                ? Math.round((c.devicesReturned / c.devicesOutstanding) * 100)
                : 100;
              const seatPct = c.licensesToReclaim
                ? Math.round((c.licensesReclaimed / c.licensesToReclaim) * 100)
                : 100;
              const d = daysUntil(c.lastDay);
              return (
                <div key={c.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-lg border",
                          cleared
                            ? "border-accent/25 bg-accent/10 text-accent"
                            : deviceGate && seatGate
                              ? "border-info/25 bg-info/10 text-info"
                              : "border-warning/25 bg-warning/10 text-warning",
                        )}
                      >
                        {cleared ? <ShieldCheck className="h-4 w-4" /> : <UserMinus className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-[13px] font-medium text-foreground">{c.name}</p>
                          <Badge tone={cleared ? "brand" : deviceGate && seatGate ? "info" : "warning"}>
                            {cleared ? "Cleared" : deviceGate && seatGate ? "Ready to clear" : "Open"}
                          </Badge>
                          {!cleared && d !== null && (
                            <Badge tone={d < 0 ? "danger" : d <= 7 ? "warning" : "neutral"}>
                              Last day {dateShort(c.lastDay)}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-2">{c.title} · {c.email}</p>
                      </div>
                    </div>
                    {c.clearedAt && (
                      <span className="text-[10px] text-muted-2">Cleared {dateShort(c.clearedAt)}</span>
                    )}
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-line bg-surface-raised/50 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="flex items-center gap-1 text-muted">
                          <Laptop className="h-3 w-3" /> Devices returned
                        </span>
                        <span className={cn("tabular", deviceGate ? "text-accent" : "text-warning")}>
                          {c.devicesReturned}/{c.devicesOutstanding}
                        </span>
                      </div>
                      <Progress
                        value={devicePct}
                        tone={deviceGate ? "brand" : "warning"}
                        className="mt-1.5"
                      />
                      {!deviceGate && (
                        canRecordReturn ? (
                          <form action={recordDeviceReturn} className="mt-1.5">
                            <input type="hidden" name="caseId" value={c.id} />
                            <button type="submit" className={cn(btn.small, "w-full justify-center")}>
                              <PackageCheck /> Record return
                            </button>
                          </form>
                        ) : (
                          <p className="mt-1.5 flex items-center gap-1 text-[9px] text-muted-2">
                            <Lock className="h-2.5 w-2.5" /> Custody permission required
                          </p>
                        )
                      )}
                    </div>

                    <div className="rounded-lg border border-line bg-surface-raised/50 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="flex items-center gap-1 text-muted">
                          <KeyRound className="h-3 w-3" /> Seats reclaimed
                        </span>
                        <span className={cn("tabular", seatGate ? "text-accent" : "text-warning")}>
                          {c.licensesReclaimed}/{c.licensesToReclaim}
                        </span>
                      </div>
                      <Progress
                        value={seatPct}
                        tone={seatGate ? "brand" : "warning"}
                        className="mt-1.5"
                      />
                      {!seatGate && (
                        canReclaim ? (
                          <form action={reclaimLicenseSeat} className="mt-1.5">
                            <input type="hidden" name="caseId" value={c.id} />
                            <button type="submit" className={cn(btn.small, "w-full justify-center")}>
                              <KeyRound /> Reclaim seat
                            </button>
                          </form>
                        ) : (
                          <p className="mt-1.5 flex items-center gap-1 text-[9px] text-muted-2">
                            <Lock className="h-2.5 w-2.5" /> Licence permission required
                          </p>
                        )
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {cleared ? (
                      <span className="flex items-center gap-1 text-[10px] text-accent">
                        <CheckCircle2 className="h-3 w-3" /> Clearance granted — both gates satisfied.
                      </span>
                    ) : deviceGate && seatGate ? (
                      canManageOnboarding ? (
                        <form action={clearOffboarding}>
                          <input type="hidden" name="caseId" value={c.id} />
                          <button type="submit" className={cn(btn.small, "border-accent/30 bg-accent/10 text-accent")}>
                            <ShieldCheck /> Grant clearance
                          </button>
                        </form>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] text-info">
                          <CheckCircle2 className="h-3 w-3" /> Gates satisfied — awaiting IT clearance.
                        </span>
                      )
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-warning">
                        <Clock className="h-3 w-3" /> Clearance is blocked until both gates reach 100%.
                      </span>
                    )}
                    <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-2">
                      <ArrowRight className="h-3 w-3" /> Exit checklist
                    </span>
                  </div>
                </div>
              );
            })}
            {offboarding.length === 0 && (
              <p className="p-10 text-center text-xs text-muted-2">No offboarding cases in the queue.</p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: UserPlus, title: "Day-one ready", body: "Hardware, Microsoft 365 seat, MDM enrolment, and signed custody are tracked as one checklist." },
          { icon: ShieldCheck, title: "No clearance without gates", body: "Offboarding cannot be marked cleared while a laptop or licence seat is outstanding." },
          { icon: KeyRound, title: "Licence recovery", body: "Reclaimed seats return to the pool immediately and reduce renewal true-up exposure." },
        ].map((c) => (
          <div key={c.title} className="rounded-xl border border-line bg-surface-raised/50 p-3">
            <c.icon className="mb-2 h-4 w-4 text-brand" />
            <p className="text-[12px] font-medium text-foreground">{c.title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{c.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
