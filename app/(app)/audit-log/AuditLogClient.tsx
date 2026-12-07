"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import {
  ScrollText,
  Search,
  Download,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Users,
  Database,
  Fingerprint,
  Activity,
  Filter,
  Lock,
  Globe2,
  X,
} from "lucide-react";
import { csvEscape } from "@/lib/format";
import {
  Avatar,
  Badge,
  Field,
  PageHeader,
  Panel,
  btn,
  cn,
  inputClass,
  selectClass,
} from "@/components/ui";

type LogRow = {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string | null;
  actorName: string;
  ip: string;
  beforeJson: string | null;
  afterJson: string | null;
  createdAt: string;
  assetId: string | null;
};

type Tone = "neutral" | "brand" | "info" | "warning" | "danger" | "muted";

function actionTone(action: string): Tone {
  if (/APPROV/.test(action)) return "warning";
  if (/MISSING|VARIANCE|MISPLACED|LOST/.test(action)) return "danger";
  if (/SIGNED|VERIFIED|COMPLETED|CLEARED|RETURNED|RECLAIMED/.test(action)) return "brand";
  if (/CREATED|ASSIGNED|OPENED|STARTED|RECEIVED/.test(action)) return "info";
  return "neutral";
}

function actionLabel(action: string): string {
  return action
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function utcStamp(iso: string): string {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC`;
}

function pretty(json: string | null): string | null {
  if (!json) return null;
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

const PAGE = 40;

export function AuditLogClient({
  logs,
  actors,
  entities,
  actions,
  canExport,
}: {
  logs: LogRow[];
  actors: string[];
  entities: string[];
  actions: string[];
  canExport: boolean;
}) {
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("all");
  const [entity, setEntity] = useState("all");
  const [action, setAction] = useState("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (actor !== "all" && log.actorName !== actor) return false;
      if (entity !== "all" && log.entityType !== entity) return false;
      if (action !== "all" && log.action !== action) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.ip.toLowerCase().includes(q) ||
        (log.afterJson ?? "").toLowerCase().includes(q) ||
        (log.beforeJson ?? "").toLowerCase().includes(q)
      );
    });
  }, [logs, query, actor, entity, action]);

  const visible = filtered.slice(0, limit);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function resetFilters() {
    setQuery("");
    setActor("all");
    setEntity("all");
    setAction("all");
    setLimit(PAGE);
  }

  function exportCsv() {
    const rows = [
      ["Event ID", "UTC timestamp", "Actor", "Action", "Entity type", "Entity ID", "IP", "Before", "After"],
      ...filtered.map((log) => [
        log.id,
        utcStamp(log.createdAt),
        log.actorName,
        log.action,
        log.entityType,
        log.entityId,
        log.ip,
        log.beforeJson ?? "",
        log.afterJson ?? "",
      ]),
    ];
    const body = rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
    const blob = new Blob([body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "alphamead-audit-trail.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const uniqueActors = new Set(logs.map((l) => l.actorName)).size;
  const filterActive = query || actor !== "all" || entity !== "all" || action !== "all";

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Immutable evidence"
        title="Audit Trail"
        description="Every mutation is appended with actor, UTC timestamp, source IP, and a structured before/after diff. Records cannot be edited or deleted."
        actions={
          canExport ? (
            <>
              <button type="button" onClick={exportCsv} className={btn.secondary}>
                <Download /> Export filtered
              </button>
              <span className={cn(btn.primary, "cursor-default")}>
                <ShieldCheck /> Append-only
              </span>
            </>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Events retained", value: logs.length, icon: ScrollText, tone: "text-brand", sub: "Newest 400 loaded" },
          { label: "Distinct actors", value: uniqueActors, icon: Users, tone: "text-info", sub: "Human + automation" },
          { label: "Entity types", value: entities.length, icon: Database, tone: "text-muted", sub: "Assets, custody, licences…" },
          { label: "Immutability", value: "On", icon: Lock, tone: "text-accent", sub: "No update or delete path" },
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

      <Panel className="overflow-hidden">
        <div className="border-b border-line p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-2" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(PAGE);
                }}
                placeholder="Search actor, entity, IP, diff payload…"
                className={cn(inputClass, "pl-8")}
              />
            </div>
            <Field label="Actor" className="w-[160px]">
              <select
                value={actor}
                onChange={(e) => {
                  setActor(e.target.value);
                  setLimit(PAGE);
                }}
                className={selectClass}
              >
                <option value="all">All actors</option>
                {actors.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Entity" className="w-[150px]">
              <select
                value={entity}
                onChange={(e) => {
                  setEntity(e.target.value);
                  setLimit(PAGE);
                }}
                className={selectClass}
              >
                <option value="all">All entities</option>
                {entities.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Action" className="w-[190px]">
              <select
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setLimit(PAGE);
                }}
                className={selectClass}
              >
                <option value="all">All actions</option>
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {actionLabel(a)}
                  </option>
                ))}
              </select>
            </Field>
            {filterActive && (
              <button type="button" onClick={resetFilters} className={cn(btn.secondary, "h-9")}>
                <X /> Clear
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-2">
            <span className="flex items-center gap-1">
              <Filter className="h-3 w-3" /> {filtered.length} of {logs.length} events
            </span>
            <span className="flex items-center gap-1">
              <Fingerprint className="h-3 w-3 text-brand" /> Each event carries a unique immutable ID and source IP.
            </span>
            <span className="ml-auto flex items-center gap-1">
              <Globe2 className="h-3 w-3" /> Times stored and displayed in UTC
            </span>
          </div>
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-muted-2">
                <th className="w-8 px-2 py-2.5" />
                <th className="px-3 py-2.5 font-medium">UTC timestamp</th>
                <th className="px-3 py-2.5 font-medium">Actor</th>
                <th className="px-3 py-2.5 font-medium">Action</th>
                <th className="px-3 py-2.5 font-medium">Entity</th>
                <th className="px-3 py-2.5 font-medium">IP</th>
                <th className="px-3 py-2.5 text-right font-medium">Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((log) => {
                const open = expanded.has(log.id);
                const before = pretty(log.beforeJson);
                const after = pretty(log.afterJson);
                return (
                  <Fragment key={log.id}>
                    <tr
                      className={cn("cursor-pointer text-[12px] transition hover:bg-surface-raised", open && "bg-surface-raised/50")}
                      onClick={() => toggle(log.id)}
                    >
                      <td className="px-2 py-2.5 text-muted-2">
                        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-[family-name:var(--font-mono)] text-[10px] text-muted">
                        {utcStamp(log.createdAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar name={log.actorName} hue={(log.actorName.length * 37) % 360} size={22} />
                          <span className="max-w-[140px] truncate text-foreground">{log.actorName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={actionTone(log.action)}>{actionLabel(log.action)}</Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="text-muted">{log.entityType}</span>
                        <span className="ml-1 font-[family-name:var(--font-mono)] text-[10px] text-muted-2">
                          {log.entityId}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-[family-name:var(--font-mono)] text-[10px] text-muted-2">{log.ip}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="text-[10px] text-muted-2">
                          {log.beforeJson || log.afterJson ? "View" : "—"}
                        </span>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-surface-raised">
                        <td colSpan={7} className="px-4 py-3">
                          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-2">
                                <Activity className="h-3 w-3" /> Before
                              </p>
                              <pre className="max-h-52 overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-[family-name:var(--font-mono)] text-[10px] leading-relaxed text-muted scroll-thin">
                                {before ?? "No snapshot recorded — this event is additive."}
                              </pre>
                            </div>
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-2">
                                <Fingerprint className="h-3 w-3" /> After
                              </p>
                              <pre className="max-h-52 overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-[family-name:var(--font-mono)] text-[10px] leading-relaxed text-accent/90 scroll-thin">
                                {after ?? "No snapshot recorded."}
                              </pre>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-2">
                            <span className="flex items-center gap-1">
                              <Lock className="h-3 w-3 text-brand" /> Event {log.id}
                            </span>
                            {log.assetId && (
                              <Link href={`/assets/${log.assetId}`} className="text-accent hover:underline">
                                Open linked asset
                              </Link>
                            )}
                            <span className="ml-auto">Source IP {log.ip} · actor {log.actorId ?? "system"}</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="divide-y divide-line md:hidden">
          {visible.map((log) => {
            const open = expanded.has(log.id);
            const before = pretty(log.beforeJson);
            const after = pretty(log.afterJson);
            return (
              <div key={log.id} className="p-3">
                <button type="button" onClick={() => toggle(log.id)} className="flex w-full items-start gap-2 text-left">
                  <Avatar name={log.actorName} hue={(log.actorName.length * 37) % 360} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[12px] font-medium text-foreground">{log.actorName}</span>
                      <Badge tone={actionTone(log.action)}>{actionLabel(log.action)}</Badge>
                    </div>
                    <p className="mt-0.5 text-[10px] text-muted-2">
                      {log.entityType} · {log.entityId}
                    </p>
                    <p className="font-[family-name:var(--font-mono)] text-[9px] text-muted-2">{utcStamp(log.createdAt)}</p>
                  </div>
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-2" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-2" />
                  )}
                </button>
                {open && (
                  <div className="mt-2 space-y-2 pl-9">
                    <pre className="max-h-40 overflow-auto rounded-lg border border-line bg-surface-2 p-2 font-[family-name:var(--font-mono)] text-[10px] text-muted">
                      {before ?? "No before snapshot."}
                    </pre>
                    <pre className="max-h-40 overflow-auto rounded-lg border border-line bg-surface-2 p-2 font-[family-name:var(--font-mono)] text-[10px] text-accent/90">
                      {after ?? "No after snapshot."}
                    </pre>
                    <p className="text-[9px] text-muted-2">
                      IP {log.ip} · event {log.id}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {visible.length === 0 && (
          <div className="px-4 py-12 text-center">
            <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-muted-2" />
            <p className="text-sm font-medium text-foreground">No audit events match these filters</p>
            <p className="mt-1 text-xs text-muted-2">Try a different actor, entity, or search term.</p>
          </div>
        )}

        {filtered.length > visible.length && (
          <div className="border-t border-line p-3 text-center">
            <button type="button" onClick={() => setLimit((n) => n + PAGE)} className={btn.secondary}>
              Load {Math.min(PAGE, filtered.length - visible.length)} more events
            </button>
          </div>
        )}
      </Panel>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-2">
        <span className="flex items-center gap-1">
          <Lock className="h-3 w-3 text-brand" /> Append-only storage: the application has no update or delete path for audit events.
        </span>
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-3 w-3" /> Suitable for ISO 27001 evidence and internal investigations.
        </span>
      </div>
    </div>
  );
}
