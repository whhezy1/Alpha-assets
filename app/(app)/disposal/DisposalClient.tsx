"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Trash2,
  Plus,
  X,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  FileCheck2,
  Printer,
  ArrowRight,
  Search,
  Wrench,
  AlertTriangle,
} from "lucide-react";
import { approveDisposal, attachCertificate, financeApproveDisposal, requestDisposal } from "@/app/actions/disposal";
import { dateShort, money, relative } from "@/lib/format";
import { PrintButton } from "@/components/PrintButton";
import {
  Badge,
  Field,
  PageHeader,
  Panel,
  SectionTitle,
  btn,
  cn,
  inputClass,
  selectClass,
} from "@/components/ui";

type Request_ = {
  id: string;
  assetId: string;
  assetName: string;
  tag: string;
  category: string;
  site: string;
  country: string;
  reason: string;
  status: string;
  requestedBy: string;
  itApprovedBy: string | null;
  financeApprovedBy: string | null;
  certificateName: string | null;
  certificateRef: string | null;
  createdAt: string;
  completedAt: string | null;
  acquisitionCost: number | null;
  currency: string | null;
};

const FLAGS: Record<string, string> = { NG: "🇳🇬", GH: "🇬🇭", CI: "🇨🇮" };

const STATUS_TONE: Record<string, "warning" | "info" | "brand" | "muted" | "danger"> = {
  PENDING: "warning",
  IT_APPROVED: "info",
  APPROVED: "info",
  COMPLETED: "brand",
};

export function DisposalClient({
  requests,
  assets,
  canRequest,
  canApproveIt,
  canApproveFinance,
  canFinance,
}: {
  requests: Request_[];
  assets: { id: string; tag: string; name: string; status: string; site: string; category: string }[];
  canRequest: boolean;
  canApproveIt: boolean;
  canApproveFinance: boolean;
  canFinance: boolean;
}) {
  const [tab, setTab] = useState<"pipeline" | "completed">("pipeline");
  const [newOpen, setNewOpen] = useState(false);
  const [certFor, setCertFor] = useState<Request_ | null>(null);
  const [query, setQuery] = useState("");

  const pipeline = requests.filter((r) => r.status !== "COMPLETED");
  const completed = requests.filter((r) => r.status === "COMPLETED");
  const list = tab === "pipeline" ? pipeline : completed;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.assetName.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q) ||
        r.site.toLowerCase().includes(q) ||
        r.requestedBy.toLowerCase().includes(q),
    );
  }, [list, query]);

  const awaitingIt = pipeline.filter((r) => !r.itApprovedBy).length;
  const awaitingFinance = pipeline.filter((r) => !r.financeApprovedBy).length;
  const certPending = requests.filter((r) => r.status === "APPROVED" && r.itApprovedBy && r.financeApprovedBy).length;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Secure retirement"
        title="Disposal & Sanitization"
        description="No asset can be retired without dual IT + Finance approval and an NIST 800-88-aligned destruction certificate on file."
        actions={
          canRequest ? (
            <button type="button" onClick={() => setNewOpen(true)} className={btn.primary}>
              <Plus /> Raise disposal request
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Awaiting IT approval", value: awaitingIt, icon: ShieldCheck, tone: awaitingIt ? "text-warning" : "text-muted" },
          { label: "Awaiting Finance", value: awaitingFinance, icon: ShieldCheck, tone: awaitingFinance ? "text-warning" : "text-muted" },
          { label: "Certificate pending", value: certPending, icon: FileCheck2, tone: certPending ? "text-info" : "text-muted" },
          { label: "Completed disposals", value: completed.length, icon: CheckCircle2, tone: "text-accent" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-surface-raised/50 px-3 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-2">{s.label}</span>
              <s.icon className={cn("h-3.5 w-3.5", s.tone)} />
            </div>
            <p className="mt-1.5 text-[20px] font-semibold leading-none tabular text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="flex gap-1">
            {[
              { key: "pipeline" as const, label: "Approval pipeline", count: pipeline.length },
              { key: "completed" as const, label: "Completed", count: completed.length },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] transition",
                  tab === t.key ? "bg-surface-2 font-medium text-foreground" : "text-muted hover:bg-surface-raised",
                )}
              >
                {t.label}
                <span className={cn("rounded px-1.5 py-0.5 text-[10px]", tab === t.key ? "bg-accent/15 text-accent" : "bg-surface-2 text-muted-2")}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto min-w-[180px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search asset, tag, site…" className={cn(inputClass, "pl-8")} />
          </div>
        </div>

        <div className="divide-y divide-line">
          {filtered.map((r) => {
            const bothApproved = Boolean(r.itApprovedBy && r.financeApprovedBy);
            return (
              <div key={r.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={cn(
                        "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border",
                        r.status === "COMPLETED"
                          ? "border-accent/25 bg-accent/10 text-accent"
                          : "border-warning/25 bg-warning/10 text-warning",
                      )}
                    >
                      {r.status === "COMPLETED" ? <FileCheck2 className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/assets/${r.assetId}`} className="text-[12px] font-medium text-foreground hover:text-accent">
                          {r.assetName}
                        </Link>
                        <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{r.status.replaceAll("_", " ")}</Badge>
                        {r.status === "COMPLETED" && <Badge tone="brand">Certificate on file</Badge>}
                      </div>
                      <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[10px] text-muted-2">
                        {r.tag} · {r.category} · {FLAGS[r.country]} {r.site}
                      </p>
                      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">{r.reason}</p>
                      <p className="mt-1 text-[10px] text-muted-2">
                        Requested by {r.requestedBy} · {relative(r.createdAt)}
                        {canFinance && r.acquisitionCost ? ` · book value ${money(r.acquisitionCost, r.currency ?? "NGN")}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canApproveIt && !r.itApprovedBy && r.status !== "COMPLETED" && (
                      <form action={approveDisposal}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <button type="submit" className={btn.small}>
                          <ShieldCheck /> IT approve
                        </button>
                      </form>
                    )}
                    {canApproveFinance && !r.financeApprovedBy && r.status !== "COMPLETED" && (
                      <form action={financeApproveDisposal}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <button type="submit" className={btn.small}>
                          <ShieldCheck /> Finance approve
                        </button>
                      </form>
                    )}
                    {bothApproved && r.status !== "COMPLETED" && canApproveIt && (
                      <button type="button" onClick={() => setCertFor(r)} className={cn(btn.small, "border-accent/30 bg-accent/10 text-accent")}>
                        <FileCheck2 /> Attach certificate
                      </button>
                    )}
                    {r.status === "COMPLETED" && (
                      <PrintButton className={btn.small}>
                        <Printer /> Certificate
                      </PrintButton>
                    )}
                    <Link href={`/assets/${r.assetId}`} className={btn.small}>
                      Asset
                    </Link>
                  </div>
                </div>

                {/* Approval chain */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface-raised/50 px-2.5 py-1.5 text-[10px]">
                  <span className="flex items-center gap-1 text-muted">
                    <CheckCircle2 className="h-3 w-3 text-brand" /> Requested
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted-2" />
                  <span className={cn("flex items-center gap-1", r.itApprovedBy ? "text-accent" : "text-muted-2")}>
                    {r.itApprovedBy ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                    IT {r.itApprovedBy ? `· ${r.itApprovedBy}` : "pending"}
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted-2" />
                  <span className={cn("flex items-center gap-1", r.financeApprovedBy ? "text-accent" : "text-muted-2")}>
                    {r.financeApprovedBy ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                    Finance {r.financeApprovedBy ? `· ${r.financeApprovedBy}` : "pending"}
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted-2" />
                  <span className={cn("flex items-center gap-1", r.certificateName ? "text-accent" : "text-muted-2")}>
                    {r.certificateName ? <FileCheck2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                    {r.certificateName ?? "Certificate"}
                  </span>
                  {r.certificateRef && <span className="ml-auto font-[family-name:var(--font-mono)] text-muted-2">{r.certificateRef}</span>}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-4 py-12 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-accent" />
              <p className="text-sm font-medium text-foreground">{tab === "pipeline" ? "No open disposal requests" : "No completed disposals"}</p>
              <p className="mt-1 text-xs text-muted-2">
                {tab === "pipeline" ? "All retirement requests have cleared the approval gate." : "Completed disposals and certificates will appear here."}
              </p>
            </div>
          )}
        </div>
      </Panel>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: ShieldCheck, title: "Dual control", body: "IT and Finance must both sign off. One approver cannot complete the chain." },
          { icon: FileCheck2, title: "Sanitization evidence", body: "Certificate name and NIST 800-88 reference are stored before the asset moves to Retired." },
          { icon: Wrench, title: "State guard", body: "The lifecycle engine rejects Retired/Disposed without a completed certificate." },
        ].map((c) => (
          <div key={c.title} className="rounded-xl border border-line bg-surface-raised/50 p-3">
            <c.icon className="mb-2 h-4 w-4 text-brand" />
            <p className="text-[12px] font-medium text-foreground">{c.title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{c.body}</p>
          </div>
        ))}
      </div>

      {newOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-4 sm:p-8">
          <div className="fixed inset-0 bg-[#141414]/40 backdrop-blur-sm" onClick={() => setNewOpen(false)} />
          <div className="relative my-auto w-full max-w-md rounded-2xl border border-line-strong bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">Retirement</p>
                <h2 className="text-[15px] font-semibold text-foreground">Raise a disposal request</h2>
              </div>
              <button type="button" onClick={() => setNewOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form action={requestDisposal} onSubmit={() => setNewOpen(false)} className="space-y-3 p-5">
              <Field label="Asset" required>
                <select name="assetId" required className={selectClass}>
                  <option value="">Select asset…</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.tag} — {a.name} ({a.status})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Disposal reason" required>
                <textarea name="reason" required rows={3} placeholder="End of life, beyond economic repair, refresh programme…" className={cn(inputClass, "h-auto py-2")} />
              </Field>
              <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                This creates an approval record. The asset remains in service until both approvals and the certificate are complete.
              </p>
              <div className="flex justify-end gap-2 border-t border-line pt-3">
                <button type="button" onClick={() => setNewOpen(false)} className={btn.secondary}>
                  Cancel
                </button>
                <button type="submit" className={btn.primary}>
                  Submit request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {certFor && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-4 sm:p-8">
          <div className="fixed inset-0 bg-[#141414]/40 backdrop-blur-sm" onClick={() => setCertFor(null)} />
          <div className="relative my-auto w-full max-w-md rounded-2xl border border-line-strong bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">Sanitization</p>
                <h2 className="text-[15px] font-semibold text-foreground">Attach destruction certificate</h2>
              </div>
              <button type="button" onClick={() => setCertFor(null)} className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form action={attachCertificate} onSubmit={() => setCertFor(null)} className="space-y-3 p-5">
              <input type="hidden" name="requestId" value={certFor.id} />
              <div className="rounded-lg border border-line bg-surface-raised/50 p-3">
                <p className="text-[12px] font-medium text-foreground">{certFor.assetName}</p>
                <p className="font-[family-name:var(--font-mono)] text-[10px] text-muted-2">{certFor.tag}</p>
              </div>
              <Field label="Certificate file name" required>
                <input name="certificateName" required defaultValue={`Sanitization-Cert-${certFor.tag}.pdf`} className={inputClass} />
              </Field>
              <Field label="Certificate reference" hint="e.g. NIST 800-88 attestation ID">
                <input name="certificateRef" placeholder="NIST800-88-0000" className={inputClass} />
              </Field>
              <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
                Attaching the certificate completes the disposal and moves the asset to Retired/Disposed.
              </p>
              <div className="flex justify-end gap-2 border-t border-line pt-3">
                <button type="button" onClick={() => setCertFor(null)} className={btn.secondary}>
                  Cancel
                </button>
                <button type="submit" className={btn.primary}>
                  <FileCheck2 /> Complete disposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
