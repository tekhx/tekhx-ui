"use client";
/* The invoices list. Its search, sort, filters and page live in the address
 * (/invoices?status=overdue&sort=-total); an invoice opens in a modal over the list
 * (/invoices?invoice=INV-1032), and so does a new one (/invoices?new=1). */
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import {
  Avatar, Button, DataTable, PageHeader, Skeleton, StatCard, StatusBadge, formatDate, toast,
  CheckCircleIcon, CopyIcon, EyeIcon, PlusIcon, PrinterIcon, TrashIcon, type DataTableColumn, type RowAction,
} from "@/tekhx-ui";
import { api, invoiceRows, nextNumber, useData } from "@/data/store";
import type { InvoiceRow } from "@/data/types";
import { usePageTitle } from "@/lib/nav";
import { useRecordParam, useTableUrl } from "@/lib/url";
import { InvoiceDialog } from "./InvoiceDialog";

/* The print preview (and the documents kit) downloads the first time someone prints. */
const InvoicePrint = lazy(() => import("./InvoicePrint").then((m) => ({ default: m.InvoicePrint })));

const STATES = [
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Awaiting payment" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

/** The columns. `open` opens a row's invoice over the list, keeping the list's filters. */
const makeColumns = (open: (number: string) => void): DataTableColumn<InvoiceRow>[] => [
  {
    id: "number", header: "Invoice", width: 120, hideable: false, filter: { type: "text" }, copyable: true,
    // A real link (Ctrl+click opens a tab); a plain click opens the modal in place.
    cell: (r) => (
      <a className="app-link" href={`/invoices?invoice=${r.number}`}
        onClick={(e) => { e.stopPropagation(); if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); open(r.number); }}>
        {r.number}
      </a>
    ),
  },
  {
    id: "customer", header: "Customer", minWidth: 200, filter: { type: "select" },
    cell: (r) => <span className="app-who"><Avatar name={r.customer} size="xs" shape="square" />{r.customer}</span>,
  },
  { id: "reference", header: "Their PO", width: 120, defaultHidden: true },
  { id: "issueDate", header: "Issued", type: "date", width: 130 },
  {
    id: "dueDate", header: "Due", type: "date", width: 150,
    cell: (r) => <span className="app-due">{formatDate(r.dueDate)}{r.daysLate ? <span className="app-late">{r.daysLate}d late</span> : null}</span>,
  },
  {
    id: "status", header: "Status", width: 160, accessor: (r) => r.state, filter: { type: "select", options: STATES },
    cell: (r) => <StatusBadge status={r.state} label={STATES.find((s) => s.value === r.state)?.label} />,
    exportValue: (r) => STATES.find((s) => s.value === r.state)?.label,
  },
  { id: "total", header: "Amount", type: "money", width: 140, footer: "sum" },
];

export function Invoices() {
  usePageTitle("Invoices");
  const data = useData();
  const record = useRecordParam("invoice");
  const openRef = useRef(record.open);
  openRef.current = record.open;
  const columns = useMemo(() => makeColumns((n) => openRef.current(n)), []);
  const table = useTableUrl(columns, { id: "issueDate", direction: "desc" });
  const draft = useRecordParam("new");
  const creating = draft.value === "1";
  const [printing, setPrinting] = useState<string | null>(null);
  const rows = useMemo(() => (data ? invoiceRows(data) : []), [data]);

  if (!data) return <ListLoading />;

  const sum = (list: InvoiceRow[]) => list.reduce((a, r) => a + r.total, 0);
  const open = rows.filter((r) => r.state === "sent" || r.state === "overdue");
  const overdue = rows.filter((r) => r.state === "overdue");
  const drafts = rows.filter((r) => r.state === "draft");

  const remove = (r: InvoiceRow) => {
    const gone = api.remove(r.number);
    toast(`${r.number} deleted`, { description: r.customer, action: gone ? { label: "Undo", onClick: () => api.restore(gone) } : undefined });
  };
  const rowActions = (r: InvoiceRow): RowAction[] => [
    { label: "Open", icon: <EyeIcon />, inline: true, onSelect: () => record.open(r.number) },
    { label: "Print or save PDF", icon: <PrinterIcon />, inline: true, onSelect: () => setPrinting(r.number) },
    { label: "Mark as paid", icon: <CheckCircleIcon />, hidden: r.state === "paid" || r.state === "draft", onSelect: () => { api.markPaid(r.number); toast.success(`${r.number} marked as paid`, { description: r.customer }); } },
    { label: "Copy number", icon: <CopyIcon />, onSelect: () => { void navigator.clipboard?.writeText(r.number); toast.success("Copied", { description: r.number }); } },
    { label: "Delete", icon: <TrashIcon />, tone: "danger", separator: true, onSelect: () => remove(r) },
  ];
  const printed = printing ? data.invoices.find((i) => i.number === printing) : undefined;

  return (
    <div className="app-page">
      <PageHeader
        title="Invoices"
        description="Everything billed, what is still owed and what is late."
        actions={<Button startIcon={<PlusIcon />} onClick={() => draft.open("1")}>New invoice</Button>}
      />

      <div className="app-stats app-stats-3">
        <StatCard label="Awaiting payment" icon="clock" value={sum(open)} format="money" footer={`${open.length} open`} href="/invoices?status=sent,overdue" />
        <StatCard label="Overdue" icon="alert-circle" value={sum(overdue)} format="money" goodWhen="down" footer={`${overdue.length} past due`} href="/invoices?status=overdue" />
        <StatCard label="Drafts" icon="file-text" value={drafts.length} footer={drafts.length ? `${drafts.length === 1 ? "One" : drafts.length} to finish and send` : "Nothing waiting"} href="/invoices?status=draft" />
      </div>

      <DataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.number}
        noun={{ one: "invoice", other: "invoices" }}
        {...table}
        searchPlaceholder="Search invoices, customers, POs…"
        onRowClick={(r) => record.open(r.number)}
        rowActions={rowActions}
        exportable={{ filename: "invoices" }}
        storageKey="app-invoices-columns"
        defaultPageSize={20}
      />

      <InvoiceDialog
        key={record.value ?? (creating ? "new" : "closed")}
        open={!!record.value || creating}
        invoice={record.value ? data.invoices.find((i) => i.number === record.value) ?? null : null}
        missing={!!record.value && !data.invoices.some((i) => i.number === record.value)}
        newNumber={nextNumber(data)}
        customers={data.customers}
        today={data.today}
        onClose={record.value ? record.close : draft.close}
        onPrint={(n) => setPrinting(n)}
      />
      {printed ? <Suspense><InvoicePrint invoice={printed} today={data.today} customer={data.customers.find((c) => c.id === printed.customerId)} open onOpenChange={(o) => { if (!o) setPrinting(null); }} /></Suspense> : null}
    </div>
  );
}

function ListLoading() {
  return (
    <div className="app-page" aria-busy="true">
      <Skeleton width={180} height={28} />
      <div className="app-stats app-stats-3">{[0, 1, 2].map((i) => <Skeleton key={i} height={112} radius={10} />)}</div>
      <Skeleton height={520} radius={10} />
    </div>
  );
}
