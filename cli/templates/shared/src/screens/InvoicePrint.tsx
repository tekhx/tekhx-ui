"use client";
/* The printed invoice: the kit's InvoiceDocument on your letterhead (COMPANY in src/brand.tsx),
 * in a preview with Print and Save as PDF. The preview is exactly what prints. */
import { DocumentPreview, InvoiceDocument, type InvoiceData } from "@/tekhx-ui";
import { COMPANY } from "@/brand";
import { statusOf } from "@/data/store";
import type { Customer, Invoice } from "@/data/types";

export function toInvoiceData(inv: Invoice, customer: Customer | undefined, today: string): InvoiceData {
  const state = statusOf(inv, today);
  const party = customer
    ? { name: customer.name, attention: `Attn: ${customer.contact}`, addressLines: customer.addressLines, email: customer.email, phone: customer.phone }
    : { name: "Unknown customer" };
  return {
    number: inv.number,
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    paymentTerms: customer ? `Net ${customer.terms}` : undefined,
    poNumber: inv.reference,
    status: state,
    paidDate: inv.paidDate,
    billTo: party,
    items: inv.lines.map((l) => ({ sku: l.sku, description: l.description, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, taxRate: l.taxRate ?? 0 })),
    amountPaid: inv.status === "paid" ? undefined : 0,
    notes: inv.notes,
    terms: "Payment is due by the date above. Please quote the invoice number with your payment.",
  };
}

export function InvoicePrint({ invoice, customer, today, open, onOpenChange }: { invoice: Invoice; customer: Customer | undefined; today: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <DocumentPreview
      open={open}
      onOpenChange={onOpenChange}
      filename={invoice.number}
      paper="letter"
      title={`${invoice.number} — ${customer?.name ?? ""}`}
      description="The preview is the printout. Print it, or save it as a PDF from the print dialog."
      document={<InvoiceDocument invoice={toInvoiceData(invoice, customer, today)} company={COMPANY} />}
    />
  );
}
