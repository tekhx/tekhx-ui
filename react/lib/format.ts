import { kitConfig } from "./config";

const DASH = "—";

/** A bare "YYYY-MM-DD" is a calendar day, not an instant: read it as local midnight
 *  (`new Date("2026-12-02")` is UTC midnight — the previous day west of Greenwich).
 *  "YYYY-MM-DD HH:mm" (space) is read as local time everywhere, Safari included. */
export function parseDate(v: string | number | Date | null | undefined): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") return new Date(v);
  const s = /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : /^\d{4}-\d{2}-\d{2} \d/.test(v) ? v.replace(" ", "T") : v;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "$1,250.00". `currency` is an ISO code (USD, EUR, PHP…); defaults to the kit's. */
export function formatMoney(v: number | string | null | undefined, currency = kitConfig.currency, opts: { signDisplay?: "auto" | "always" | "exceptZero"; accounting?: boolean } = {}): string {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  if (n == null || Number.isNaN(n)) return DASH;
  return new Intl.NumberFormat(kitConfig.locale, {
    style: "currency",
    currency,
    currencySign: opts.accounting ? "accounting" : "standard",
    signDisplay: opts.signDisplay ?? "auto",
  }).format(n);
}

/** "12,480" or "12,480.5" — up to `maxFraction` decimals. */
export function formatNumber(v: number | string | null | undefined, maxFraction = 2): string {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  if (n == null || Number.isNaN(n)) return DASH;
  return new Intl.NumberFormat(kitConfig.locale, { maximumFractionDigits: maxFraction }).format(n);
}

/** 0.124 → "12.4%". */
export function formatPercent(v: number | null | undefined, maxFraction = 1): string {
  if (v == null || Number.isNaN(v)) return DASH;
  return new Intl.NumberFormat(kitConfig.locale, { style: "percent", maximumFractionDigits: maxFraction }).format(v);
}

/** "Dec 2, 2026". */
export function formatDate(v: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }): string {
  const d = parseDate(v);
  return d ? d.toLocaleDateString(kitConfig.locale, opts) : DASH;
}

/** "Dec 2, 2026, 2:30 PM". */
export function formatDateTime(v: string | number | Date | null | undefined): string {
  const d = parseDate(v);
  return d ? d.toLocaleString(kitConfig.locale, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : DASH;
}

/** "3 minutes ago", "in 2 days". */
export function formatRelative(v: string | number | Date | null | undefined, now: Date = new Date()): string {
  const d = parseDate(v);
  if (!d) return DASH;
  const sec = Math.round((d.getTime() - now.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(kitConfig.locale, { numeric: "auto" });
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, s] of steps) if (Math.abs(sec) >= s) return rtf.format(Math.round(sec / s), unit);
  return rtf.format(sec, "second");
}

/** 1402220 → "1.3 MB". */
export function formatBytes(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return DASH;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0, v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${i === 0 ? v : v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

function separators(locale: string) {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  return { group: parts.find((p) => p.type === "group")?.value ?? ",", decimal: parts.find((p) => p.type === "decimal")?.value ?? "." };
}

/**
 * Read what a person typed or pasted as a number: "1,250.50", "$1 250,50" (in a
 * comma-decimal locale), "(45.00)" for a negative, "12%". Returns NaN for text
 * with no number in it.
 */
export function parseNumber(input: string, locale = kitConfig.locale): number {
  let s = input.trim();
  if (!s) return Number.NaN;
  const negative = /^\(.*\)$/.test(s) || /^[-−]/.test(s) || /[-−]$/.test(s);
  const { group, decimal } = separators(locale);
  s = s.replace(/[\s  ]/g, "");
  if (group !== " " && group !== " " && group !== " ") s = s.split(group).join("");
  if (decimal !== ".") s = s.replace(decimal, ".");
  s = s.replace(/[^0-9.]/g, "");
  if (!s || s === ".") return Number.NaN;
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? (negative ? -n : n) : Number.NaN;
}

