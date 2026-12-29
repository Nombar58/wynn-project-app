export function parseThb(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = String(s).replace(/[,\s฿]/g, "");
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const full2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatThb(
  n: number | null | undefined,
  opts: { compact?: boolean; decimals?: boolean } = {},
): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (opts.compact) {
    if (a >= 1_000_000) return `${sign}฿${(a / 1_000_000).toFixed(2)}M`;
    if (a >= 1_000) return `${sign}฿${(a / 1_000).toFixed(1)}K`;
  }
  return `${sign}฿${(opts.decimals ? full2 : full).format(a)}`;
}

export function formatPct(p: number | null | undefined, digits = 1): string {
  if (p == null || !Number.isFinite(p)) return "—";
  return `${(p * 100).toFixed(digits)}%`;
}

/** 7% VAT on a pre-VAT amount, rounded to satang. */
export function vatOf(value: number): number {
  return Math.round(value * 7) / 100;
}

/** Converts Prisma Decimal / string / number to number. */
export function num(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  return Number(String(v));
}
