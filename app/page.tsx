import { redirect } from "next/navigation";
import { ShieldCheck, Building2, Globe2, Layers, Zap } from "lucide-react";
import { getSession } from "@/lib/session";
import { Logo } from "@/components/Logo";
import { SignInPanel } from "@/components/SignInPanel";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 grid-fade" />
      <div
        className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full opacity-40 blur-[120px]"
        style={{ background: "radial-gradient(circle, #008751 0%, transparent 65%)" }}
      />
      <div
        className="pointer-events-none absolute -right-32 bottom-0 h-[380px] w-[380px] rounded-full opacity-20 blur-[120px]"
        style={{ background: "radial-gradient(circle, #00E676 0%, transparent 65%)" }}
      />

      <div className="relative mx-auto grid min-h-screen max-w-6xl grid-cols-1 gap-10 px-5 py-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:px-8 lg:py-12">
        <div className="animate-fade-up">
          <Logo href="/" />
          <div className="mt-12 inline-flex items-center gap-2 rounded-full border border-brand/35 bg-brand/10 px-3 py-1 text-[11px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Alpha Mead Group · Enterprise IT
          </div>
          <h1 className="mt-5 max-w-xl text-balance text-[34px] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-[46px]">
            Every device, licence, and custody chain — under one roof.
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
            The IT asset management system for a 1,000+ person group operating across 12+
            African markets. Register, assign, audit, and retire assets with ISO-grade
            traceability from Ikoyi to Abidjan.
          </p>

          <div className="mt-8 grid max-w-lg grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { icon: Layers, value: "50k+", label: "Asset capacity" },
              { icon: Globe2, value: "12+", label: "Countries" },
              { icon: Building2, value: "6", label: "Business units" },
              { icon: Zap, value: "≤300ms", label: "Query target" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-line bg-white/[0.025] px-3 py-2.5"
              >
                <item.icon className="mb-2 h-3.5 w-3.5 text-brand" />
                <p className="text-[15px] font-semibold leading-none text-foreground">{item.value}</p>
                <p className="mt-1 text-[10px] text-muted-2">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted-2">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" /> ISO 9001:2015
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" /> 27001-aligned
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" /> NDPA-ready
            </span>
          </div>
        </div>

        <div className="animate-fade-up">
          <SignInPanel />
        </div>
      </div>
    </div>
  );
}
