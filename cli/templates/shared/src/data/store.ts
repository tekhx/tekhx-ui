/* THE DATA LAYER — the one place the screens get records from and send changes to.
 *
 * Today it keeps the sample data in memory (changes last until a reload). To use your
 * API, keep the exported names and change what is inside them:
 *
 *   load()        → fetch your invoices and customers (e.g. GET /api/invoices)
 *   api.save()    → POST / PUT the invoice, then update `state` with what the server returns
 *   api.remove()  → DELETE it
 *
 * Screens read through `useData()` and never touch `state` directly, so nothing else changes.
 * On the server (Next.js prerender) `useData()` returns null and the screens show their
 * loading outline; the browser fills them in right after — the same as a real fetch. */
import { useSyncExternalStore } from "react";
import { calculateTotals, type LineItem } from "@/tekhx-ui";
import { isoDay, sampleData } from "./sample";
import type { Customer, Invoice, InvoiceRow, InvoiceStatus } from "./types";

export type Data = { today: string; customers: Customer[]; invoices: Invoice[] };

let state: Data | null = null;
const listeners = new Set<() => void>();

function load(): Data {
  if (!state) {
    const now = new Date();
    state = { today: isoDay(now), ...sampleData(now) };
  }
  return state;
}

function commit(next: Partial<Data>) {
  state = { ...load(), ...next };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Every record, or null while loading (and on the server). */
export function useData(): Data | null {
  return useSyncExternalStore(subscribe, load, () => null);
}

/* ── figures ─────────────────────────────────────────────────────────────── */

export const invoiceTotals = (lines: LineItem[]) => calculateTotals(lines);
export const invoiceTotal = (inv: Invoice) => invoiceTotals(inv.lines).total;

/** "overdue" is a sent invoice past its due date. */
export function statusOf(inv: Invoice, today: string): InvoiceStatus {
  return inv.status === "sent" && inv.dueDate < today ? "overdue" : inv.status;
}

const dayMs = 86_400_000;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / dayMs);

/** The invoices as table rows: customer name, total and state worked out. */
export function invoiceRows(d: Data): InvoiceRow[] {
  const names = new Map(d.customers.map((c) => [c.id, c.name]));
  return d.invoices.map((inv) => {
    const state = statusOf(inv, d.today);
    return { ...inv, customer: names.get(inv.customerId) ?? "Unknown customer", state, total: invoiceTotal(inv), daysLate: state === "overdue" ? daysBetween(inv.dueDate, d.today) : 0 };
  });
}

/** The queues the sidebar shortcuts and the bell count. */
export function queues(d: Data | null) {
  if (!d) return { overdue: 0, drafts: 0, dueSoon: 0, open: 0 };
  const rows = d.invoices.map((i) => ({ i, s: statusOf(i, d.today) }));
  const weekOut = new Date(Date.parse(d.today) + 7 * dayMs).toISOString().slice(0, 10);
  return {
    overdue: rows.filter((r) => r.s === "overdue").length,
    drafts: rows.filter((r) => r.s === "draft").length,
    dueSoon: rows.filter((r) => r.s === "sent" && r.i.dueDate <= weekOut).length,
    open: rows.filter((r) => r.s === "sent" || r.s === "overdue").length,
  };
}

/** The next free invoice number. */
export function nextNumber(d: Data): string {
  const max = d.invoices.reduce((m, i) => Math.max(m, Number(i.number.replace(/\D/g, "")) || 0), 1000);
  return `INV-${max + 1}`;
}

/* ── changes ─────────────────────────────────────────────────────────────── */

export const api = {
  /** Create or update. Resolves with the saved invoice (as your API would). */
  async save(inv: Invoice): Promise<Invoice> {
    await new Promise((r) => setTimeout(r, 350)); // a network round trip
    const saved = { ...inv, updatedAt: new Date().toISOString() };
    const d = load();
    const exists = d.invoices.some((i) => i.number === inv.number);
    commit({ invoices: exists ? d.invoices.map((i) => (i.number === inv.number ? saved : i)) : [saved, ...d.invoices] });
    return saved;
  },
  /** Mark as paid today. */
  markPaid(number: string) {
    const d = load();
    commit({ invoices: d.invoices.map((i) => (i.number === number ? { ...i, status: "paid", paidDate: d.today, updatedAt: new Date().toISOString() } : i)) });
  },
  /** Delete; resolves with the removed invoice so Undo can put it back. */
  remove(number: string): Invoice | undefined {
    const d = load();
    const gone = d.invoices.find((i) => i.number === number);
    commit({ invoices: d.invoices.filter((i) => i.number !== number) });
    return gone;
  },
  restore(inv: Invoice) {
    const d = load();
    if (!d.invoices.some((i) => i.number === inv.number)) commit({ invoices: [inv, ...d.invoices].sort((a, b) => b.number.localeCompare(a.number)) });
  },
};
