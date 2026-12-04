"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { Portal } from "../../lib/portal";
import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon, InfoIcon, XIcon } from "../icon";

/* ── The store ──────────────────────────────────────────────────────────────
   A tiny module-level store: `toast()` works from anywhere (an event handler,
   a fetch helper) and `<Toaster />` subscribes to it. No provider. */

export type ToastType = "default" | "success" | "error" | "warning" | "info" | "loading";

export type ToastAction = {
  label: string;
  /** Runs on press. The toast then closes, unless you call `event.preventDefault()`. */
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
};

export type ToastOptions = {
  /** Reuse an id to update a toast in place (a "Saving…" that becomes "Saved"). */
  id?: string;
  description?: ReactNode;
  /** One button in the toast — "Undo", "View". */
  action?: ToastAction;
  /** Milliseconds on screen. Default 5000, 8000 with an action, never for "loading". `Infinity` keeps it until dismissed. */
  duration?: number;
  /** Called when it closes, by any means. */
  onDismiss?: () => void;
};

export type ToastData = ToastOptions & {
  id: string;
  type: ToastType;
  title: ReactNode;
  /** False while the closing animation plays. */
  open: boolean;
  /** Changes on every update, which restarts the timer. */
  version: number;
};

type Snapshot = { toasts: ToastData[]; toasters: symbol[] };

let snapshot: Snapshot = { toasts: [], toasters: [] };
const listeners = new Set<() => void>();
let counter = 0;
const MAX_KEPT = 50;

function emit(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

const getSnapshot = () => snapshot;

function upsert(type: ToastType, title: ReactNode, opts: ToastOptions = {}): string {
  const id = opts.id ?? `tx-toast-${++counter}`;
  const existing = snapshot.toasts.find((t) => t.id === id);
  if (existing) {
    emit({ toasts: snapshot.toasts.map((t) => (t.id === id ? { ...t, ...opts, id, type, title, open: true, version: t.version + 1 } : t)) });
  } else {
    // With no Toaster on the page, nothing would ever show or expire it: keep the store bounded.
    const kept = snapshot.toasts.length >= MAX_KEPT ? snapshot.toasts.slice(1) : snapshot.toasts;
    emit({ toasts: [...kept, { ...opts, id, type, title, open: true, version: 0 }] });
  }
  return id;
}

function dismiss(id?: string) {
  const closing = snapshot.toasts.filter((t) => t.open && (id === undefined || t.id === id));
  if (!closing.length) return;
  emit({ toasts: snapshot.toasts.map((t) => (closing.includes(t) ? { ...t, open: false } : t)) });
  for (const t of closing) t.onDismiss?.();
  // No Toaster to play the exit and remove it: remove at once.
  if (snapshot.toasters.length === 0) remove(closing.map((t) => t.id));
}

function remove(ids: string[]) {
  emit({ toasts: snapshot.toasts.filter((t) => !ids.includes(t.id) || t.open) });
}

type PromiseMessages<T> = {
  loading: ReactNode;
  success: ReactNode | ((value: T) => ReactNode);
  error: ReactNode | ((error: unknown) => ReactNode);
  description?: ReactNode;
};

type ToastFn = {
  (title: ReactNode, opts?: ToastOptions): string;
  success: (title: ReactNode, opts?: ToastOptions) => string;
  error: (title: ReactNode, opts?: ToastOptions) => string;
  warning: (title: ReactNode, opts?: ToastOptions) => string;
  info: (title: ReactNode, opts?: ToastOptions) => string;
  loading: (title: ReactNode, opts?: ToastOptions) => string;
  /** Shows `loading` until the promise settles, then turns into `success` or `error`. Returns the same promise. */
  promise: <T>(promise: Promise<T>, messages: PromiseMessages<T>, opts?: ToastOptions) => Promise<T>;
  /** Close one toast, or every toast when no id is given. */
  dismiss: (id?: string) => void;
};

/**
 * Show a short notice. Needs one `<Toaster />` somewhere on the page; without one it does nothing.
 *
 *   toast.success("Invoice INV-2026-0142 sent", { description: "To accounts@northwind.example", action: { label: "Undo", onClick: unsend } });
 *   toast.promise(save(), { loading: "Saving…", success: "Saved", error: "Could not save" });
 */
export const toast: ToastFn = Object.assign((title: ReactNode, opts?: ToastOptions) => upsert("default", title, opts), {
  success: (title: ReactNode, opts?: ToastOptions) => upsert("success", title, opts),
  error: (title: ReactNode, opts?: ToastOptions) => upsert("error", title, opts),
  warning: (title: ReactNode, opts?: ToastOptions) => upsert("warning", title, opts),
  info: (title: ReactNode, opts?: ToastOptions) => upsert("info", title, opts),
  loading: (title: ReactNode, opts?: ToastOptions) => upsert("loading", title, opts),
  promise: <T,>(promise: Promise<T>, m: PromiseMessages<T>, opts: ToastOptions = {}) => {
    const id = upsert("loading", m.loading, { ...opts, description: m.description ?? opts.description });
    promise.then(
      (v) => { upsert("success", typeof m.success === "function" ? (m.success as (v: T) => ReactNode)(v) : m.success, { ...opts, id, description: opts.description }); },
      (e) => { upsert("error", typeof m.error === "function" ? (m.error as (e: unknown) => ReactNode)(e) : m.error, { ...opts, id, description: opts.description }); },
    );
    return promise;
  },
  dismiss,
});

/** Test helper: empty the store. Not exported from the package. */
export function resetToasts() {
  snapshot = { toasts: [], toasters: snapshot.toasters };
  for (const l of listeners) l();
}

/* ── Toaster ───────────────────────────────────────────────────────────── */

export type ToasterPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";

export type ToasterProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  ref?: Ref<HTMLElement>;
  /** Corner of the screen. Default "bottom-right". */
  position?: ToasterPosition;
  /** How many show in the stack; older ones wait behind. Default 3. */
  visibleToasts?: number;
  /** Show the stack spread out, not only on hover. Default false. */
  expand?: boolean;
  /** Show a × on every toast. Default true. */
  closeButton?: boolean;
  /** Gap to the screen edge, px. Default 16. */
  offset?: number;
  /** Key that moves focus to the newest toast. Default "F8". */
  hotkey?: string;
  /** Name of the region for screen readers. Default "Notifications". */
  label?: string;
};

const GAP = 10;
const PEEK = 12;
const EXIT_MS = 220;

/**
 * Renders the toasts. Put it once near the root of the app. When several are mounted,
 * only the most recent one renders, so a toast never shows twice.
 */
export function Toaster({
  position = "bottom-right", visibleToasts = 3, expand = false, closeButton = true, offset = 16, hotkey = "F8", label = "Notifications",
  className, style, ref, ...rest
}: ToasterProps) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [me] = useState(() => Symbol("toaster"));
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    emit({ toasters: [...snapshot.toasters, me] });
    return () => emit({ toasters: snapshot.toasters.filter((s) => s !== me) });
  }, [me]);

  // F8 jumps to the newest toast; Escape from inside closes it.
  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== hotkey) return;
      const first = list.current?.querySelector<HTMLElement>(".tx-toast");
      if (first) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hotkey]);

  const setHeight = useCallback((id: string, h: number) => setHeights((prev) => (prev[id] === h ? prev : { ...prev, [id]: h })), []);

  // Nothing pressed or focused in the region: let it collapse again.
  const toasts = snap.toasts;
  useEffect(() => { if (toasts.length === 0) { setHovered(false); setFocusWithin(false); } }, [toasts.length]);

  // Only the most recently mounted Toaster renders. The region stays mounted while empty,
  // which keeps screen-reader announcements reliable.
  if (snap.toasters[snap.toasters.length - 1] !== me) return null;

  const [y, x] = position.split("-") as ["top" | "bottom", "left" | "center" | "right"];
  const newestFirst = [...toasts].reverse();
  const live = newestFirst.filter((t) => t.open);
  const expanded = expand || hovered || focusWithin;
  const paused = hovered || focusWithin;
  const frontHeight = heights[live[0]?.id ?? ""] ?? 0;

  // Offsets: each toast's distance from the edge, counting only open toasts before it.
  let acc = 0;
  let liveIndex = 0;
  const layout = newestFirst.map((t) => {
    const index = t.open ? liveIndex++ : Math.max(0, liveIndex - 1);
    const lift = acc;
    if (t.open) acc += (heights[t.id] ?? 0) + GAP;
    return { t, index, lift };
  });
  const shown = Math.min(live.length, visibleToasts);
  const stackHeight = expanded ? Math.max(0, layout.filter((l) => l.t.open && l.index < visibleToasts).reduce((s, l) => s + (heights[l.t.id] ?? 0) + GAP, 0) - GAP) : frontHeight + Math.max(0, shown - 1) * PEEK;

  return (
    <Portal>
      <section
        ref={ref}
        aria-label={`${label} (${hotkey})`}
        tabIndex={-1}
        className={cn("tx-toaster", className)}
        data-y={y}
        data-x={x}
        data-expanded={expanded ? "" : undefined}
        style={{ "--_offset": `${offset}px`, ...style } as CSSProperties}
        {...rest}
      >
        {/* A plain stack, not a list: each toast is its own live region (role status / alert),
            which a list item may not be. */}
        <div
          ref={list}
          className="tx-toaster-list"
          style={{ height: stackHeight }}
          onPointerEnter={(e) => { if (e.pointerType !== "touch") setHovered(true); }}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocusWithin(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false); }}
        >
          {layout.map(({ t, index, lift }) => (
            <ToastItem
              key={t.id}
              data={t}
              index={index}
              lift={lift}
              front={index === 0 && t.open}
              hidden={index >= visibleToasts}
              maxIndex={visibleToasts - 1}
              expanded={expanded}
              paused={paused}
              frontHeight={frontHeight}
              closeButton={closeButton}
              x={x}
              y={y}
              onHeight={setHeight}
            />
          ))}
        </div>
      </section>
    </Portal>
  );
}

const ICONS: Partial<Record<ToastType, ReactNode>> = {
  success: <CheckCircleIcon size={18} />,
  error: <AlertCircleIcon size={18} />,
  warning: <AlertTriangleIcon size={18} />,
  info: <InfoIcon size={18} />,
  loading: (
    <svg className="tx-toast-spinner" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" opacity=".25" />
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  ),
};

type ItemProps = {
  data: ToastData;
  index: number;
  lift: number;
  front: boolean;
  hidden: boolean;
  maxIndex: number;
  expanded: boolean;
  paused: boolean;
  frontHeight: number;
  closeButton: boolean;
  x: "left" | "center" | "right";
  y: "top" | "bottom";
  onHeight: (id: string, h: number) => void;
};

function defaultDuration(t: ToastData) {
  if (t.duration !== undefined) return t.duration;
  if (t.type === "loading") return Infinity;
  return t.action ? 8000 : 5000;
}

function ToastItem({ data, index, lift, front, hidden, maxIndex, expanded, paused, frontHeight, closeButton, x, y, onHeight }: ItemProps) {
  const el = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [swipe, setSwipe] = useState<{ dx: number; out: boolean } | null>(null);
  const drag = useRef<{ x: number; y: number; id: number; t: number; active: boolean } | null>(null);

  // Measure the natural height: the body's, plus the border. (Collapsed, older toasts take the front one's height.)
  useLayoutEffect(() => {
    const node = el.current;
    const body = node?.firstElementChild as HTMLElement | null;
    if (!node || !body) return;
    const measure = () => onHeight(data.id, body.offsetHeight + (node.offsetHeight - node.clientHeight));
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(body);
    return () => ro?.disconnect();
  }, [data.id, data.version, onHeight]);

  // Enter on the next frame so the CSS transition runs from the off-screen start.
  useEffect(() => { const f = requestAnimationFrame(() => setMounted(true)); return () => cancelAnimationFrame(f); }, []);

  // The timer: counts down while visible, pauses on hover/focus or when the tab is hidden; restarts on update.
  const remaining = useRef(defaultDuration(data));
  const lastVersion = useRef(data.version);
  const [docHidden, setDocHidden] = useState(false);
  useEffect(() => {
    const on = () => setDocHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  useEffect(() => {
    if (lastVersion.current !== data.version) { lastVersion.current = data.version; remaining.current = defaultDuration(data); }
    if (!data.open || paused || docHidden || hidden || !Number.isFinite(remaining.current)) return;
    const start = Date.now();
    const t = window.setTimeout(() => toast.dismiss(data.id), remaining.current);
    return () => { window.clearTimeout(t); remaining.current -= Date.now() - start; };
  }, [data.open, data.id, data.version, paused, docHidden, hidden]);

  // Closed: let the exit play, then drop it from the store.
  useEffect(() => {
    if (data.open) return;
    const t = window.setTimeout(() => remove([data.id]), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [data.open, data.id]);

  const assertive = data.type === "error";
  const dir = x === "left" ? -1 : 1;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !data.open) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now(), active: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    let dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.active = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // Toward the near edge moves freely; the other way resists.
    if (x !== "center" && Math.sign(dx) !== dir) dx = dx / 6;
    setSwipe({ dx, out: false });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active || !swipe) { return; }
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const velocity = Math.abs(swipe.dx) / Math.max(1, Date.now() - d.t);
    const towardEdge = x === "center" || Math.sign(swipe.dx) === dir;
    if (towardEdge && (Math.abs(swipe.dx) > 70 || velocity > 0.45)) {
      setSwipe({ dx: swipe.dx, out: true });
      toast.dismiss(data.id);
    } else setSwipe(null);
  };

  const collapsedScale = 1 - Math.min(index, 3) * 0.05;
  const sign = y === "bottom" ? -1 : 1;
  const ty = !mounted ? -sign * 16 : expanded ? sign * lift : sign * Math.min(index, maxIndex) * PEEK;
  const style = {
    "--_ty": `${ty}px`,
    "--_scale": expanded || !mounted ? 1 : collapsedScale,
    "--_dx": `${swipe?.dx ?? 0}px`,
    zIndex: 1000 - index,
    height: !expanded && !front && frontHeight ? frontHeight : undefined,
  } as CSSProperties;

  const icon = data.type === "default" ? null : ICONS[data.type];

  return (
    <div
      ref={el}
      className="tx-toast"
      role={assertive ? "alert" : "status"}
      aria-live={assertive ? "assertive" : "polite"}
      aria-atomic="true"
      tabIndex={0}
      data-type={data.type}
      data-state={data.open ? "open" : "closed"}
      data-mounted={mounted ? "" : undefined}
      data-front={front ? "" : undefined}
      data-hidden={hidden ? "" : undefined}
      data-swiping={swipe && !swipe.out ? "" : undefined}
      data-swiped={swipe?.out ? "" : undefined}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; setSwipe(null); }}
      onKeyDown={(e) => { if (e.key === "Escape" && e.target === e.currentTarget) { e.preventDefault(); toast.dismiss(data.id); } }}
    >
      <div className="tx-toast-body">
        {icon ? <span className="tx-toast-icon" aria-hidden="true">{icon}</span> : null}
        <div className="tx-toast-text">
          <div className="tx-toast-title">{data.title}</div>
          {data.description ? <div className="tx-toast-description">{data.description}</div> : null}
        </div>
        {data.action ? (
          <button
            type="button"
            className="tx-toast-action"
            onClick={(e) => { data.action!.onClick(e); if (!e.defaultPrevented) toast.dismiss(data.id); }}
          >
            {data.action.label}
          </button>
        ) : null}
        {closeButton ? (
          <button type="button" className="tx-toast-close" aria-label="Dismiss notification" onClick={() => toast.dismiss(data.id)}>
            <XIcon size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
