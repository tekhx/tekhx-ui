"use client";
/* One invoice in a modal over the list: edit it, or write a new one. Save sends it through
 * `api.save` (src/data/store.ts); closing with unsaved changes asks first. */
import { useState, type FormEvent } from "react";
import {
  Button, ConfirmDialog, DatePicker, Dialog, EmptyState, Field, FormLayout, Input, LineItemsEditor, Select, StatusBadge, Textarea, formatDate, formatDateTime, toast,
  PrinterIcon, SaveIcon, type LineItem,
} from "@/tekhx-ui";
import { CATALOG, addDays } from "@/data/sample";
import { api, statusOf } from "@/data/store";
import type { Customer, Invoice, StoredStatus } from "@/data/types";

const TAX_RATES = [{ label: "None", value: 0 }, { label: "8%", value: 8 }];
const STATUSES: { value: StoredStatus; label: string }[] = [
  { value: "draft", label: "Draft — not sent yet" },
  { value: "sent", label: "Sent — awaiting payment" },
  { value: "paid", label: "Paid" },
];

type Props = {
  open: boolean;
  /** The invoice to edit; null for a new one. */
  invoice: Invoice | null;
  /** The address named an invoice that does not exist. */
  missing: boolean;
  newNumber: string;
  customers: Customer[];
  today: string;
  onClose: () => void;
  onPrint: (number: string) => void;
};

export function InvoiceDialog({ open, invoice, missing, newNumber, customers, today, onClose, onPrint }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [dirty, setDirty] = useState(false);
  const close = () => (dirty ? setConfirm(true) : onClose());
  const label = invoice ? `Invoice ${invoice.number}` : missing ? "Invoice not found" : "New invoice";
  return (
    <>
      <Dialog.Root open={open} onOpenChange={(o) => { if (!o) close(); }}>
        <Dialog.Content size="xl" aria-label={label} className="app-record">
          {missing ? (
            <Dialog.Body>
              <EmptyState icon="file-text" title="There is no invoice by that number" description="It may have been deleted, or the link was copied only in part." action={<Button onClick={onClose}>Back to the list</Button>} />
            </Dialog.Body>
          ) : open ? (
            <InvoiceForm invoice={invoice} newNumber={newNumber} customers={customers} today={today} onDirty={setDirty} onDone={onClose} onCancel={close} onPrint={onPrint} />
          ) : null}
        </Dialog.Content>
      </Dialog.Root>
      <ConfirmDialog
        open={confirm} onOpenChange={setConfirm} tone="danger" confirmLabel="Discard changes" cancelLabel="Keep editing"
        title="Discard your changes?" description="What you typed in this invoice has not been saved."
        onConfirm={() => { setDirty(false); onClose(); }}
      />
    </>
  );
}

function InvoiceForm({ invoice, newNumber, customers, today, onDirty, onDone, onCancel, onPrint }: {
  invoice: Invoice | null; newNumber: string; customers: Customer[]; today: string;
  onDirty: (d: boolean) => void; onDone: () => void; onCancel: () => void; onPrint: (n: string) => void;
}) {
  const isNew = !invoice;
  const [form, setForm] = useState<Invoice>(() => invoice ?? {
    number: newNumber, customerId: "", issueDate: today, dueDate: addDays(today, 30), status: "draft",
    lines: [{ id: "new-1", description: "", quantity: 1, unitPrice: 0, taxRate: 0 }], updatedAt: today,
  });
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<Invoice>) => { setForm((f) => ({ ...f, ...patch })); onDirty(true); };
  const customer = customers.find((c) => c.id === form.customerId);

  const errors = {
    customerId: form.customerId ? undefined : "Pick who this invoice is for.",
    dueDate: form.dueDate < form.issueDate ? "The due date is before the issue date." : undefined,
    lines: form.lines.some((l) => l.description.trim() && l.quantity > 0) ? undefined : "Add at least one item with a quantity.",
  };
  const lineErrors = Object.fromEntries(form.lines.filter((l) => !l.description.trim() && l.unitPrice > 0).map((l) => [l.id, { description: "Name the item, or remove the line" }]));
  const invalid = Object.values(errors).some(Boolean) || Object.keys(lineErrors).length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (invalid) return;
    setSaving(true);
    const saved = await api.save({ ...form, paidDate: form.status === "paid" ? form.paidDate ?? today : undefined, lines: form.lines.filter((l) => l.description.trim()) });
    setSaving(false);
    onDirty(false);
    toast.success(isNew ? `${saved.number} created` : `${saved.number} saved`, { description: customer?.name });
    onDone();
  };

  const state = statusOf(form, today);
  return (
    <form className="app-record-form" onSubmit={submit} noValidate>
      <Dialog.Header>
        <Dialog.Title>
          <span className="app-record-title">{isNew ? "New invoice" : form.number}{isNew ? null : <StatusBadge status={state} />}</span>
        </Dialog.Title>
        <Dialog.Description>
          {isNew ? `It will be ${form.number}. Save it as a draft, or as sent once it has gone out.` : `${customer?.name ?? "No customer"} · issued ${formatDate(form.issueDate)} · last changed ${formatDateTime(form.updatedAt)}`}
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Body>
        <FormLayout.Root>
          <FormLayout.Section title="Bill to">
            <FormLayout.Grid columns={2}>
              <Field label="Customer" required error={tried ? errors.customerId : undefined}>
                <Select
                  searchable placeholder="Search customers…" value={form.customerId || null}
                  options={customers.map((c) => ({ value: c.id, label: c.name, description: c.contact }))}
                  onValueChange={(v) => {
                    const c = customers.find((x) => x.id === v);
                    set({ customerId: v ?? "", ...(isNew && c ? { dueDate: addDays(form.issueDate, c.terms) } : {}) });
                  }}
                />
              </Field>
              <Field label="Their PO number" hint="Printed on the invoice when given">
                <Input value={form.reference ?? ""} onChange={(e) => set({ reference: e.target.value })} placeholder="PO-4521" />
              </Field>
            </FormLayout.Grid>
            <FormLayout.Grid columns={3}>
              <Field label="Issued" required><DatePicker value={form.issueDate} onValueChange={(v) => v && set({ issueDate: v })} /></Field>
              <Field label="Due" required error={tried ? errors.dueDate : undefined} hint={customer ? `${customer.name} pays in ${customer.terms} days` : undefined}>
                <DatePicker value={form.dueDate} onValueChange={(v) => v && set({ dueDate: v })} />
              </Field>
              <Field label="Status">
                <Select value={form.status} options={STATUSES} onValueChange={(v) => v && set({ status: v as StoredStatus })} />
              </Field>
            </FormLayout.Grid>
          </FormLayout.Section>
          <FormLayout.Section title="Items">
            <LineItemsEditor
              value={form.lines}
              onValueChange={(lines: LineItem[]) => set({ lines })}
              catalog={CATALOG}
              taxRates={TAX_RATES}
              createLine={() => ({ quantity: 1, unitPrice: 0, taxRate: 0 })}
              minLines={1}
              itemPlaceholder="Search what you sell, or type anything…"
              errors={tried ? lineErrors : undefined}
              error={tried ? errors.lines : undefined}
              totals
              totalsLabels={{ tax: "Sales tax", total: "Total due" }}
            />
          </FormLayout.Section>
          <FormLayout.Section title="Notes">
            <Field label="Note to the customer" hint="Printed under the items">
              <Textarea rows={2} value={form.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder="Thank you for your business." />
            </Field>
          </FormLayout.Section>
          <FormLayout.Actions sticky start={isNew ? undefined : <Button type="button" variant="ghost" startIcon={<PrinterIcon />} onClick={() => onPrint(form.number)}>Print</Button>}>
            <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
            <Button type="submit" startIcon={<SaveIcon />} loading={saving}>{isNew ? "Create invoice" : "Save changes"}</Button>
          </FormLayout.Actions>
        </FormLayout.Root>
      </Dialog.Body>
    </form>
  );
}
