import Image from "next/image";
import Link from "next/link";

export function Logo({
  compact = false,
  href = "/dashboard",
  plain = false,
}: {
  compact?: boolean;
  href?: string;
  /** Render branding only — no link. Used on backend pages that must not navigate into the main web. */
  plain?: boolean;
}) {
  const content = (
    <>
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-[0_6px_18px_-8px_rgba(0,0,0,0.85)] ring-1 ring-white/10">
        <Image
          src="/alphamead-logo.png"
          alt="Alpha Mead Group"
          width={401}
          height={470}
          priority
          className="h-full w-full object-contain"
        />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-semibold tracking-tight text-foreground">
            Alpha<span className="text-accent">Mead</span>
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-muted-2">
            Group · ITAMS
          </span>
        </span>
      )}
    </>
  );

  if (plain) {
    return <div className="group flex items-center gap-3">{content}</div>;
  }

  return (
    <Link href={href} className="group flex items-center gap-3">
      {content}
    </Link>
  );
}
