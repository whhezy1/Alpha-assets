import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronDown,
  ClipboardCheck,
  Command,
  GraduationCap,
  Handshake,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wrench,
} from "lucide-react";
import { requireSession } from "@/lib/guard";
import { ROLES } from "@/lib/rbac";
import {
  Badge,
  KeyHint,
  PageHeader,
  Panel,
  SectionTitle,
  btn,
  cn,
} from "@/components/ui";

export const dynamic = "force-dynamic";

const QUICK_START = [
  {
    icon: KeyRound,
    title: "Sign in",
    body: "Use your work email and password. Accounts are created and managed in the backend showcase.",
  },
  {
    icon: LayoutDashboard,
    title: "Start at the Command Center",
    body: "Check KPIs, overdue audits, expiring licences, and recent activity for your scope.",
  },
  {
    icon: ScanLine,
    title: "Find or scan an asset",
    body: "Search by tag, serial, model, or custodian — or scan a printed QR label from the field.",
  },
  {
    icon: Handshake,
    title: "Act and leave a trail",
    body: "Assign, move, repair, audit, or dispose. Every action is written to the audit log.",
  },
];

const MODULES = [
  {
    href: "/dashboard",
    icon: LayoutDashboard,
    name: "Command Center",
    summary: "Your daily starting point: KPIs, alerts, exceptions, and recent activity.",
    steps: [
      "Read the top KPI row: total assets, assigned, in repair, and overdue audits.",
      "Open an alert card to jump straight to the asset or ticket that needs attention.",
      "Use the activity feed to see who changed what, and when.",
    ],
  },
  {
    href: "/assets",
    icon: Boxes,
    name: "Asset Registry",
    summary: "The central CMDB for every device, serial, cost, site, and custodian.",
    steps: [
      "Search by tag, serial, model, or person. Filters narrow the list by status, site, and type.",
      "Use Import CSV to bulk-load assets — download the template, then preview every row before importing.",
      "Open an asset to see its lifecycle, custody history, repairs, and licence seats.",
      "Print or scan the QR label so field staff can open the same record in one tap.",
    ],
  },
  {
    href: "/intake",
    icon: PackagePlus,
    name: "Procurement Intake",
    summary: "Receive new stock against a PO, capture vendor and cost data, and assign tags.",
    steps: [
      "Pick the vendor and PO reference, then confirm the received quantity.",
      "Capture serials, condition, and unit cost so depreciation is accurate from day one.",
      "Move received units into stock or assign them immediately through Custody.",
    ],
  },
  {
    href: "/custody",
    icon: Handshake,
    name: "Custody & Handover",
    summary: "Digital chain of custody: assign, transfer, return, and sign.",
    steps: [
      "Create a handover from an asset to a person or site.",
      "Capture the digital signature — no paper forms required.",
      "Use transfers for moves between people and returns when equipment comes back.",
    ],
  },
  {
    href: "/repairs",
    icon: Wrench,
    name: "Repairs & Loaners",
    summary: "Open RMA tickets, track vendor repairs, and issue loaner devices.",
    steps: [
      "Open a repair from an asset and capture the fault and priority.",
      "Move the asset into repair and issue a loaner so the user keeps working.",
      "Close the ticket when the vendor returns the device, then reconcile the loaner.",
    ],
  },
  {
    href: "/audits",
    icon: ClipboardCheck,
    name: "Cycle Counts",
    summary: "Run QR spot-check audits, reconcile the floor, and review variance.",
    steps: [
      "Start a cycle count for a site and scan each asset you can see.",
      "Review found, missing, and unexpected assets before submitting.",
      "Resolve variance by locating items or escalating a loss investigation.",
    ],
  },
  {
    href: "/disposal",
    icon: Trash2,
    name: "Disposal & Sanitization",
    summary: "Retire equipment: an IT Manager raises the request, the Head of IT approves and signs it complete.",
    steps: [
      "An IT Manager raises a disposal request for an end-of-life asset with a reason.",
      "The Head of IT inspects the request and approves it (the Inspect Disposal Requests view).",
      "The Head of IT signs digitally to complete the disposal — the signature is the sanitization evidence before the asset leaves the registry.",
    ],
  },
  {
    href: "/audit-log",
    icon: ShieldCheck,
    name: "Audit Trail",
    summary: "Append-only history of every change, approval, and signature.",
    steps: [
      "Filter by actor, entity, or date to reconstruct a chain of events.",
      "Open an entry to see before/after values and the related asset.",
      "Export the trail for ISO, internal audit, or NDPA evidence requests.",
    ],
  },
  {
    href: "/licenses",
    icon: KeyRound,
    name: "Software & Renewals",
    summary: "Track seats, dormant licences, and 90/60/30-day renewal alerts.",
    steps: [
      "Review renewal alerts and owners before contracts roll over.",
      "Reclaim seats from leavers and dormant users to avoid overpaying.",
      "Assign seats to people or assets so you can reconcile spend.",
    ],
  },
  {
    href: "/reports",
    icon: BarChart3,
    name: "TCO & Compliance",
    summary: "Depreciation, total cost of ownership, and ISO-ready exports.",
    steps: [
      "Choose a report and a date range, then filter by site or business unit.",
      "Review depreciation curves and cost by category before budget season.",
      "Export CSV or PDF for finance packs and compliance evidence.",
    ],
  },
  {
    href: "/onboarding",
    icon: UserPlus,
    name: "Onboarding / Offboarding",
    summary: "Hardware and licence checklists for joiners and leavers.",
    steps: [
      "Open a joiner checklist and complete device, account, and licence tasks.",
      "For leavers, record device returns and reclaim software seats.",
      "Clear exit items before the final offboarding sign-off.",
    ],
  },
  {
    href: "/settings",
    icon: Settings,
    name: "Configuration",
    summary: "Categories, depreciation rules, thresholds, and integrations.",
    steps: [
      "Adjust depreciation months and audit thresholds for each category.",
      "Configure integrations and notification rules.",
      "Changes are audit-logged — review before saving in production.",
    ],
  },
];

const SHORTCUTS = [
  { keys: ["Ctrl", "K"], mac: ["⌘", "K"], action: "Open the command palette" },
  { keys: ["Esc"], mac: ["Esc"], action: "Close the palette or mobile menu" },
  { keys: ["↑", "↓"], mac: ["↑", "↓"], action: "Move through palette results" },
  { keys: ["Enter"], mac: ["Enter"], action: "Open the highlighted result" },
];

const GLOSSARY = [
  ["CMDB", "Configuration Management Database — the single source of truth for assets."],
  ["Custody", "The signed chain showing who is responsible for an asset at any moment."],
  ["Cycle count", "A spot-check audit of physical assets against the registry."],
  ["RMA", "Return merchandise authorization — the vendor repair process."],
  ["TCO", "Total cost of ownership: purchase, repairs, licences, and depreciation."],
  ["Sanitization", "Certified data destruction before an asset is disposed of."],
];

export default async function GuidePage() {
  const session = await requireSession();
  const roleLabel = new Map(ROLES.map((role) => [role.key, role.short]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Help & training"
        title="How to use ITAMS"
        description="A practical walkthrough of every module, the shortcuts worth memorising, and how sign-in accounts are managed."
        actions={
          <Link href="/dashboard" className={btn.secondary}>
            Back to Command Center
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <Panel className="mb-5">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-brand/25 bg-brand/10 text-accent">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">
                Your access
              </p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                {session.user.name} · {session.role.label}
              </p>
              <p className="mt-0.5 max-w-xl text-[11.5px] leading-relaxed text-muted">
                {session.role.description} Scope:{" "}
                <span className="font-medium text-foreground">{session.role.scope}</span>.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{session.role.permissions.length} permissions</Badge>
            <Badge tone="muted">{session.role.short}</Badge>
          </div>
        </div>
      </Panel>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_START.map((step) => (
          <div key={step.title} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface-raised text-brand">
              <step.icon className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-[13px] font-semibold text-foreground">{step.title}</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{step.body}</p>
          </div>
        ))}
      </div>

      <Panel className="mb-5">
        <SectionTitle
          title="Module-by-module tutorials"
          hint="Expand a module to see the recommended workflow"
          action={
            <span className="hidden items-center gap-1.5 text-[10px] text-muted-2 sm:flex">
              <BookOpen className="h-3.5 w-3.5" />
              {MODULES.length} modules
            </span>
          }
        />
        <div className="grid grid-cols-1 gap-2 p-4 md:grid-cols-2">
          {MODULES.map((module) => (
            <details
              key={module.name}
              className="group rounded-xl border border-border bg-surface p-3 open:border-brand/30 open:bg-brand/5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border bg-surface-raised text-brand">
                    <module.icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-[12.5px] font-semibold text-foreground">
                    {module.name}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-2 transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{module.summary}</p>
              <ol className="mt-2 space-y-1.5">
                {module.steps.map((step, index) => (
                  <li key={step} className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand/10 text-[9px] font-semibold text-accent">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <Link
                href={module.href}
                className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-accent underline-offset-4 hover:underline"
              >
                Open {module.name}
                <ArrowRight className="h-3 w-3" />
              </Link>
            </details>
          ))}
        </div>
      </Panel>

      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <SectionTitle title="Keyboard shortcuts" hint="Faster navigation across the console" />
          <div className="divide-y divide-border">
            {SHORTCUTS.map((shortcut) => (
              <div
                key={shortcut.action}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="text-[11.5px] text-muted">{shortcut.action}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcut.mac.map((key) => (
                    <KeyHint key={key}>{key}</KeyHint>
                  ))}
                  <span className="px-1 text-[10px] text-muted-2">or</span>
                  {shortcut.keys.map((key) => (
                    <KeyHint key={key}>{key}</KeyHint>
                  ))}
                </span>
              </div>
            ))}
          </div>
          <p className="flex items-start gap-1.5 border-t border-border px-4 py-3 text-[10px] leading-relaxed text-muted-2">
            <Command className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
            The header search bar opens the same command palette. Search assets, people, or jump
            directly to a module.
          </p>
        </Panel>

        <Panel>
          <SectionTitle title="Sign-in accounts" hint="Managed in the backend Users section" />
          <div className="space-y-2 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
            <p>
              There are no demo accounts. Sign-in is limited to the three leadership roles —{" "}
              <strong className="text-foreground">Super Admin</strong>,{" "}
              <strong className="text-foreground">Head of IT</strong> and{" "}
              <strong className="text-foreground">IT Manager</strong> — and every account is created
              and maintained in the backend Users section, whose users can sign in here immediately.
            </p>
            <p>
              The database starts with a single bootstrap Super Admin (email from the{" "}
              <span className="font-mono text-foreground">ADMIN_EMAIL</span> environment variable).
              Use the backend to create Head of IT and IT Manager accounts, reset passwords, and
              deactivate accounts that should no longer sign in.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
            <p className="text-[10px] leading-relaxed text-muted-2">
              Signed in as {roleLabel.get(session.role.key) ?? session.role.short} ({session.user.email}).
            </p>
            <a
              href="/api/auth/logout"
              className={cn(btn.secondary, "h-8 shrink-0 px-2.5 text-[11px]")}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </a>
          </div>
        </Panel>
      </div>

      <Panel>
        <SectionTitle title="Glossary" hint="The terms you will see across the console" />
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
          {GLOSSARY.map(([term, definition]) => (
            <div key={term}>
              <dt className="text-[11.5px] font-semibold text-foreground">{term}</dt>
              <dd className="mt-0.5 text-[11px] leading-relaxed text-muted">{definition}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
        <Search className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
        Still stuck? Search the asset tag or module name in the command palette, or ask your IT
        asset manager to check the Audit Trail for the last change.
      </p>
    </div>
  );
}
