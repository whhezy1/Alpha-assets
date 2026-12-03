// Indicative conversion rates to NGN for demo TCO roll-ups.
// In production these would come from the finance integration / ERP connector.
export const NGN_RATES: Record<string, number> = {
  NGN: 1,
  USD: 1550,
  GHS: 105,
  XOF: 2.6,
};

export function toNgn(amount: number | null | undefined, currency: string | null | undefined): number {
  if (!amount) return 0;
  const rate = NGN_RATES[currency ?? "NGN"] ?? 1;
  return amount * rate;
}

export function ngn(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `₦${(value / 1_000_000_000).toFixed(2)}bn`;
  if (abs >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `₦${(value / 1_000).toFixed(0)}k`;
  return `₦${Math.round(value)}`;
}
