export const LIFECYCLE_STATES = [
  "Ordered",
  "In Stock",
  "Assigned",
  "Under Repair",
  "Missing/Lost",
  "Retired/Disposed",
] as const;

export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

export const STATUS_META: Record<
  string,
  { label: string; tone: "neutral" | "info" | "brand" | "warning" | "danger" | "muted"; dot: string }
> = {
  Ordered: { label: "Ordered", tone: "info", dot: "#4dabf7" },
  "In Stock": { label: "Available", tone: "neutral", dot: "#c7cdc9" },
  Assigned: { label: "Assigned", tone: "brand", dot: "#00E676" },
  "Under Repair": { label: "Under Repair", tone: "warning", dot: "#ffb020" },
  "Missing/Lost": { label: "Missing / Lost", tone: "danger", dot: "#ff5c5c" },
  "Retired/Disposed": { label: "Retired / Disposed", tone: "muted", dot: "#6b7370" },
};

export const CONDITION_META: Record<string, { tone: "brand" | "neutral" | "warning" | "danger" }> = {
  Excellent: { tone: "brand" },
  Good: { tone: "neutral" },
  Fair: { tone: "warning" },
  Poor: { tone: "danger" },
};

export const CATEGORY_KIND_LABEL: Record<string, string> = {
  END_USER: "End-User & Field Mobility",
  INFRASTRUCTURE: "Infrastructure, Network & Security",
  SOFTWARE: "Software & Digital Entitlements",
};

export const CURRENCIES: Record<string, { symbol: string; label: string }> = {
  NGN: { symbol: "₦", label: "Nigerian Naira" },
  USD: { symbol: "$", label: "US Dollar" },
  GHS: { symbol: "GH₵", label: "Ghanaian Cedi" },
  XOF: { symbol: "CFA", label: "West African CFA" },
};

export const COUNTRIES = [
  { code: "NG", name: "Nigeria", flag: "🇳🇬" },
  { code: "GH", name: "Ghana", flag: "🇬🇭" },
  { code: "CI", name: "Côte d'Ivoire", flag: "🇨🇮" },
];

export const PERMISSION_LABELS: Record<string, string> = {
  "asset:read": "View assets",
  "asset:write": "Create & edit assets",
  "asset:own": "View own assets",
  "intake:write": "PO intake & stock",
  "custody:read": "View custody",
  "custody:write": "Move custody",
  "custody:sign": "Sign handovers",
  "repair:write": "Manage repairs",
  "repair:request": "Report faults",
  "license:read": "View licenses",
  "license:write": "Manage licenses",
  "audit:write": "Run cycle counts",
  "disposal:request": "Request disposal",
  "disposal:approve:it": "Approve disposal (IT)",
  "disposal:approve:finance": "Approve disposal (Finance)",
  "report:read": "View reports",
  "auditlog:read": "View audit log",
  "finance:view": "View financial fields",
  "finance:write": "Edit financial fields",
  "settings:write": "Configure system",
};
