/* The app's records. When you connect your API, these are the shapes it returns —
 * change them here and TypeScript shows every screen that needs to follow. */
import type { LineItem } from "@/tekhx-ui";

export type Customer = {
  id: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  addressLines: string[];
  /** Days to pay after the issue date. */
  terms: number;
};

/** What is stored. "overdue" is not stored: it is a sent invoice past its due date (see `statusOf`). */
export type StoredStatus = "draft" | "sent" | "paid";
export type InvoiceStatus = StoredStatus | "overdue";

export type Invoice = {
  /** The invoice number, also its id in the address: /invoices?invoice=INV-1042. */
  number: string;
  customerId: string;
  /** ISO dates: "2026-11-30". */
  issueDate: string;
  dueDate: string;
  status: StoredStatus;
  paidDate?: string;
  /** The customer's purchase-order number. */
  reference?: string;
  lines: LineItem[];
  notes?: string;
  /** When it was last changed (ISO date-time). */
  updatedAt: string;
};

/** A row of the invoices table: the invoice with the figures worked out. */
export type InvoiceRow = Invoice & { customer: string; state: InvoiceStatus; total: number; daysLate: number };
