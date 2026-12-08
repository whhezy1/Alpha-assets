"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./Toast";

const BASE_POLL_MS = 20000;
const MAX_POLL_MS = 90000;

/**
 * Live activity poller for the alerts page. Polls /api/activity for audit
 * events newer than the last one seen; new items trigger a toast and a
 * router refresh (recomputing alerts + feed), and mark the bell's green dot
 * as seen since the user is looking at alerts.
 *
 * Scale discipline: hidden tabs never poll, each tick adds ±25% jitter so
 * hundreds of open tabs don't synchronize on the same instant, consecutive
 * failures back off exponentially (20s → 90s), and returning to the tab
 * polls immediately once instead of waiting for the next tick.
 */
export function LiveActivityPoller({
  userId,
  initialLatest,
}: {
  userId: string;
  initialLatest: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const lastRef = useRef<string | null>(initialLatest);
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const seenKey = `itams-alerts-seen:${userId}`;

  useEffect(() => {
    function markSeen(ts: string | null) {
      if (!ts) return;
      try {
        window.localStorage.setItem(seenKey, ts);
        window.dispatchEvent(new Event("itams-alerts-seen"));
      } catch {
        // storage unavailable — bell dot state simply won't persist
      }
      lastRef.current = ts;
    }

    // Viewing the alerts page counts as seeing the latest activity.
    markSeen(lastRef.current);

    let cancelled = false;
    let timer: number | undefined;
    let failures = 0;

    function schedule() {
      if (cancelled) return;
      const backoff = Math.min(MAX_POLL_MS, BASE_POLL_MS * 2 ** failures);
      const jittered = backoff * (0.75 + Math.random() * 0.5);
      timer = window.setTimeout(() => void tick(), jittered);
    }

    async function tick() {
      if (cancelled) return;
      // Hidden tab: skip entirely — no request, no wake of a cold instance.
      if (document.hidden) {
        schedule();
        return;
      }
      try {
        const since = lastRef.current ?? new Date(0).toISOString();
        const res = await fetch(
          `/api/activity?since=${encodeURIComponent(since)}`,
          { headers: { "Cache-Control": "no-store" } },
        );
        if (!res.ok) throw new Error(`activity poll ${res.status}`);
        failures = 0;
        if (cancelled) return;
        const data = (await res.json()) as {
          items?: Array<{ id: string; title: string; detail: string }>;
          latestTimestamp?: string;
        };
        const items = data.items ?? [];
        if (items.length && data.latestTimestamp && data.latestTimestamp !== lastRef.current) {
          lastRef.current = data.latestTimestamp;
          markSeen(data.latestTimestamp);
          const first = items[0];
          toastRef.current?.toast({
            title: first.title,
            detail:
              items.length > 1
                ? `${items.length} new activities · ${first.detail}`
                : first.detail,
            tone: "info",
          });
          router.refresh();
        }
      } catch {
        failures = Math.min(3, failures + 1);
      }
      schedule();
    }

    // Coming back to the tab: poll promptly (once) rather than after a
    // possibly long remaining backoff — then resume the normal cadence.
    function onVisibility() {
      if (document.hidden || cancelled) return;
      if (timer !== undefined) window.clearTimeout(timer);
      void tick();
    }
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
