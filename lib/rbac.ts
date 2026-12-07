export type RoleKey =
  | "manager"
  | "head_of_it"
  | "engineer"
  | "site_lead"
  | "finance"
  | "custodian"
  | "auditor"
  | "external"
  | "intern"
  | "graduate_trainee";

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

const ALL_READ: Permission[] = [
  "asset:read",
  "custody:read",
  "license:read",
  "report:read",
  "auditlog:read",
];

export const ROLES: RoleDefinition[] = [
  {
    key: "manager",
    label: "IT Asset Manager / Head of IT",
    short: "IT Manager",
    description: "Full control across every module, approvals, and executive reporting.",
    scope: "global",
    permissions: [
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
    ],
    seedName: "Chidi Okonkwo",
    seedTitle: "Head of IT",
  },
  {
    key: "head_of_it",
    label: "Head of IT",
    short: "Head of IT",
    description: "IT leadership accountable for the full estate — same authority as IT Manager today.",
    scope: "global",
    permissions: [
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
    ],
    seedName: "Chidi Okonkwo",
    seedTitle: "Head of IT",
  },
  {
    key: "engineer",
    label: "IT Support & Field Engineer",
    short: "Field Engineer",
    description: "Register, move, repair, and audit assets in the field with QR scanning.",
    scope: "global",
    permissions: [
      "asset:read",
      "asset:write",
      "intake:write",
      "custody:read",
      "custody:write",
      "custody:sign",
      "repair:write",
      "repair:request",
      "license:read",
      "audit:write",
      "disposal:request",
      "report:read",
    ],
    seedName: "Amina Bello",
    seedTitle: "IT Support & Field Engineer",
  },
  {
    key: "site_lead",
    label: "Site / Facility Lead",
    short: "Site Lead",
    description: "Site-scoped inventory, quarterly cycle counts, and fault flagging.",
    scope: "site",
    permissions: [
      "asset:read",
      "asset:own",
      "custody:read",
      "repair:request",
      "audit:write",
      "report:read",
    ],
    seedName: "Tunde Adeyemi",
    seedTitle: "Facility Lead — Ikoyi HQ",
  },
  {
    key: "finance",
    label: "Procurement & Finance Officer",
    short: "Procurement / Finance",
    description: "PO placeholders, cost and contract data, TCO and depreciation.",
    scope: "global",
    permissions: [
      "asset:read",
      "intake:write",
      "custody:read",
      "license:read",
      "disposal:approve:finance",
      "report:read",
      "auditlog:read",
      "finance:view",
      "finance:write",
    ],
    seedName: "Grace Mensah",
    seedTitle: "Procurement & Finance Officer",
  },
  {
    key: "custodian",
    label: "Standard Employee (Custodian)",
    short: "Employee",
    description: "View assigned devices, confirm handovers, report loss or repair.",
    scope: "self",
    permissions: ["asset:read", "asset:own", "custody:read", "custody:sign", "repair:request"],
    seedName: "Emeka Nwosu",
    seedTitle: "Facilities Coordinator",
  },
  {
    key: "auditor",
    label: "Internal / ISO Compliance Auditor",
    short: "Compliance Auditor",
    description: "Read-only chain-of-custody, immutable logs, and compliance reports.",
    scope: "global",
    permissions: [...ALL_READ],
    seedName: "Fatima Yusuf",
    seedTitle: "ISO Compliance Auditor",
  },
  {
    key: "external",
    label: "External Contractor / Vendor",
    short: "External",
    description: "Track only the equipment assigned to you and request service.",
    scope: "self",
    permissions: ["asset:read", "asset:own", "custody:read", "custody:sign", "repair:request"],
    seedName: "Daniel Osei",
    seedTitle: "Facilities Contractor — PrimeServe",
  },
  {
    key: "intern",
    label: "Intern",
    short: "Intern",
    description: "Supervised junior support identity — basics only, no sign-in under the leadership-only policy.",
    scope: "self",
    permissions: ["asset:read", "asset:own", "custody:sign", "repair:request"],
    seedName: "Tobi Bakare",
    seedTitle: "IT Intern",
  },
  {
    key: "graduate_trainee",
    label: "Graduate Trainee",
    short: "Graduate Trainee",
    description: "Supervised junior professional — assists audits and handovers, no sign-in under the leadership-only policy.",
    scope: "self",
    permissions: [
      "asset:read",
      "asset:own",
      "custody:read",
      "custody:sign",
      "repair:request",
      "audit:write",
    ],
    seedName: "Zainab Sule",
    seedTitle: "Graduate Trainee — IT",
  },
];

/**
 * Roles allowed to sign in to the web console. This deployment is scoped to
 * IT leadership; every other role exists as an assignable workforce identity
 * (custodians, support staff) but cannot authenticate. Widening sign-in later
 * is a one-line change here — permissions for the other roles are already
 * defined above.
 */
export const SIGN_IN_ROLES: RoleKey[] = ["manager", "head_of_it"];

export const ROLE_MAP = new Map(ROLES.map((r) => [r.key, r]));

export function getRole(key: string | undefined | null): RoleDefinition {
  return ROLE_MAP.get((key ?? "") as RoleKey) ?? ROLE_MAP.get("engineer") ?? ROLES[0];
}

export function can(roleKey: string | undefined | null, permission: Permission): boolean {
  return getRole(roleKey).permissions.includes(permission);
}

export function canAny(roleKey: string | undefined | null, permissions: Permission[]): boolean {
  const role = getRole(roleKey);
  return permissions.some((p) => role.permissions.includes(p));
}
