export type RoleKey = "super_admin" | "head_of_it" | "manager";

export type Permission =
  | "asset:read"
  | "asset:write"
  | "asset:own"
  | "intake:write"
  | "custody:read"
  | "custody:write"
  | "custody:sign"
  | "repair:write"
  | "repair:request"
  | "license:read"
  | "license:write"
  | "audit:write"
  | "disposal:request"
  | "disposal:approve:it"
  | "disposal:approve:finance"
  | "report:read"
  | "auditlog:read"
  | "finance:view"
  | "finance:write"
  | "settings:write";

export type RoleDefinition = {
  key: RoleKey;
  label: string;
  short: string;
  description: string;
  scope: "global" | "site" | "self";
  permissions: Permission[];
  seedName: string;
  seedTitle: string;
};

const ALL_PERMISSIONS: Permission[] = [
  "asset:read",
  "asset:write",
  "asset:own",
  "intake:write",
  "custody:read",
  "custody:write",
  "custody:sign",
  "repair:write",
  "repair:request",
  "license:read",
  "license:write",
  "audit:write",
  "disposal:request",
  "disposal:approve:it",
  "disposal:approve:finance",
  "report:read",
  "auditlog:read",
  "finance:view",
  "finance:write",
  "settings:write",
];

/** Head of IT / IT Manager set: everything except self-scoped ownership and the finance side of dual disposal approval. */
const LEADERSHIP_PERMISSIONS: Permission[] = [
  "asset:read",
  "asset:write",
  "intake:write",
  "custody:read",
  "custody:write",
  "custody:sign",
  "repair:write",
  "repair:request",
  "license:read",
  "license:write",
  "audit:write",
  "disposal:request",
  "disposal:approve:it",
  "report:read",
  "auditlog:read",
  "finance:view",
  "finance:write",
  "settings:write",
];

export const ROLES: RoleDefinition[] = [
  {
    key: "super_admin",
    label: "Super Admin",
    short: "Super Admin",
    description: "Full control across every module, user administration, and both disposal approvals.",
    scope: "global",
    permissions: ALL_PERMISSIONS,
    seedName: "Super Admin",
    seedTitle: "Super Admin — full console",
  },
  {
    key: "head_of_it",
    label: "Head of IT",
    short: "Head of IT",
    description: "IT leadership accountable for the full estate, approvals, and executive reporting.",
    scope: "global",
    permissions: LEADERSHIP_PERMISSIONS,
    seedName: "Head of IT",
    seedTitle: "Head of IT",
  },
  {
    key: "manager",
    label: "IT Manager",
    short: "IT Manager",
    description: "Runs the asset estate day-to-day: registry, procurement, custody, audits, repairs, licences, and reporting.",
    scope: "global",
    permissions: LEADERSHIP_PERMISSIONS,
    seedName: "IT Manager",
    seedTitle: "IT Manager — full console",
  },
];

/**
 * Every role in this deployment can sign in — the backend user section only
 * ever assigns these three roles, so a created user always reflects on the
 * main sign-in page. Kept as a named list so sign-in policy lives in one place.
 */
export const SIGN_IN_ROLES: RoleKey[] = ["super_admin", "head_of_it", "manager"];

/** Roles that may be assigned when creating/editing users in the backend. */
export const ASSIGNABLE_ROLES: RoleKey[] = SIGN_IN_ROLES;

/** Hierarchy for user administration: higher can manage lower (or equal) accounts. */
const ROLE_RANK: Record<RoleKey, number> = {
  super_admin: 3,
  head_of_it: 2,
  manager: 1,
};

export function roleRank(key: string | undefined | null): number {
  return ROLE_RANK[(key ?? "") as RoleKey] ?? 0;
}

export const ROLE_MAP = new Map(ROLES.map((r) => [r.key, r]));

export function getRole(key: string | undefined | null): RoleDefinition {
  return ROLE_MAP.get((key ?? "") as RoleKey) ?? ROLE_MAP.get("manager") ?? ROLES[0];
}

export function can(roleKey: string | undefined | null, permission: Permission): boolean {
  return getRole(roleKey).permissions.includes(permission);
}

export function canAny(roleKey: string | undefined | null, permissions: Permission[]): boolean {
  const role = getRole(roleKey);
  return permissions.some((p) => role.permissions.includes(p));
}
