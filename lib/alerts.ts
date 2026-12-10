import type { RoleKey } from "./rbac";
import { STATUS_META } from "./constants";
import { checkAsset, buildDuplicateSerialMap, type AssetQualityInput } from "./asset-quality";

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
  /** When this alert became relevant (activity time / window-entry time). Primary sort key, newest first. */
  sortAt: string;
  daysUntil: number | null;
};

export type AlertAsset = AssetQualityInput & {
  name: string;
  categoryKind: string;
  siteName: string | null;
  updatedAt?: Date | string | null;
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
    holderName?: string | null;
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

/**
 * Audit actions whose home is a module page rather than the asset profile.
 * Custody rows carry an assetId, but sending readers into the asset record
 * hides the handover context — they belong on the Custody & Handover page.
 */
const ACTION_HREFS: Record<string, string> = {
  HANDOVER_CREATED: "/custody",
  CUSTODY_SIGNED: "/custody",
  RETURNED: "/custody",
};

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

function toIso(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  return v instanceof Date ? v.toISOString() : String(v);
}

export function buildAlerts(input: AlertsInput, viewer: AlertViewer): AlertItem[] {
  const now = Date.now();
  const alerts: AlertItem[] = [];
  const push = (alert: Omit<AlertItem, "sortAt"> & { sortAt?: string }) => {
    if (!alert.roles.includes(viewer.role)) return;
    alerts.push({ ...alert, sortAt: alert.sortAt ?? alert.timestamp ?? new Date(0).toISOString() });
  };

  // ---- Warranty & licence renewals (time-based) ----------------------------
  for (const asset of input.assets) {
    if (asset.assetType === "HARDWARE" && asset.warrantyExpiry) {
      const d = daysUntil(asset.warrantyExpiry, now);
      if (d !== null && d < 20) {
        const expired = d < 0;
        push({
          id: `warranty:${asset.id}:${expired ? "expired" : d < 10 ? "10" : "20"}`,
          severity: expired || d < 10 ? "critical" : "warning",
          group: "Warranty & renewals",
          icon: "calendar",
          title: expired
            ? `Warranty expired ${-d}d ago`
            : `Warranty expires in ${d} day${d === 1 ? "" : "s"}`,
          detail: `${asset.name} (${asset.tag})${asset.siteName ? ` · ${asset.siteName}` : ""}`,
          href: `/assets/${asset.id}`,
          roles: ALL_ROLES,
          actionableBy: ALL_ROLES,
          sortAt: new Date(
            new Date(asset.warrantyExpiry).getTime() - (expired ? 0 : d < 10 ? 10 : 20) * DAY,
          ).toISOString(),
          timestamp: asset.warrantyExpiry instanceof Date ? asset.warrantyExpiry.toISOString() : String(asset.warrantyExpiry),
          daysUntil: d,
        });
      }
    }

    if (asset.assetType === "SOFTWARE") {
      const label = `${asset.name}${asset.siteName ? ` · ${asset.siteName}` : ""}`;
      const d = daysUntil(asset.renewalDate, now);
      if (d !== null && d < 20) {
        const expired = d < 0;
        push({
          id: `renewal:${asset.id}:${expired ? "expired" : d < 10 ? "10" : "20"}`,
          severity: expired || d < 10 ? "critical" : "warning",
          group: "Warranty & renewals",
          icon: "key",
          title: expired ? `Licence renewal overdue ${-d}d` : `Licence renews in ${d} day${d === 1 ? "" : "s"}`,
          detail: label,
          href: "/licenses",
          roles: ALL_ROLES,
          actionableBy: ALL_ROLES,
          sortAt: new Date(
            new Date(asset.renewalDate as unknown as string).getTime() - (expired ? 0 : d < 10 ? 10 : 20) * DAY,
          ).toISOString(),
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
        sortAt: toIso(asset.updatedAt) ?? undefined,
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
        sortAt: toIso(asset.updatedAt) ?? undefined,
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
      detail: `${custody.asset?.name ?? "Asset"} (${custody.asset?.tag ?? "—"}) → ${custody.toUser?.name ?? custody.holderName ?? "custodian"}`,
      href: "/custody",
      roles: ALL_ROLES,
      actionableBy: ALL_ROLES,
      timestamp: custody.createdAt.toISOString(),
      daysUntil: null,
    });
  }

  for (const disposal of input.pendingDisposals) {
    const awaitingSignature = disposal.status !== "PENDING";
    push({
      id: `disposal:${disposal.id}:${disposal.status}`,
      severity: awaitingSignature ? "warning" : "info",
      group: "Approvals",
      icon: "trash",
      title: awaitingSignature
        ? "Disposal approved — awaiting signature"
        : "Disposal awaiting Head of IT approval",
      detail: `${disposal.asset?.name ?? "Asset"} (${disposal.asset?.tag ?? "—"})`,
      href: "/disposal",
      roles: ALL_ROLES,
      actionableBy: ["head_of_it"],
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
      sortAt: new Date(repair.createdAt.getTime() + 7 * DAY).toISOString(),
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

  const missingAssets = input.assets.filter((a) => a.status === "Missing/Lost");
  const missingCount = missingAssets.length;
  if (missingCount > 0) {
    const missingSortAt = missingAssets.reduce<string | null>((max, a) => {
      const iso = toIso(a.updatedAt);
      return iso && (!max || iso > max) ? iso : max;
    }, null);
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
      sortAt: missingSortAt ?? undefined,
      timestamp: null,
      daysUntil: null,
    });
  }

  const awaitingIntakeAssets = input.assets.filter((a) => {
    if (a.status !== "Ordered" || !a.purchaseDate) return false;
    const t = a.purchaseDate instanceof Date ? a.purchaseDate.getTime() : new Date(a.purchaseDate).getTime();
    return now - t > 14 * DAY;
  });
  const awaitingIntake = awaitingIntakeAssets.length;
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
      sortAt: new Date(
        Math.max(
          ...awaitingIntakeAssets.map(
            (a) => new Date(a.purchaseDate as unknown as string).getTime() + 14 * DAY,
          ),
        ),
      ).toISOString(),
      timestamp: null,
      daysUntil: null,
    });
  }

  const dupMap = buildDuplicateSerialMap(input.assets);
  for (const asset of input.assets) {
    for (const issue of checkAsset(asset, input.assets, dupMap)) {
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
        sortAt: toIso(asset.updatedAt) ?? undefined,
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
      DISPOSAL_IT_APPROVED: { title: "Disposal approved by Head of IT — awaiting signature", group: "Approvals", icon: "trash", severity: "warning", href: "/disposal" },
      DISPOSAL_APPROVED: { title: "Disposal approved by Head of IT — awaiting signature", group: "Approvals", icon: "trash", severity: "warning", href: "/disposal" },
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
      detail: detailParts.length ? detailParts.join(" · ").replaceAll("In Stock", "Available") : `${log.entityType} · by ${log.actorName}`,
      href: ACTION_HREFS[log.action] ?? (log.assetId ? `/assets/${log.assetId}` : mapped.href),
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
      sortAt: new Date(connector.lastSyncAt.getTime() + 7 * DAY).toISOString(),
      timestamp: connector.lastSyncAt.toISOString(),
      daysUntil: null,
    });
  }

  // Latest first: sort by when each alert became relevant (activity time or
  // threshold-entry time), newest at the top. Severity is only a tie-break.
  // Group sections in the UI follow first appearance, so groups with the
  // newest items surface first too.
  const sevRank: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => {
    const byTime = new Date(b.sortAt).getTime() - new Date(a.sortAt).getTime();
    if (byTime !== 0) return byTime;
    const bySev = sevRank[a.severity] - sevRank[b.severity];
    if (bySev !== 0) return bySev;
    if (a.daysUntil !== null && b.daysUntil !== null) return a.daysUntil - b.daysUntil;
    return 0;
  });

  return alerts;
}

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  icon: string;
  tone: "brand" | "warning" | "neutral" | "danger";
  timestamp: Date;
};

const ACTIVITY_TITLES: Record<string, { title: string; icon: string; tone: ActivityItem["tone"] }> = {
  CREATED: { title: "Asset created successfully", icon: "plus", tone: "brand" },
  ASSET_UPDATED: { title: "Asset information corrected", icon: "pencil", tone: "neutral" },
  STATUS_CHANGED: { title: "Asset status changed", icon: "refresh", tone: "neutral" },
  HANDOVER_CREATED: { title: "Custody handover started", icon: "handshake", tone: "neutral" },
  CUSTODY_SIGNED: { title: "Custody signed successfully", icon: "handshake", tone: "brand" },
  RETURNED: { title: "Asset returned to stock", icon: "check", tone: "brand" },
  REPAIR_OPENED: { title: "Repair ticket opened", icon: "wrench", tone: "warning" },
  REPAIR_RESOLVED: { title: "Repair resolved successfully", icon: "check", tone: "brand" },
  LOANER_CHECKED_OUT: { title: "Loaner issued", icon: "wrench", tone: "neutral" },
  LOANER_RETURNED: { title: "Loaner returned successfully", icon: "check", tone: "brand" },
  DISPOSAL_REQUESTED: { title: "Disposal requested", icon: "trash", tone: "warning" },
  DISPOSAL_IT_APPROVED: { title: "Disposal approved by Head of IT", icon: "trash", tone: "neutral" },
  DISPOSAL_APPROVED: { title: "Disposal approved by Head of IT", icon: "trash", tone: "neutral" },
  DISPOSAL_COMPLETED: { title: "Disposal completed — signed", icon: "check", tone: "brand" },
  APPROVAL: { title: "Disposal approval granted", icon: "trash", tone: "neutral" },
  PO_CREATED: { title: "Purchase order created", icon: "package", tone: "neutral" },
  STOCK_RECEIVED: { title: "Stock received successfully", icon: "package", tone: "brand" },
  SEAT_ASSIGNED: { title: "Licence seat assigned", icon: "key", tone: "neutral" },
  SEAT_RECLAIMED: { title: "Licence seat reclaimed", icon: "key", tone: "neutral" },
  CYCLE_COUNT_CREATED: { title: "Cycle count created", icon: "clipboard", tone: "neutral" },
  CYCLE_COUNT_STARTED: { title: "Cycle count started", icon: "clipboard", tone: "neutral" },
  CYCLE_COUNT_COMPLETED: { title: "Cycle count completed", icon: "check", tone: "brand" },
  VARIANCE_RESOLVED: { title: "Audit variance resolved", icon: "check", tone: "brand" },
  USER_CREATED: { title: "User account created", icon: "shield", tone: "neutral" },
  USER_UPDATED: { title: "User account updated", icon: "shield", tone: "neutral" },
  PASSWORD_RESET: { title: "Password reset", icon: "shield", tone: "warning" },
  USER_ACTIVATED: { title: "User account reactivated", icon: "shield", tone: "brand" },
  USER_DEACTIVATED: { title: "User account deactivated", icon: "shield", tone: "warning" },
  LOGIN_FAILED: { title: "Failed sign-in attempt", icon: "shield", tone: "warning" },
  LOGIN_BLOCKED_ROLE: { title: "Sign-in blocked by role policy", icon: "shield", tone: "warning" },
  ONBOARDING_ITEM_UPDATED: { title: "Onboarding checklist updated", icon: "check", tone: "neutral" },
  DEVICE_RETURNED: { title: "Device returned successfully", icon: "check", tone: "brand" },
  OFFBOARDING_CLEARED: { title: "Offboarding cleared successfully", icon: "check", tone: "brand" },
  CATEGORY_UPDATED: { title: "Asset category updated", icon: "settings", tone: "neutral" },
  CONNECTOR_STATUS_CHANGED: { title: "Integration connector changed", icon: "settings", tone: "neutral" },
};

const ACTIVITY_HREFS: Record<string, string> = {
  User: "/api-docs#users",
  DisposalRequest: "/disposal",
  PurchaseOrder: "/intake",
  CycleCount: "/audits",
  CustodyRecord: "/custody",
  RepairTicket: "/repairs",
  LicenseAssignment: "/licenses",
  SoftwareLicense: "/licenses",
  OnboardingTask: "/onboarding",
  OffboardingCase: "/onboarding",
  Asset: "/assets",
};

/**
 * Humanized "what happened on the web" feed for the dashboard, newest first.
 * CSV imports (one audit row per asset) collapse into a single item.
 * Security events follow the same visibility rule as alerts: Super Admin and
 * Head of IT see all; IT Manager sees only events on their own account.
 */
export function buildActivityFeed(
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
  }>,
  viewer: AlertViewer,
  limit = 30,
): ActivityItem[] {
  const items: ActivityItem[] = [];
  const importGroups = new Map<string, { count: number; actorName: string; latest: Date }>();
  const importItems = new Map<string, ActivityItem>();
  const securityActions = new Set([
    "USER_CREATED",
    "USER_UPDATED",
    "PASSWORD_RESET",
    "USER_ACTIVATED",
    "USER_DEACTIVATED",
    "LOGIN_FAILED",
    "LOGIN_BLOCKED_ROLE",
  ]);

  for (const log of logs) {
    if (log.action === "IMPORTED") {
      const day = log.createdAt.toISOString().slice(0, 10);
      const key = `${log.actorId ?? log.actorName}:${day}`;
      const existing = importGroups.get(key);
      if (existing) {
        existing.count += 1;
        if (log.createdAt > existing.latest) existing.latest = log.createdAt;
      } else {
        importGroups.set(key, { count: 1, actorName: log.actorName, latest: log.createdAt });
        const item: ActivityItem = {
          id: `import:${key}`,
          title: "CSV import completed successfully",
          detail: `1 asset registered by ${log.actorName}`,
          href: "/assets",
          icon: "upload",
          tone: "brand",
          timestamp: log.createdAt,
        };
        importItems.set(key, item);
        items.push(item);
      }
      continue;
    }

    if (securityActions.has(log.action)) {
      const ownAccount = log.entityId === viewer.userId;
      const privileged = viewer.role === "super_admin" || viewer.role === "head_of_it";
      if (!ownAccount && !privileged) continue;
    }

    const mapped = ACTIVITY_TITLES[log.action];
    const after = parseAfter(log.afterJson);
    const title =
      mapped?.title ??
      log.action
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    const detailParts = [
      str(after.tag),
      str(after.name) ?? str(after.email) ?? str(after.detail),
      str(after.status) && log.action === "STATUS_CHANGED"
        ? `→ ${STATUS_META[str(after.status) ?? ""]?.label ?? after.status}`
        : null,
      `by ${log.actorName}`,
    ].filter(Boolean);
    items.push({
      id: `log:${log.id}`,
      title,
      detail: detailParts.join(" · ").replaceAll("In Stock", "Available"),
      href:
        ACTION_HREFS[log.action] ??
        (log.assetId
          ? `/assets/${log.assetId}`
          : (ACTIVITY_HREFS[log.entityType] ?? "/audit-log")),
      icon: mapped?.icon ?? "activity",
      tone: mapped?.tone ?? "neutral",
      timestamp: log.createdAt,
    });
  }

  // Refresh grouped-import counts now that all rows have been seen.
  for (const [key, item] of importItems) {
    const group = importGroups.get(key);
    if (!group) continue;
    item.timestamp = group.latest;
    if (group.count > 1) {
      item.detail = `${group.count} assets registered by ${group.actorName}`;
    }
  }

  items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  return items.slice(0, limit);
}

