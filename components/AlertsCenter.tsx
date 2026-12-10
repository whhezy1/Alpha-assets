"use client";

import { useCallback, useMemo, useSyncExternalStore, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Handshake,
  KeyRound,
  PackagePlus,
  PenLine,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AlertItem, AlertSeverity } from "@/lib/alerts";
import { dateShort } from "@/lib/format";
import { cn } from "@/components/ui";

const ICONS: Record<string, LucideIcon> = {
  calendar: CalendarClock,
  key: KeyRound,
  handshake: Handshake,
  trash: Trash2,
  wrench: Wrench,
  clipboard: ClipboardCheck,
  alert: AlertTriangle,
  package: PackagePlus,
  database: Database,
  shield: ShieldCheck,
  plus: Plus,
  pencil: PenLine,
  refresh: RefreshCw,
  check: CheckCircle2,
  upload: Upload,
  settings: Settings,
};

const SEVERITY_ORDER: AlertSeverity[] = ["critical", "warning", "info"];

const SEVERITY_STYLE: Record<AlertSeverity, { chip: string; iconWrap: string; label: string }> = {
  critical: {
    chip: "border-danger/30 bg-danger/10 text-danger",
    iconWrap: "border-danger/25 bg-danger/10 text-danger",
    label: "Critical",
  },
  warning: {
    chip: "border-warning/30 bg-warning/10 text-warning",
    iconWrap: "border-warning/25 bg-warning/10 text-warning",
    label: "Warning",
  },
  info: {
    chip: "border-info/25 bg-info/10 text-info",
    iconWrap: "border-info/25 bg-info/10 text-info",
    label: "Info",
  },
};

type Filter = "all" | "critical" | "mine" | string;

const READ_STORAGE_PREFIX = "itams.alerts.read.";
const READ_LIMIT = 500;
const READ_EVENT = "itams:alerts-read";

function storageKey(userId: string) {
  return `${READ_STORAGE_PREFIX}${userId}`;
}

/** Include sortAt so aggregate alerts (fixed ids) re-flag when they change. */
function readKey(alert: AlertItem) {
  return `${alert.id}|${alert.sortAt}`;
}

function readRaw(userId: string): string {
  try {
    return window.localStorage.getItem(storageKey(userId)) ?? "";
  } catch {
    return "";
  }
}

function parseKeys(raw: string): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [],
    );
  } catch {
    return new Set();
  }
}

function markReadAlert(userId: string, alert: AlertItem) {
  try {
    const keys = parseKeys(readRaw(userId));
    const key = readKey(alert);
    if (keys.has(key)) return;
    keys.add(key);
    window.localStorage.setItem(storageKey(userId), JSON.stringify([...keys].slice(-READ_LIMIT)));
    // Read state is an external store; notify useSyncExternalStore listeners.
    window.dispatchEvent(new Event(READ_EVENT));
  } catch {
    // Storage can be unavailable (private mode); the dot still clears this render.
  }
}

function subscribeReadState(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(READ_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(READ_EVENT, callback);
  };
}

/** Read marks live in localStorage so no schema or migration is needed. */
function useReadKeys(userId: string): Set<string> {
  const raw = useSyncExternalStore(
    subscribeReadState,
    useCallback(() => readRaw(userId), [userId]),
    () => "",
  );
  return useMemo(() => parseKeys(raw), [raw]);
}

export function AlertsCenter({
  alerts,
  currentRole,
  userId,
}: {
  alerts: AlertItem[];
  currentRole: string;
  userId: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const readKeys = useReadKeys(userId);

  const counts = useMemo(() => {
    const bySeverity: Record<AlertSeverity, number> = { critical: 0, warning: 0, info: 0 };
    const byGroup = new Map<string, number>();
    let mine = 0;
    for (const alert of alerts) {
      bySeverity[alert.severity] += 1;
      byGroup.set(alert.group, (byGroup.get(alert.group) ?? 0) + 1);
      if (alert.actionableBy.includes(currentRole as never)) mine += 1;
    }
    return { bySeverity, byGroup, mine };
  }, [alerts, currentRole]);

  const visible = useMemo(() => {
    if (filter === "all") return alerts;
    if (filter === "critical") return alerts.filter((a) => a.severity === "critical");
    if (filter === "mine") return alerts.filter((a) => a.actionableBy.includes(currentRole as never));
    return alerts.filter((a) => a.group === filter);
  }, [alerts, filter, currentRole]);

  const grouped = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, AlertItem[]>();
    for (const alert of visible) {
      if (!map.has(alert.group)) {
        map.set(alert.group, []);
        order.push(alert.group);
      }
      map.get(alert.group)!.push(alert);
    }
    return order.map((group) => ({ group, items: map.get(group)! }));
  }, [visible]);

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
      active
        ? "border-accent/40 bg-accent/10 text-accent"
        : "border-border bg-white text-muted hover:bg-surface-raised hover:text-foreground",
    );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 pb-3">
        <button type="button" onClick={() => setFilter("all")} className={chipClass(filter === "all")}>
          All alerts · {alerts.length}
        </button>
        <button type="button" onClick={() => setFilter("mine")} className={chipClass(filter === "mine")}>
          Action needed by me · {counts.mine}
        </button>
        {SEVERITY_ORDER.filter((s) => counts.bySeverity[s] > 0).map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setFilter(filter === sev ? "all" : sev)}
            className={cn(chipClass(filter === sev), !counts.bySeverity[sev] && "opacity-50")}
          >
            <span className={cn("rounded border px-1 py-px text-[9px] font-semibold uppercase tracking-wide", SEVERITY_STYLE[sev].chip)}>
              {SEVERITY_STYLE[sev].label}
            </span>
            {counts.bySeverity[sev]}
          </button>
        ))}
        <span className="mx-1 hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
        {[...counts.byGroup.entries()].map(([group, count]) => (
          <button
            key={group}
            type="button"
            onClick={() => setFilter(filter === group ? "all" : group)}
            className={chipClass(filter === group)}
          >
            {group} · {count}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-8 text-center text-[12px] text-muted-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
          {alerts.length === 0
            ? "All clear — nothing needs attention right now."
            : "No alerts match this filter."}
        </p>
      ) : (
        <div className="space-y-5 px-4 pb-4">
          {grouped.map(({ group, items }) => (
            <section key={group} aria-label={group}>
              <h4 className="pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-2">
                {group} · {items.length}
              </h4>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {items.map((alert) => {
                  const Icon = ICONS[alert.icon] ?? AlertTriangle;
                  const actionable = alert.actionableBy.includes(currentRole as never);
                  const unread = !readKeys.has(readKey(alert));
                  return (
                    <li key={alert.id}>
                      <Link
                        href={alert.href}
                        onClick={() => markReadAlert(userId, alert)}
                        className="flex items-start gap-3 px-3.5 py-2.5 transition hover:bg-surface-raised/70"
                      >
                        <span
                          className={cn(
                            "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border",
                            SEVERITY_STYLE[alert.severity].iconWrap,
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-foreground">
                            {alert.title}
                            {actionable && alert.severity !== "info" && (
                              <span className="ml-2 rounded border border-accent/25 bg-accent/10 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-accent">
                                Action needed
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[11px] text-muted">{alert.detail}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide",
                                SEVERITY_STYLE[alert.severity].chip,
                              )}
                            >
                              {SEVERITY_STYLE[alert.severity].label}
                            </span>
                            {unread && (
                              <span
                                className="h-2 w-2 rounded-full bg-accent ring-2 ring-accent/20"
                                title="Unread alert"
                                aria-label="Unread alert"
                              />
                            )}
                          </span>
                          {alert.daysUntil !== null ? (
                            <span className="font-mono text-[10px] text-muted-2">
                              {alert.daysUntil < 0 ? `${-alert.daysUntil}d overdue` : `${alert.daysUntil}d left`}
                            </span>
                          ) : alert.timestamp ? (
                            <span className="text-[10px] text-muted-2">{dateShort(alert.timestamp)}</span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
