"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Briefcase,
  Globe2,
  KeyRound,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ROLES } from "@/lib/rbac";
import { btn, cn, inputClass, selectClass } from "@/components/ui";

type TabKey = "it" | "employee" | "external";

const TABS: {
  key: TabKey;
  label: string;
  short: string;
  icon: typeof Briefcase;
  blurb: string;
}[] = [
  {
    key: "it",
    label: "IT & Operations",
    short: "IT",
    icon: Briefcase,
    blurb: "Full console for IT leadership, engineers, site leads, finance, and audit.",
  },
  {
    key: "employee",
    label: "Employee",
    short: "Employee",
    icon: UserRound,
    blurb: "See the devices assigned to you, sign handovers, and request repairs.",
  },
  {
    key: "external",
    label: "External",
    short: "External",
    icon: Globe2,
    blurb: "Contractors and vendors can track only the equipment assigned to them.",
  },
];

const IT_ROLES = ["manager", "engineer", "site_lead", "finance", "auditor"];

export function SignInPanel() {
  const [tab, setTab] = useState<TabKey>("it");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [itRole, setItRole] = useState("manager");
  const [tag, setTag] = useState("");

  const active = TABS.find((t) => t.key === tab) ?? TABS[0];
  const itOptions = ROLES.filter((r) => IT_ROLES.includes(r.key));

  const canSubmit = email.trim().length > 3 && password.trim().length > 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    const role = tab === "it" ? itRole : tab === "employee" ? "custodian" : "external";
    const next = tab === "external" ? "/assets" : "/dashboard";
    window.location.assign(`/api/auth/role?role=${role}&next=${encodeURIComponent(next)}`);
  }

  function handleTrack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clean = tag.trim();
    if (!clean) return;
    window.location.assign(`/track?tag=${encodeURIComponent(clean)}`);
  }

  return (
    <div className="rounded-2xl border border-border p-4 shadow-sm">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
            Secure access
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            Sign in to ITAMS
          </h2>
        </div>
        <span className="rounded-md border border-border bg-white/[0.03] px-2 py-1 text-[10px] text-muted">
          SSO / MFA-ready
        </span>
      </div>

      {/* Audience tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-border p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition animate-tab-hover",
                on
                  ? "border border-brand/30 bg-brand/15 text-accent"
                  : "border border-transparent text-muted hover:bg-surface/30 hover:text-brand",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{t.short}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 min-h-[28px] text-[11px] leading-relaxed text-muted-2">{active.blurb}</p>

      <form onSubmit={handleSubmit} className="mt-1 space-y-3">
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            {tab === "employee" ? "Work email or staff ID" : "Email"}
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              tab === "external" ? "you@contractor.com" : "first.last@alphamead.com"
            }
            autoComplete="username"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            {tab === "external" ? "Access code" : "Password"}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={tab === "external" ? "Contractor access code" : "••••••••"}
            autoComplete="current-password"
            className={inputClass}
          />
        </label>

        {tab === "it" && (
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
              Continue as
            </span>
            <select
              value={itRole}
              onChange={(e) => setItRole(e.target.value)}
              className={selectClass}
            >
              {itOptions.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" disabled={!canSubmit} className={cn(btn.primary, "w-full")}>
          {tab === "external" ? "Enter contractor portal" : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {tab === "external" && (
        <div className="mt-4 rounded-xl border border-border bg-white/[0.02] p-3">
          <div className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-brand" />
            <p className="text-[11px] font-medium text-foreground">Just tracking one asset?</p>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-2">
            Enter an asset tag to see its status without signing in. Pricing is never shown.
          </p>
          <form onSubmit={handleTrack} className="mt-2 flex gap-2">
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="AMG-IT-2026-0001"
              aria-label="Asset tag"
              className={cn(inputClass, "flex-1 font-mono text-[12px]")}
            />
            <button
              type="submit"
              disabled={!tag.trim()}
              className={btn.secondary}
              aria-label="Track asset"
            >
              <Search className="h-4 w-4" />
              Track
            </button>
          </form>
        </div>
      )}

      <div className="mt-4 border-t border-border pt-3">
        <div className="mb-2 flex items-center gap-1.5">
          <KeyRound className="h-3 w-3 text-muted-2" />
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-2">
            Quick demo access
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ROLES.map((r) => (
            <a
              key={r.key}
              href={`/api/auth/role?role=${r.key}`}
              className="rounded-md border border-border bg-white/[0.03] px-2 py-1 text-[10px] font-medium text-muted transition hover:border-brand/40 hover:bg-brand/10 hover:text-accent"
            >
              {r.short}
            </a>
          ))}
        </div>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
        Demo mode — no real credentials are checked. Permissions and audit logging are still
        enforced on the server.
      </p>
    </div>
  );
}
