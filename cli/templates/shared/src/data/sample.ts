/* SAMPLE DATA — clearly fake, small, and the same on every visit (a seeded generator).
 * Dates are laid out backwards from `today`, so the dashboard always looks lived in.
 * Delete this file once `store.ts` reads from your API. */
import type { CatalogItem } from "@/tekhx-ui";
import type { Customer, Invoice } from "./types";

/** What you sell — offered in the invoice form's item search. */
export const CATALOG: CatalogItem[] = [
  { id: "SVC-ONB", sku: "SVC-ONB", name: "Onboarding workshop", description: "Half day, on site", unitPrice: 1200, unit: "day", taxRate: 0 },
  { id: "SVC-CON", sku: "SVC-CON", name: "Consulting", description: "Billed by the hour", unitPrice: 145, unit: "hr", taxRate: 0 },
  { id: "SVC-SUP", sku: "SVC-SUP", name: "Priority support", description: "Monthly plan", unitPrice: 390, unit: "mo", taxRate: 0 },
  { id: "LIC-STD", sku: "LIC-STD", name: "Standard licence", description: "Per seat, per year", unitPrice: 240, unit: "seat", taxRate: 8 },
  { id: "LIC-PRO", sku: "LIC-PRO", name: "Professional licence", description: "Per seat, per year", unitPrice: 420, unit: "seat", taxRate: 8 },
  { id: "HW-SCN", sku: "HW-SCN", name: "Barcode scanner", description: "Wireless, with cradle", unitPrice: 189, unit: "ea", taxRate: 8 },
  { id: "HW-PRN", sku: "HW-PRN", name: "Label printer", description: "Thermal, 4-inch", unitPrice: 329, unit: "ea", taxRate: 8 },
  { id: "HW-TAB", sku: "HW-TAB", name: "Rugged tablet", description: "10-inch, with case", unitPrice: 649, unit: "ea", taxRate: 8 },
  { id: "SUP-LBL", sku: "SUP-LBL", name: "Label rolls", description: "Box of 12", unitPrice: 54, unit: "box", taxRate: 8 },
  { id: "SVC-TRN", sku: "SVC-TRN", name: "Remote training", description: "Per session, up to 10 people", unitPrice: 280, unit: "session", taxRate: 0 },
];

/** Fictitious companies at example addresses. */
const COMPANIES: [string, string, string][] = [
  ["Northwind Traders", "Avery Brooks", "Portland, OR 97201"],
  ["Contoso Café", "Priya Raman", "Austin, TX 73301"],
  ["Fabrikam Studio", "Marcus Lee", "Denver, CO 80202"],
  ["Tailspin Toys", "Hana Sato", "Seattle, WA 98101"],
  ["Wide World Importers", "Diego Alvarez", "Miami, FL 33101"],
  ["Proseware Labs", "Amara Okafor", "Boston, MA 02108"],
  ["Litware Inc.", "Noah Fischer", "Chicago, IL 60601"],
  ["Adventure Works Cycles", "Elena Petrova", "San Diego, CA 92101"],
  ["Alpine Ski House", "Liam O'Connor", "Salt Lake City, UT 84101"],
  ["Blue Yonder Airlines", "Mei Chen", "Atlanta, GA 30301"],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A small seeded generator (mulberry32): the same numbers every time. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A copy in a seeded order (Fisher–Yates). */
function shuffle<T>(list: readonly T[], rnd: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y!, m! - 1, d! + days));
};

export function sampleData(today: Date): { customers: Customer[]; invoices: Invoice[] } {
  const rnd = random(20261203);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]!;
  const day = isoDay(today);

  const customers: Customer[] = COMPANIES.map(([name, contact, city], i) => ({
    id: slug(name),
    name,
    contact,
    email: `${contact.split(" ")[0]!.toLowerCase().replace(/[^a-z]/g, "")}@${slug(name).split("-")[0]}.example`,
    phone: `+1 (555) 01${String(10 + i).padStart(2, "0")}-${String(1000 + i * 137).slice(0, 4)}`,
    addressLines: [`${100 + i * 12} Example Street`, city],
    terms: [15, 30, 30, 45, 30][i % 5]!,
  }));

  const COUNT = 40;
  const invoices: Invoice[] = [];
  for (let i = 0; i < COUNT; i++) {
    // Spread over the last ~six months, oldest first; the newest few are still drafts.
    const age = Math.round(((COUNT - 1 - i) / (COUNT - 1)) * 175 + rnd() * 4);
    const issueDate = addDays(day, -age);
    const customer = pick(customers);
    const dueDate = addDays(issueDate, customer.terms);
    const items = shuffle(CATALOG, rnd).slice(0, 1 + Math.floor(rnd() * 3));
    const lines = items.map((item, n) => {
      const hours = item.unit === "hr";
      return {
        id: `l${i}-${n}`,
        sku: item.sku,
        description: item.name,
        quantity: hours ? 4 + Math.floor(rnd() * 20) : 1 + Math.floor(rnd() * 6),
        unitPrice: item.unitPrice,
        unit: item.unit,
        taxRate: item.taxRate ?? 0,
      };
    });
    const draft = i >= COUNT - 4;
    // Older invoices are mostly paid; a few stay open and run late, as in any real ledger.
    const paid = !draft && dueDate < day ? rnd() > (age > 75 ? 0.04 : 0.3) : !draft && rnd() > 0.75;
    const paidDate = paid ? addDays(issueDate, Math.min(age, Math.max(3, customer.terms - 6 + Math.floor(rnd() * 14)))) : undefined;
    invoices.push({
      number: `INV-${1001 + i}`,
      customerId: customer.id,
      issueDate,
      dueDate,
      status: draft ? "draft" : paid ? "paid" : "sent",
      paidDate,
      reference: rnd() > 0.5 ? `PO-${4100 + Math.floor(rnd() * 800)}` : undefined,
      lines,
      notes: rnd() > 0.7 ? "Thank you for your business." : undefined,
      updatedAt: `${paidDate ?? issueDate}T${String(8 + Math.floor(rnd() * 9)).padStart(2, "0")}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}:00`,
    });
  }
  return { customers, invoices: invoices.reverse() };
}
