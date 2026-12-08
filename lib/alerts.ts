import type { RoleKey } from "./rbac";
import { checkAsset, type AssetQualityInput } from "./asset-quality";

/**
 * Dashboard alerts builder. Pure function: given the dashboard's already
 * fetched rows plus the signed-in viewer, it produces a severity-sorted,
 * role-aware list of alerts for the Alerts Center (/dashboard#alerts).
 * Nothing is persisted — alerts recompute fresh on every dashboard load, so
 * they can never go stale.
 */

export type AlertSeverity = "critical" | "warning" | "info";

export type AlertItem = {
  id: string;
  severity: AlertSeverity;
  group: string;
  icon: string;
  title: string;
  detail: string;
  href: string;
  /** Roles that can see this alert. */
  roles: RoleKey[];
  /** Roles for whom this alert is actionable ("Action needed by me" filter). */
  actionableBy: RoleKey[];
  timestamp: string | null;
  daysUntil: number | null;
};

export type AlertAsset = AssetQualityInput & {
  name: string;
  categoryKind: string;
  siteName: string | null;
};

export type AlertsInput = {
  assets: AlertAsset[];
  logs: Array<{
    id: string;
    entityType: string;
    entityId: string;
    action: string;
    actorId: string | null;
    actorName: string;
    assetId: string | null;
    afterJson: string | null;
    createdAt: Date;
  }>;
  pendingDisposals: Array<{
    id: string;
    status: string;
    createdAt: Date;
    asset: { tag: string; name: string } | null;
  }>;
  pendingCustody: Array<{
    id: string;
    createdAt: Date;
    asset: { tag: string; name: string } | null;
    toUser: { name: string } | null;
  }>;
  overdueLoaners: Array<{
    id: string;
    dueDate: Date;
    asset: { tag: string; name: string } | null;
    custodian: { name: string } | null;
  }>;
  openRepairs: Array<{
    id: string;
    ticketNo: string;
    createdAt: Date;
    asset: { tag: string; name: string } | null;
  }>;
  openVariances: Array<{
    id: string;
    type: string;
    createdAt: Date;
    asset: { tag: string; name: string } | null;
  }>;
  connectors: Array<{ key: string; name: string; status: string; lastSyncAt: Date | null }>;
};

export type AlertViewer = { role: RoleKey; userId: string };

const ALL_ROLES: RoleKey[] = ["super_admin", "head_of_it", "manager"];
const DAY = 86400000;

export const ALERT_GROUPS = [
  "Approvals",
  "Warranty & renewals",
  "Asset activity",
  "Repairs & loaners",
  "Compliance & data quality",
  "Security & system",
] as const;

function daysUntil(date: Date | string | null | undefined, now: number): number | null {
  if (!date) return null;
  const t = date instanceof Date ? date.getTime() : new Date(date).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((t - now) / DAY);
}

function parseAfter(json: string | null): Record<string, unknown> {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function str(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

export function buildAlerts(input: AlertsInput, viewer: AlertViewer): AlertItem[] {
  const now = Date.now();
  const alerts: AlertItem[] = [];
  const push = (alert: AlertItem) => {
    if (alert.roles.includes(viewer.role)) alerts.push(alert);
  };

  // ---- Warranty & licence renewals (time-based) ----------------------------
  for (const asset of input.assets) {
    if (asset.assetType === "HARDWARE" && asset.warrantyExpiry) {
      const d = daysUntil(asset.warrantyExpiry, now);
      if (d !== null && d <= 90) {
        const expired = d < 0;
        push({
          id: `warranty:${asset.id}:${expired ? "expired" : d <= 30 ? "30" : "90"}`,
          severity: expired || d <= 30 ? "critical" : "warning",
          group: "Warranty & renewals",
          icon: "calendar",
          title: expired
            ? `Warranty expired ${-d}d ago`
            : `Warranty expires in ${d} day${d === 1 ? "" : "s"}`,
          detail: `${asset.name} (${asset.tag})${asset.siteName ? ` · ${asset.siteName}` : ""}`,
          href: `/assets/${asset.id}`,
          roles: ALL_ROLES,
          actionableBy: ALL_ROLES,
          timestamp: asset.warrantyExpiry instanceof Date ? asset.warrantyExpiry.toISOString() : String(asset.warrantyExpiry),
          daysUntil: d,
        });
      }
    }

    if (asset.assetType === "SOFTWARE") {
      const label = `${asset.name}${asset.siteName ? ` · ${asset.siteName}` : ""}`;
      const d = daysUntil(asset.renewalDate, now);
      if (d !== null && d <= 90) {
        const expired = d < 0;
        push({
          id: `renewal:${asset.id}:${expired ? "expired" : d <= 30 ? "30" : "90"}`,
          severity: expired || d <= 30 ? "critical" : "warning",
          group: "Warranty & renewals",
          icon: "key",
          title: expired ? `Licence renewal overdue ${-d}d` : `Licence renews in ${d} day${d === 1 ? "" : "s"}`,
          detail: label,
          href: "/licenses",
          roles: ALL_ROLES,
          actionableBy: ALL_ROLES,
          timestamp: asset.renewalDate instanceof Date ? asset.renewalDate.toISOString() : String(asset.renewalDate),
          daysUntil: d,
        });
      }
    }
  }

  // Licence seat pressure (needs assignedSeats — read opportunistically)
  for (const asset of input.assets as Array<AlertAsset & { assignedSeats?: number | null }>) {
    if (asset.assetType !== "SOFTWARE" || !asset.seats) continue;
    const assigned = asset.assignedSeats ?? 0;
    if (assigned >= asset.seats) {
      push({
        id: `seats-exhausted:${asset.id}`,
        severity: "critical",
        group: "Warranty & renewals",
        icon: "key",
        title: "Licence seats exhausted",
        detail: `${asset.name} — ${assigned}/${asset.seats} seats assigned`,
        href: "/licenses",
        roles: ALL_ROLES,
        actionableBy: ALL_ROLES,
        timestamp: null,
        daysUntil: null,
      });
    } else if (assigned / asset.seats >= 0.9) {
      push({
        id: `seats-pressure:${asset.id}`,
        severity: "warning",
        group: "Warranty & renewals",
        icon: "key",
        title: "Licence seats almost full (90%+)",
        detail: `${asset.name} — ${assigned}/${asset.seats} seats assigned`,
        href: "/licenses",
        roles: ALL_ROLES,
        actionableBy: ALL_ROLES,
        timestamp: null,
        daysUntil: null,
      });
    }
  }

  // ---- Approvals queue ------------------------------------------------------
  for (const custody of input.pendingCustody) {
    const ageDays = Math.max(0, Math.floor((now - custody.createdAt.getTime()) / DAY));
    push({
      id: `custody-pending:${custody.id}`,
      severity: ageDays > 2 ? "warning" : "info",
      group: "Approvals",
      icon: "handshake",
      title: ageDays > 2 ? `Custody signature pending ${ageDays}d` : "Custody signature pending",
      detail: `${custody.asset?.name ?? "Asset"} (${custody.asset?.tag ?? "—"}) → ${custody.toUser?.name ?? "custodian"}`,
      href: "/custody",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: custody.createdAt.toISOString(),
      daysUntil: null,
    });
  }

  for (const disposal of input.pendingDisposals) {
    const awaitingFinance = disposal.status === "IT_APPROVED";
    push({
      id: `disposal:${disposal.id}:${disposal.status}`,
      severity: awaitingFinance ? "warning" : "info",
      group: "Approvals",
      icon: "trash",
      title: awaitingFinance
        ? "Disposal awaiting Finance approval"
        : "Disposal awaiting IT approval",
      detail: `${disposal.asset?.name ?? "Asset"} (${disposal.asset?.tag ?? "—"})`,
      href: "/disposal",
      roles: ALL_ROLES,
      actionableBy: awaitingFinance ? ["super_admin"] : ALL_ROLES,
      timestamp: disposal.createdAt.toISOString(),
      daysUntil: null,
    });
  }

  // ---- Repairs & loaners -----------------------------------------------------
  for (const repair of input.openRepairs) {
    const ageDays = Math.floor((now - repair.createdAt.getTime()) / DAY);
    if (ageDays < 7) continue;
    push({
      id: `repair-aging:${repair.id}`,
      severity: "warning",
      group: "Repairs & loaners",
      icon: "wrench",
      title: `Repair open ${ageDays}d — ${repair.ticketNo}`,
      detail: `${repair.asset?.name ?? "Asset"} (${repair.asset?.tag ?? "—"})`,
      href: "/repairs",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: repair.createdAt.toISOString(),
      daysUntil: null,
    });
  }

  for (const loaner of input.overdueLoaners) {
    const overdueDays = Math.max(0, Math.floor((now - loaner.dueDate.getTime()) / DAY));
    push({
      id: `loaner-overdue:${loaner.id}`,
      severity: overdueDays > 7 ? "critical" : "warning",
      group: "Repairs & loaners",
      icon: "wrench",
      title: `Loaner overdue ${overdueDays}d`,
      detail: `${loaner.asset?.name ?? "Asset"} (${loaner.asset?.tag ?? "—"}) with ${loaner.custodian?.name ?? "custodian"}`,
      href: "/repairs",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: loaner.dueDate.toISOString(),
      daysUntil: -overdueDays,
    });
  }

  // ---- Compliance & data quality --------------------------------------------
  for (const variance of input.openVariances) {
    push({
      id: `variance:${variance.id}`,
      severity: "warning",
      group: "Compliance & data quality",
      icon: "clipboard",
      title: `Unresolved variance — ${variance.type}`,
      detail: `${variance.asset?.name ?? "Asset"} (${variance.asset?.tag ?? "—"})`,
      href: "/audits",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: variance.createdAt.toISOString(),
      daysUntil: null,
    });
  }

  const missingCount = input.assets.filter((a) => a.status === "Missing/Lost").length;
  if (missingCount > 0) {
    push({
      id: "missing-lost:all",
      severity: "critical",
      group: "Compliance & data quality",
      icon: "alert",
      title: `${missingCount} asset${missingCount === 1 ? "" : "s"} Missing/Lost`,
      detail: "Resolve through cycle counts or asset profiles",
      href: "/assets",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: null,
      daysUntil: null,
    });
  }

  const awaitingIntake = input.assets.filter((a) => {
    if (a.status !== "Ordered" || !a.purchaseDate) return false;
    const t = a.purchaseDate instanceof Date ? a.purchaseDate.getTime() : new Date(a.purchaseDate).getTime();
    return now - t > 14 * DAY;
  }).length;
  if (awaitingIntake > 0) {
    push({
      id: "intake-awaiting:all",
      severity: "warning",
      group: "Compliance & data quality",
      icon: "package",
      title: `${awaitingIntake} ordered asset${awaitingIntake === 1 ? "" : "s"} awaiting intake >14d`,
      detail: "Received stock not yet booked into the registry",
      href: "/assets",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: null,
      daysUntil: null,
    });
  }

  for (const asset of input.assets) {
    for (const issue of checkAsset(asset, input.assets)) {
      push({
        id: `dq:${asset.id}:${issue}`,
        severity: "warning",
        group: "Compliance & data quality",
        icon: "database",
        title: issue,
        detail: `${asset.name} (${asset.tag})`,
        href: `/assets/${asset.id}`,
        roles: ALL_ROLES,
        actionableBy: ALL_ROLES,
        timestamp: null,
        daysUntil: null,
      });
    }
  }

  // ---- Activity from the audit trail (last 7 days, fed in by the caller) -----
  const importGroups = new Map<string, { count: number; actorName: string; latest: Date }>();
  for (const log of input.logs) {
    const after = parseAfter(log.afterJson);
    const ts = log.createdAt.toISOString();
    const base = {
      timestamp: ts,
      daysUntil: null,
    } as const;

    if (log.action === "IMPORTED") {
      const day = ts.slice(0, 10);
      const key = `${log.actorId ?? log.actorName}:${day}`;
      const existing = importGroups.get(key);
      if (existing) {
        existing.count += 1;
        if (log.createdAt > existing.latest) existing.latest = log.createdAt;
      } else {
        importGroups.set(key, { count: 1, actorName: log.actorName, latest: log.createdAt });
      }
      continue;
    }

    const securityActions = new Set([
      "USER_CREATED",
      "USER_UPDATED",
      "PASSWORD_RESET",
      "USER_ACTIVATED",
      "USER_DEACTIVATED",
      "LOGIN_FAILED",
      "LOGIN_BLOCKED_ROLE",
    ]);
    if (securityActions.has(log.action)) {
      const ownAccount = log.entityId === viewer.userId;
      const roles: RoleKey[] = ownAccount ? ALL_ROLES : ["super_admin", "head_of_it"];
      const titles: Record<string, string> = {
        USER_CREATED: "User account created",
        USER_UPDATED: "User account updated",
        PASSWORD_RESET: "Password reset",
        USER_ACTIVATED: "User account reactivated",
        USER_DEACTIVATED: "User account deactivated",
        LOGIN_FAILED: "Failed sign-in attempt",
        LOGIN_BLOCKED_ROLE: "Sign-in blocked by role policy",
      };
      push({
        id: `log:${log.id}`,
        severity:
          log.action === "LOGIN_FAILED" || log.action === "USER_DEACTIVATED" ? "warning" : "info",
        group: "Security & system",
        icon: "shield",
        title: titles[log.action] ?? log.action,
        detail: `${str(after.email) ?? log.actorName} · by ${log.actorName}`,
        href: "/audit-log",
        roles,
        actionableBy: ["super_admin"],
        ...base,
      });
      continue;
    }

    const activity: Record<string, { title: string; group: string; icon: string; severity: AlertSeverity; href: string }> = {
      CREATED: { title: "New asset registered", group: "Asset activity", icon: "plus", severity: "info", href: "/assets" },
      ASSET_UPDATED: { title: "Asset information corrected", group: "Asset activity", icon: "pencil", severity: "info", href: "/assets" },
      STATUS_CHANGED: { title: "Asset status changed", group: "Asset activity", icon: "refresh", severity: "info", href: "/assets" },
      CUSTODY_SIGNED: { title: "Custody handover signed", group: "Asset activity", icon: "handshake", severity: "info", href: "/custody" },
      HANDOVER_CREATED: { title: "Custody handover started", group: "Asset activity", icon: "handshake", severity: "info", href: "/custody" },
      REPAIR_OPENED: { title: "Repair ticket opened", group: "Repairs & loaners", icon: "wrench", severity: "warning", href: "/repairs" },
      REPAIR_RESOLVED: { title: "Repair resolved", group: "Repairs & loaners", icon: "check", severity: "info", href: "/repairs" },
      DISPOSAL_REQUESTED: { title: "Disposal requested", group: "Approvals", icon: "trash", severity: "warning", href: "/disposal" },
      DISPOSAL_IT_APPROVED: { title: "Disposal IT-approved — awaiting Finance", group: "Approvals", icon: "trash", severity: "warning", href: "/disposal" },
      DISPOSAL_COMPLETED: { title: "Disposal completed with certificate", group: "Compliance & data quality", icon: "check", severity: "info", href: "/disposal" },
      PO_CREATED: { title: "Purchase order created", group: "Asset activity", icon: "package", severity: "info", href: "/intake" },
      STOCK_RECEIVED: { title: "Stock received into registry", group: "Asset activity", icon: "package", severity: "info", href: "/intake" },
      CYCLE_COUNT_COMPLETED: { title: "Cycle count completed", group: "Compliance & data quality", icon: "clipboard", severity: "info", href: "/audits" },
      CONNECTOR_STATUS_CHANGED: { title: "Integration connector changed", group: "Security & system", icon: "settings", severity: "info", href: "/settings" },
      OFFBOARDING_CLEARED: { title: "Offboarding cleared", group: "Compliance & data quality", icon: "check", severity: "info", href: "/onboarding" },
    };
    const mapped = activity[log.action];
    if (!mapped) continue;
    if (log.action === "CREATED" && log.entityType !== "Asset") continue;

    const tag = str(after.tag);
    const name = str(after.name) ?? str(after.detail);
    const detailParts = [tag, name].filter(Boolean);
    push({
      id: `log:${log.id}`,
      severity: mapped.severity,
      group: mapped.group,
      icon: mapped.icon,
      title: mapped.title,
      detail: detailParts.length ? detailParts.join(" · ") : `${log.entityType} · by ${log.actorName}`,
      href: log.assetId ? `/assets/${log.assetId}` : mapped.href,
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      ...base,
    });
  }

  for (const [key, group] of importGroups) {
    push({
      id: `import:${key}`,
      severity: "info",
      group: "Asset activity",
      icon: "upload",
      title: `CSV import registered ${group.count} asset${group.count === 1 ? "" : "s"}`,
      detail: `by ${group.actorName}`,
      href: "/assets",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: group.latest.toISOString(),
      daysUntil: null,
    });
  }

  // ---- System: stale connector sync -------------------------------------------
  for (const connector of input.connectors) {
    if (connector.status !== "ACTIVE" || !connector.lastSyncAt) continue;
    const days = Math.floor((now - connector.lastSyncAt.getTime()) / DAY);
    if (days <= 7) continue;
    push({
      id: `connector-stale:${connector.key}`,
      severity: "warning",
      group: "Security & system",
      icon: "settings",
      title: `${connector.name} sync stale (${days}d)`,
      detail: "Last successful sync may need attention",
      href: "/settings",
      roles: ["super_admin", "head_of_it"],
      actionableBy: ["super_admin"],
      timestamp: connector.lastSyncAt.toISOString(),
      daysUntil: null,
    });
  }

  const sevRank: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => {
    const bySev = sevRank[a.severity] - sevRank[b.severity];
    if (bySev !== 0) return bySev;
    if (a.daysUntil !== null && b.daysUntil !== null) return a.daysUntil - b.daysUntil;
    const at = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const bt = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return bt - at;
  });

  return alerts;
}
