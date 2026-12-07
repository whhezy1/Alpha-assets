"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Loader2,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";
import { ROLES } from "@/lib/rbac";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoAccount } from "@/lib/demo-accounts";
import { btn, cn, inputClass } from "@/components/ui";

const ROLE_LABEL = new Map(ROLES.map((role) => [role.key, role.short]));

export function SignInPanel({ signedInName }: { signedInName?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const canSubmit = email.trim().length > 3 && password.trim().length > 0 && !pending;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setPending(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirect?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Unable to sign in. Please try again.");
        setPending(false);
        return;
      }

      router.push(data.redirect ?? "/dashboard");
    } catch {
      setError("Network error — check your connection and try again.");
      setPending(false);
    }
  }

  function fillDemoAccount(account: DemoAccount) {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setError("");
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
            Secure access
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            Sign in to ITAMS
          </h2>
        </div>
        <span className="rounded-md border border-border bg-surface-raised px-2 py-1 text-[10px] text-muted">
          IT Manager access
        </span>
      </div>

      {signedInName && (
        <div className="mb-3 rounded-xl border border-brand/25 bg-brand/10 px-3 py-2 text-[11px] leading-relaxed text-foreground">
          You are already signed in as <span className="font-semibold">{signedInName}</span>.{" "}
          <a href="/dashboard" className="font-semibold text-accent underline-offset-2 hover:underline">
            Continue to the dashboard
          </a>{" "}
          or sign in with another account below.
        </div>
      )}

      <p className="rounded-xl border border-border bg-surface-raised px-3 py-2 text-[11px] leading-relaxed text-muted">
        ITAMS is currently limited to IT Manager accounts. It&apos;s used by IT leadership to run the
        full asset estate — registry, procurement, custody, audits, and reporting.
      </p>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            Work email
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="first.last@alphamead.com"
            autoComplete="username"
            className={inputClass}
            required
          />
        </label>

        <label className="block">
          <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            <span>Password</span>
            <span className="font-mono text-[10px] normal-case tracking-normal text-muted-2">
              demo: {DEMO_PASSWORD}
            </span>
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            className={inputClass}
            required
          />
        </label>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </p>
        )}

        <button type="submit" disabled={!canSubmit} className={cn(btn.primary, "w-full")}>
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-4 border-t border-border pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-3 w-3 text-muted-2" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-2">
              Demo accounts
            </p>
          </div>
          <a
            href="#how-it-works"
            className="text-[10px] font-medium text-accent underline-offset-2 hover:underline"
          >
            How to use ITAMS →
          </a>
        </div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => fillDemoAccount(account)}
              className="group flex items-center justify-between gap-2 rounded-lg border border-border bg-white px-2 py-1.5 text-left transition hover:border-brand/40 hover:bg-brand/5"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[11px] font-medium text-foreground">
                    {account.name}
                  </span>
                  <span className="shrink-0 rounded border border-border bg-surface-raised px-1 py-px text-[8px] font-semibold uppercase tracking-wide text-muted">
                    {ROLE_LABEL.get(account.role) ?? account.role}
                  </span>
                </span>
                <span className="block truncate text-[9.5px] text-muted-2">{account.email}</span>
              </span>
              <ArrowRight className="h-3 w-3 shrink-0 text-muted-2 transition group-hover:text-accent" />
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-muted-2">
          Click an account to fill its email and password, then press Sign in. Both demo accounts use
          the password <span className="font-mono text-foreground">{DEMO_PASSWORD}</span>.
        </p>
      </div>

      <a
        href="/track"
        className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-raised px-3 py-2 text-[10px] font-medium text-muted transition hover:text-foreground"
      >
        <Search className="h-3 w-3" /> Track an asset by tag — no sign-in needed
      </a>

      <a
        href="/api-docs"
        className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-raised px-3 py-2 text-[10px] font-medium text-muted transition hover:text-foreground"
      >
        <Server className="h-3 w-3" /> Backend &amp; API showcase — endpoints, actions, data model
      </a>

      <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
        Credentials are verified on the server. Role permissions, scoping, and audit logging are
        still enforced on every request.
      </p>
    </div>
  );
}
