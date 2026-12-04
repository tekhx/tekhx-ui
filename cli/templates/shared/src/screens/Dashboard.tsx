"use client";
/* The first page after sign-in: how money is doing, what needs attention, what just happened. */
import { useMemo } from "react";
import {
  Avatar, BarChart, Button, Card, DataTable, EmptyState, PageHeader, Skeleton, StatCard, StatusBadge, formatDate, formatMoney, toast,
  PlusIcon, type DataTableColumn,
} from "@/tekhx-ui";
import { daysBetween, invoiceRows, useData, type Data } from "@/data/store";
import type { InvoiceRow } from "@/data/types";
import { Link, useGo, usePageTitle } from "@/lib/nav";

const monthKey = (iso: string) => iso.slice(0, 7);
const monthLabel = (key: string) => new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(`${key}-15T12:00:00`));

/** The last six full months, oldest first: what was invoiced and what came in. */
function months(d: Data, rows: InvoiceRow[]) {
  const [y, m] = d.today.split("-").map(Number);
  const keys = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(y!, m! - 1 - (6 - i), 15);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
  });
  return keys.map((key) => ({
    key,
    month: monthLabel(key),
    invoiced: rows.filter((r) => r.status !== "draft" && monthKey(r.issueDate) === key).reduce((a, r) => a + r.total, 0),
    collected: rows.filter((r) => r.paidDate && monthKey(r.paidDate) === key).reduce((a, r) => a + r.total, 0),
  }));
}

const recentColumns: DataTableColumn<InvoiceRow>[] = [
  { id: "number", header: "Invoice", width: 110, filter: false, cell: (r) => <Link className="app-link" href={`/invoices?invoice=${r.number}`} onClick={(e) => e.stopPropagation()}>{r.number}</Link> },
  { id: "customer", header: "Customer", filter: false, cell: (r) => <span className="app-who"><Avatar name={r.customer} size="xs" shape="square" />{r.customer}</span> },
  { id: "issueDate", header: "Issued", type: "date", filter: false },
  { id: "status", header: "Status", accessor: (r) => r.state, filter: false, cell: (r) => <StatusBadge status={r.state} /> },
  { id: "total", header: "Amount", type: "money", filter: false },
];

export function Dashboard() {
  usePageTitle("Dashboard");
  const data = useData();
  const go = useGo();
  const rows = useMemo(() => (data ? invoiceRows(data) : []), [data]);

  if (!data) return <DashboardLoading />;

  const series = months(data, rows);
  /* Rolling 30-day windows, newest last: the figure is never a half-empty calendar month. */
  const windows = Array.from({ length: 6 }, (_, i) => {
    const end = 30 * (5 - i);
    return rows.filter((r) => r.paidDate && daysBetween(r.paidDate, data.today) >= end && daysBetween(r.paidDate, data.today) < end + 30).reduce((a, r) => a + r.total, 0);
  });
  const now = windows[5]!, before = windows[4]!;
  const open = rows.filter((r) => r.state === "sent" || r.state === "overdue");
  const overdue = rows.filter((r) => r.state === "overdue").sort((a, b) => b.daysLate - a.daysLate);
  const recentPaid = rows.filter((r) => r.paidDate && daysBetween(r.paidDate, data.today) <= 90);
  const avgDays = recentPaid.length ? Math.round(recentPaid.reduce((a, r) => a + daysBetween(r.issueDate, r.paidDate!), 0) / recentPaid.length) : 0;
  const sum = (list: InvoiceRow[]) => list.reduce((a, r) => a + r.total, 0);
  const recent = [...rows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);

  return (
    <div className="app-page">
      <PageHeader
        title="Dashboard"
        description={`Where your money stands on ${formatDate(data.today, { weekday: "long", month: "long", day: "numeric" })}.`}
        actions={<Button startIcon={<PlusIcon />} onClick={() => go.push("/invoices?new=1")}>New invoice</Button>}
      />

      <div className="app-stats">
        <StatCard label="Collected, last 30 days" icon="wallet" value={now} format="money"
          delta={before ? (now - before) / before : undefined} deltaLabel="vs the 30 days before" trend={windows} />
        <StatCard label="Awaiting payment" icon="clock" value={sum(open)} format="money" href="/invoices?status=sent,overdue"
          footer={`${open.length} open ${open.length === 1 ? "invoice" : "invoices"}`} />
        <StatCard label="Overdue" icon="alert-circle" value={sum(overdue)} format="money" goodWhen="down" href="/invoices?status=overdue"
          footer={overdue.length ? `${overdue.length} past due · oldest ${overdue[0]!.daysLate} days` : "Nothing is late"} />
        <StatCard label="Average days to pay" icon="calendar-days" value={avgDays} footer="Issue to payment, last 90 days" />
      </div>

      <div className="app-split">
        <Card.Root className="app-chart-card">
          <Card.Content className="app-chart">
            <BarChart
              title="Invoiced and collected" description="The last six full months" data={series} x="month" xLabel="Month" format="money" height={260}
              series={[{ key: "invoiced", label: "Invoiced" }, { key: "collected", label: "Collected" }]}
            />
          </Card.Content>
        </Card.Root>

        <Card.Root className="app-attention">
          <Card.Header>
            <Card.Title>Needs attention</Card.Title>
            <Card.Description>The longest overdue first.</Card.Description>
          </Card.Header>
          <Card.Content>
            {overdue.length ? (
              <ul className="app-attention-list">
                {overdue.slice(0, 5).map((r) => (
                  <li key={r.number} className="app-attention-row">
                    <span className="app-attention-main">
                      <Link className="app-link" href={`/invoices?invoice=${r.number}`}>{r.customer}</Link>
                      <span className="app-muted">{r.number} · due {formatDate(r.dueDate)} · {r.daysLate} {r.daysLate === 1 ? "day" : "days"} late</span>
                    </span>
                    <span className="app-attention-end">
                      <strong className="app-num">{formatMoney(r.total)}</strong>
                      <Button size="sm" variant="outline" onClick={() => toast.success(`Reminder sent for ${r.number}`, { description: `To ${data.customers.find((c) => c.id === r.customerId)?.email ?? r.customer}` })}>Remind</Button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState size="sm" icon="check-circle" title="Nothing overdue" description="Every sent invoice is within its terms." />
            )}
          </Card.Content>
        </Card.Root>
      </div>

      <DataTable
        title="Recent activity"
        description="The invoices changed most recently."
        actions={<Link className="app-link" href="/invoices">All invoices</Link>}
        data={recent}
        columns={recentColumns}
        getRowId={(r) => r.number}
        searchable={false}
        paginated={false}
        columnChooser={false}
        onRowClick={(r) => go.push(`/invoices?invoice=${r.number}`)}
        noun={{ one: "invoice", other: "invoices" }}
      />
    </div>
  );
}

function DashboardLoading() {
  return (
    <div className="app-page" aria-busy="true">
      <Skeleton width={220} height={28} />
      <div className="app-stats">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={112} radius={10} />)}</div>
      <div className="app-split"><Skeleton height={320} radius={10} /><Skeleton height={320} radius={10} /></div>
      <Skeleton height={300} radius={10} />
    </div>
  );
}
