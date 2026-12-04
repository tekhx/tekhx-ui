"use client";
/* The frame around every signed-in page: the sidebar (with its four queue shortcuts), the top
 * bar (search, notifications, theme, account) and the footer. Add a page: add its link to NAV
 * and its title to TITLES. */
import { Suspense, useCallback, useState, type ReactElement, type ReactNode } from "react";
import {
  AppShell, Avatar, Breadcrumbs, Button, CommandPalette, DropdownMenu, Icon, IconButton, Kbd, Popover, Skeleton, formatDate, toast, useTheme,
  BellIcon, MoonIcon, SearchIcon, SunIcon, type CommandGroup, type IconName,
} from "@/tekhx-ui";
import { APP_NAME, COMPANY, Logo, USER } from "@/brand";
import { invoiceRows, queues, useData, type Data } from "@/data/store";
import { Link, useGo, useParams, usePath } from "@/lib/nav";

/* ── navigation ──────────────────────────────────────────────────────────── */
type Leaf = { label: string; href: string; icon?: IconName; count?: (q: ReturnType<typeof queues>) => number };
type Menu = { label: string; icon: IconName; items: Leaf[]; count?: Leaf["count"] };
const NAV: { group: string; items: (Leaf | Menu)[] }[] = [
  { group: "Overview", items: [{ label: "Dashboard", href: "/", icon: "dashboard" }] },
  { group: "Sales", items: [
    { label: "Invoices", icon: "file-text", count: (q) => q.overdue, items: [
      { label: "All invoices", href: "/invoices" },
      { label: "Awaiting payment", href: "/invoices?status=sent", count: (q) => q.open - q.overdue },
      { label: "Overdue", href: "/invoices?status=overdue", count: (q) => q.overdue },
      { label: "Drafts", href: "/invoices?status=draft", count: (q) => q.drafts },
      { label: "Paid", href: "/invoices?status=paid" },
    ] },
  ] },
  { group: "Workspace", items: [{ label: "Settings", href: "/settings", icon: "settings" }] },
];
/** Page titles for the breadcrumb. */
const TITLES: Record<string, string> = { "/": "Dashboard", "/invoices": "Invoices", "/settings": "Settings" };
/** Params that pick a record or a view of a list, not which list a link means. */
const LOCAL = new Set(["invoice", "new", "q", "sort", "page"]);

/** A link is lit when its path and its list filters match the address. */
function isHere(href: string, path: string, params: URLSearchParams) {
  const u = new URL(href, "http://x");
  if (u.pathname !== path) return false;
  const key = (q: URLSearchParams) => [...q].filter(([k]) => !LOCAL.has(k)).map(([k, v]) => `${k}=${v}`).sort().join("&");
  return key(u.searchParams) === key(params);
}

function navItems(entries: (Leaf | Menu)[], path: string, params: URLSearchParams, q: ReturnType<typeof queues>): ReactElement[] {
  return entries.map((e) => ("items" in e
    ? <AppShell.NavMenu key={e.label} icon={e.icon} label={e.label} count={e.count?.(q) || undefined}>{navItems(e.items, path, params, q)}</AppShell.NavMenu>
    : <AppShell.NavItem key={e.label} href={e.href} icon={e.icon} active={isHere(e.href, path, params)} count={e.count?.(q) || undefined}>{e.label}</AppShell.NavItem>));
}

function Nav({ data, params }: { data: Data | null; params: URLSearchParams }) {
  const path = usePath();
  const q = queues(data);
  return <>{NAV.map((g) => <AppShell.NavGroup key={g.group} label={g.group}>{navItems(g.items, path, params, q)}</AppShell.NavGroup>)}</>;
}
/** Reads the query string (so a filtered list lights its own link). */
function NavWithParams({ data }: { data: Data | null }) {
  return <Nav data={data} params={useParams()} />;
}

/* ── the frame ───────────────────────────────────────────────────────────── */
export function AppFrame({ children }: { children: ReactNode }) {
  const data = useData();
  const path = usePath();
  const go = useGo();
  const [searchOpen, setSearchOpen] = useState(false);
  const q = queues(data);

  return (
    // The sidebar's links and shortcuts go through the app's router: a click changes the page, no reload.
    <AppShell.Root storageKey="app-sidebar" linkComponent={Link}>
      <AppShell.Sidebar
        brand={<Link href="/" className="app-brand"><Logo size={28} /><span className="app-brand-name tx-nav-label">{APP_NAME}</span></Link>}
        header={
          <AppShell.Shortcuts items={[
            { icon: "alert-circle", label: "Overdue invoices", count: q.overdue, href: "/invoices?status=overdue" },
            { icon: "clock", label: "Due in the next 7 days", count: q.dueSoon, href: "/invoices?status=sent&sort=dueDate" },
            { icon: "file-text", label: "Drafts to send", count: q.drafts, href: "/invoices?status=draft" },
            { icon: "send", label: "Awaiting payment", count: q.open - q.overdue, href: "/invoices?status=sent" },
          ]} />
        }
      >
        <Suspense fallback={<Nav data={data} params={new URLSearchParams()} />}>
          <NavWithParams data={data} />
        </Suspense>
      </AppShell.Sidebar>
      <AppShell.Main>
        <AppShell.Topbar>
          <Breadcrumbs className="app-crumbs" items={[{ label: APP_NAME, href: "/" }, { label: TITLES[path] ?? "Not found" }]} renderLink={(p) => <Link {...p} />} />
          <div className="app-top-end">
            <button type="button" className="app-search" onClick={() => setSearchOpen(true)} aria-label="Search pages, invoices and actions">
              <SearchIcon size={15} /><span className="app-search-text">Search…</span><Kbd keys="ctrl+k" size="sm" />
            </button>
            <IconButton className="app-search-icon" label="Search" onClick={() => setSearchOpen(true)}><SearchIcon /></IconButton>
            <Notifications data={data} />
            <ThemeButton />
            <AccountMenu onSignOut={() => go.push("/sign-in")} />
          </div>
        </AppShell.Topbar>
        <AppShell.Content>{children}</AppShell.Content>
        <AppShell.Footer
          start={<span>© {new Date().getFullYear()} {COMPANY.name}</span>}
          end={<><a href={`mailto:${COMPANY.email}`}>Help</a><span className="app-muted">v0.1.0</span></>}
        />
      </AppShell.Main>
      <Palette open={searchOpen} onOpenChange={setSearchOpen} data={data} />
    </AppShell.Root>
  );
}

/** A page's outline while its code or data is on the way. */
export function PageLoading() {
  return (
    <div className="app-page" aria-busy="true">
      <Skeleton width={220} height={28} />
      <div className="app-stats">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={112} radius={10} />)}</div>
      <Skeleton height={420} radius={10} />
    </div>
  );
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(dark ? "light" : "dark")}>{dark ? <SunIcon /> : <MoonIcon />}</IconButton>;
}

/* ── notifications ───────────────────────────────────────────────────────── */
type Note = { id: string; icon: IconName; tone: "danger" | "success" | "accent"; text: ReactNode; when: string; href: string };

function notesFrom(data: Data | null): Note[] {
  if (!data) return [];
  const rows = invoiceRows(data);
  const overdue = rows.filter((r) => r.state === "overdue").sort((a, b) => b.daysLate - a.daysLate).slice(0, 4).map((r): Note => ({
    id: `late-${r.number}`, icon: "alert-circle", tone: "danger", href: `/invoices?invoice=${r.number}`,
    text: <><strong>{r.number}</strong> for {r.customer} is {r.daysLate} {r.daysLate === 1 ? "day" : "days"} late</>, when: `Was due ${formatDate(r.dueDate)}`,
  }));
  const paid = rows.filter((r) => r.status === "paid" && r.paidDate && r.paidDate >= new Date(Date.parse(data.today) - 10 * 86_400_000).toISOString().slice(0, 10))
    .slice(0, 3).map((r): Note => ({
      id: `paid-${r.number}`, icon: "check-circle", tone: "success", href: `/invoices?invoice=${r.number}`,
      text: <><strong>{r.customer}</strong> paid {r.number}</>, when: `Paid ${formatDate(r.paidDate)}`,
    }));
  return [...overdue, ...paid];
}

function Notifications({ data }: { data: Data | null }) {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<Set<string>>(() => new Set());
  const go = useGo();
  const notes = notesFrom(data);
  const unread = notes.filter((n) => !read.has(n.id)).length;
  const openNote = (n: Note) => { setRead((s) => new Set(s).add(n.id)); setOpen(false); go.push(n.href); };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <IconButton label={unread ? `Notifications, ${unread} unread` : "Notifications"} count={unread} max={9}><BellIcon /></IconButton>
      </Popover.Trigger>
      <Popover.Content align="end" className="app-inbox" aria-label="Notifications">
        <div className="app-inbox-head">
          <strong>Notifications</strong>
          <Button size="sm" variant="ghost" disabled={!unread} onClick={() => { setRead(new Set(notes.map((n) => n.id))); toast.success("All caught up"); }}>Mark all as read</Button>
        </div>
        {notes.length ? (
          <ul className="app-inbox-list">
            {notes.map((n) => (
              <li key={n.id} className="app-inbox-li">
                <button type="button" className="app-inbox-item" data-unread={read.has(n.id) ? undefined : ""} onClick={() => openNote(n)}>
                  <span className="app-inbox-icon" data-tone={n.tone}><Icon name={n.icon} size={16} /></span>
                  <span className="app-inbox-text"><span>{n.text}</span><span className="app-muted">{n.when}</span></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="app-inbox-empty"><Icon name="check-circle" size={20} /> Nothing new. You are all caught up.</p>
        )}
      </Popover.Content>
    </Popover.Root>
  );
}

/* ── account ─────────────────────────────────────────────────────────────── */
function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  const go = useGo();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton label="Account"><Avatar name={USER.name} size="sm" /></IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" className="app-account">
        <div className="app-account-head">
          <Avatar name={USER.name} />
          <span className="app-account-who"><strong>{USER.name}</strong><span className="app-muted">{USER.email}</span></span>
        </div>
        <DropdownMenu.Separator />
        <DropdownMenu.Item icon={<Icon name="settings" />} onSelect={() => go.push("/settings")}>Settings</DropdownMenu.Item>
        <DropdownMenu.Item icon={<Icon name="life-buoy" />} onSelect={() => { window.location.href = `mailto:${COMPANY.email}`; }}>Help</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item icon={<Icon name="log-out" />} onSelect={onSignOut}>Sign out</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/* ── command palette (Ctrl+K or /) ───────────────────────────────────────── */
function Palette({ open, onOpenChange, data }: { open: boolean; onOpenChange: (o: boolean) => void; data: Data | null }) {
  const go = useGo();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const rows = data ? invoiceRows(data) : [];
  const navigate = useCallback((href: string) => go.push(href), [go]);
  const groups: CommandGroup[] = [
    { heading: "Actions", items: [
      { id: "new", label: "New invoice", icon: "plus", keywords: ["create", "bill"], href: "/invoices?new=1" },
      { id: "overdue", label: "Overdue invoices", icon: "alert-circle", keywords: ["late", "collect"], href: "/invoices?status=overdue" },
      { id: "theme", label: dark ? "Switch to light theme" : "Switch to dark theme", icon: dark ? "sun" : "moon", keywords: ["dark mode", "appearance"], onSelect: () => setTheme(dark ? "light" : "dark") },
      { id: "sign-out", label: "Sign out", icon: "log-out", href: "/sign-in" },
    ] },
    { heading: "Pages", items: [
      { id: "p-home", label: "Dashboard", icon: "dashboard", href: "/" },
      { id: "p-invoices", label: "Invoices", icon: "file-text", href: "/invoices" },
      { id: "p-settings", label: "Settings", icon: "settings", keywords: ["company", "preferences"], href: "/settings" },
    ] },
    { heading: "Invoices", searchOnly: true, limit: 6, items: rows.map((r) => ({
      id: r.number, label: r.number, hint: r.customer, icon: "file-text" as IconName, keywords: [r.customer, r.state], href: `/invoices?invoice=${r.number}`,
    })) },
  ];
  return (
    <CommandPalette
      open={open} onOpenChange={onOpenChange} groups={groups} shortcut={["mod+k", "/"]} storageKey="app-palette"
      placeholder="Search pages, invoices and actions…" onNavigate={navigate}
    />
  );
}
