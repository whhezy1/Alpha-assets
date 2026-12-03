import type { ReactNode } from "react";
import { STATUS_META, CONDITION_META } from "@/lib/constants";

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

type Tone = "neutral" | "brand" | "info" | "warning" | "danger" | "muted";

const toneMap: Record<Tone, string> = {
  neutral: "border-white/10 bg-white/[0.06] text-foreground/90",
  brand: "border-accent/25 bg-accent/10 text-accent",
  info: "border-info/25 bg-info/10 text-info",
  warning: "border-warning/25 bg-warning/10 text-warning",
  danger: "border-danger/25 bg-danger/10 text-danger",
  muted: "border-white/8 bg-white/[0.03] text-muted",
};

export function Badge({
  children,
  tone = "neutral",
  dot,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-5 whitespace-nowrap",
        toneMap[tone],
        className,
      )}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: dot }}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    tone: "neutral" as Tone,
    dot: "#718096",
  };
  return (
    <Badge tone={meta.tone} dot={meta.dot} className={className}>
      {meta.label}
    </Badge>
  );
}

export function ConditionBadge({ condition }: { condition: string }) {
  const meta = CONDITION_META[condition] ?? { tone: "neutral" as const };
  return <Badge tone={meta.tone}>{condition}</Badge>;
}

export function Panel({
  children,
  className,
  flat = false,
  id,
}: {
  children: ReactNode;
  className?: string;
  flat?: boolean;
  id?: string;
}) {
  return (
    <div id={id} className={cn(flat ? "panel-flat" : "panel", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "neutral",
  accentColor,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  accentColor?: string;
}) {
  return (
    <div className="panel group relative overflow-hidden p-4">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
        style={{
          background:
            accentColor ??
            "linear-gradient(90deg, transparent, rgba(0,230,118,0.55), transparent)",
        }}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-2">{label}</p>
        {icon && (
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-lg border [&>svg]:h-4 [&>svg]:w-4",
              toneMap[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-3 text-[26px] font-semibold leading-none tracking-tight text-foreground tabular">
        {value}
      </div>
      {sub && <div className="mt-2 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Avatar({
  name,
  hue = 150,
  size = 32,
  className,
}: {
  name: string;
  hue?: number;
  size?: number;
  className?: string;
}) {
  const letters = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border border-white/10 font-semibold text-foreground",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(145deg, hsl(${hue} 45% 22%), hsl(${hue} 40% 12%))`,
      }}
    >
      {letters}
    </span>
  );
}

export function Progress({
  value,
  tone = "brand",
  className,
}: {
  value: number;
  tone?: "brand" | "warning" | "danger" | "info";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const colors: Record<string, string> = {
    brand: "bg-accent",
    warning: "bg-warning",
    danger: "bg-danger",
    info: "bg-info",
  };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <div
        className={cn("h-full rounded-full transition-all", colors[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && (
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl border border-line bg-white/[0.03] text-muted [&>svg]:h-5 [&>svg]:w-5">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[13px] font-semibold text-[#04140b] transition hover:bg-[#2bffa0] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-white/[0.04] px-3.5 py-2 text-[13px] font-medium text-foreground transition hover:border-white/25 hover:bg-white/[0.07] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-white/[0.05] hover:text-foreground [&>svg]:h-4 [&>svg]:w-4",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2 text-[13px] font-semibold text-danger transition hover:bg-danger/20 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4",
  small:
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-line-strong bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-foreground transition hover:bg-white/[0.08] [&>svg]:h-3.5 [&>svg]:w-3.5",
};

export const inputClass =
  "h-9 w-full rounded-lg border border-border bg-[var(--surface)] px-3 text-[13px] text-foreground placeholder:text-muted-2 outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15 disabled:opacity-60";

export const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-border bg-[var(--surface)] px-3 text-[13px] text-foreground outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15";

export function Field({
  label,
  hint,
  children,
  required,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
        {label}
        {required && <span className="text-accent">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted-2">{hint}</span>}
    </label>
  );
}

export function SectionTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold tracking-tight text-foreground">{title}</h2>
        {hint && <p className="mt-0.5 truncate text-[11px] text-muted-2">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function KeyHint({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-line-strong bg-white/[0.04] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-muted">
      {children}
    </kbd>
  );
}
