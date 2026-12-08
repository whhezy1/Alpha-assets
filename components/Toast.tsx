"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/components/ui";

export type ToastTone = "success" | "warning" | "info" | "error";

export type ToastInput = {
  title: string;
  detail?: string;
  tone?: ToastTone;
};

type ToastItem = ToastInput & { id: number; tone: ToastTone };

const ToastContext = createContext<{ toast: (t: ToastInput) => void } | null>(null);

/**
 * Shows a toast. Returns null outside a ToastProvider (e.g. standalone
 * pages) so callers can safely use `const t = useToast(); t?.success(...)`.
 */
export function useToast(): { toast: (t: ToastInput) => void } | null {
  return useContext(ToastContext);
}

const TONE_ICON: Record<ToastTone, typeof CheckCircle2> = {
  success: CheckCircle2,
  warning: AlertCircle,
  info: Info,
  error: AlertCircle,
};

const TONE_STYLE: Record<ToastTone, string> = {
  success: "border-accent/30 text-accent",
  warning: "border-warning/30 text-warning",
  info: "border-info/30 text-info",
  error: "border-danger/30 text-danger",
};

/**
 * Queue a toast to display after a navigation (e.g. a server action that
 * ends in redirect()). The ToastProvider shows it on mount, then clears it.
 */
export function queuePendingToast(input: ToastInput): void {
  try {
    window.sessionStorage.setItem("itams-pending-toast", JSON.stringify(input));
  } catch {
    // storage unavailable — navigation itself is the success signal
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const toast = useCallback((input: ToastInput) => {
    const id = ++counter.current;
    const tone = input.tone ?? "success";
    setItems((prev) => [...prev.slice(-3), { ...input, tone, id }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  // Show (once) a toast queued before a redirect/navigation. Re-checks on
  // every route change because the app shell (and this provider) persists
  // across soft navigations, so a plain mount effect would never re-run.
  const pathname = usePathname();
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem("itams-pending-toast");
      if (!raw) return;
      window.sessionStorage.removeItem("itams-pending-toast");
      const parsed = JSON.parse(raw) as ToastInput;
      if (parsed?.title) toast(parsed);
    } catch {
      // malformed storage — ignore
    }
  }, [pathname, toast]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
        {items.map((item) => {
          const Icon = TONE_ICON[item.tone];
          return (
            <div
              key={item.id}
              className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-lg shadow-[#141414]/15 animate-fade-up"
              role="status"
            >
              <Icon className={cn("mt-0.5 h-4.5 w-4.5 shrink-0", TONE_STYLE[item.tone])} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium leading-snug text-foreground">{item.title}</p>
                {item.detail && <p className="mt-0.5 truncate text-[11px] text-muted">{item.detail}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-2 transition hover:bg-surface-raised hover:text-foreground"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
