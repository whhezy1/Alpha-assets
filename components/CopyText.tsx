"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/components/ui";

/** Small copy-to-clipboard button used by the API showcase curl blocks. */
export function CopyText({
  text,
  label = "Copy",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-white px-2 py-1 text-[11px] font-medium text-muted transition hover:bg-surface-raised hover:text-foreground [&>svg]:h-3.5 [&>svg]:w-3.5",
        className,
      )}
      aria-label={label}
    >
      {copied ? <Check className="text-accent" /> : <Copy />}
      {copied ? "Copied" : label}
    </button>
  );
}
