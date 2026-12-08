"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./Toast";

const POLL_MS = 20000;

/**
 * Live activity poller for the alerts page. Every 20s it asks
 * /api/activity for audit events newer than the last one seen; new items
 * trigger a toast and a router refresh (recomputing alerts + feed), and
 * mark the bell's green dot as seen since the user is looking at alerts.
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
    const timer = window.setInterval(async () => {
      try {
        const since = lastRef.current ?? new Date(0).toISOString();
        const res = await fetch(
          `/api/activity?since=${encodeURIComponent(since)}`,
          { headers: { "Cache-Control": "no-store" } },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          items?: Array<{ id: string; title: string; detail: string }>;
          latestTimestamp?: string;
        };
        const items = data.items ?? [];
        if (!items.length || !data.latestTimestamp) return;
        if (data.latestTimestamp === lastRef.current) return;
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
      } catch {
        // transient poll failures are fine — next tick retries
      }
    }, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
