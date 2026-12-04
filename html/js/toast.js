/* Toasts: short notices in one corner — the newest in front, up to three peeking behind, spread out on hover.
 *
 *   import { toast } from "./tekhx.js";      // or window.TekhxUI.toast
 *   toast.success("Invoice INV-2026-0142 sent", { description: "To accounts@northwind.com", action: { label: "Undo", onClick } });
 *   toast.promise(save(), { loading: "Saving…", success: "Saved", error: "Could not save" });
 *
 * Without code: <button data-tx-toast="Saved" data-tx-toast-type="success" data-tx-toast-description="…">,
 * or a server's flash message, shown on load: <template data-tx-toast="Invoice sent" data-tx-toast-type="success"></template>.
 * The corner and the rest: <div data-tx-toaster data-position="top-right" data-visible="3" data-expand></div>
 * (or toast.configure({ position })). As in React: 5s on screen (8s with an action, a loading one until it
 * settles), paused on hover or focus or a hidden tab, F8 jumps to the newest, Escape closes it, swipe it away. */
import { ICONS } from "./templates.js";
import { register } from "./core.js";

const GAP = 10, PEEK = 12, EXIT_MS = 220;
const settings = { position: "bottom-right", visibleToasts: 3, expand: false, closeButton: true, offset: 16, hotkey: "F8", label: "Notifications" };
const toasts = []; // newest last: { id, type, title, description, action, duration, onDismiss, open, version, el, remaining, timer, started }
let counter = 0;
let region = null, list = null;
let hovered = false, focusWithin = false;

const TYPE_ICON = { success: "check-circle:18", error: "alert-circle:18", warning: "alert-triangle:18", info: "info:18" };
const SPINNER = '<svg class="tx-toast-spinner" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".25"></circle><path d="M12 3a9 9 0 0 1 9 9"></path></svg>';

const defaultDuration = (t) => (t.duration !== undefined ? t.duration : t.type === "loading" ? Infinity : t.action ? 8000 : 5000);
const textOf = (v) => (v instanceof Node ? v : document.createTextNode(String(v ?? "")));

function ensureRegion() {
  if (region?.isConnected) return;
  const [y, x] = settings.position.split("-");
  region = document.createElement("section");
  region.className = "tx-toaster";
  region.setAttribute("aria-label", `${settings.label} (${settings.hotkey})`);
  region.tabIndex = -1;
  region.dataset.y = y;
  region.dataset.x = x;
  region.style.setProperty("--_offset", `${settings.offset}px`);
  /* Above an open modal dialog too: the region joins the top layer (Popover API) while it shows toasts. */
  if (typeof region.showPopover === "function") region.setAttribute("popover", "manual");
  /* A plain stack, not a list: each toast is its own live region (role status / alert), which a list item may not be. */
  list = document.createElement("div");
  list.className = "tx-toaster-list";
  region.appendChild(list);
  document.body.appendChild(region);
  list.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { hovered = true; layout(); } });
  list.addEventListener("pointerleave", () => { hovered = false; layout(); });
  list.addEventListener("focusin", () => { focusWithin = true; layout(); });
  list.addEventListener("focusout", (e) => { if (!list.contains(e.relatedTarget)) { focusWithin = false; layout(); } });
}

function raise() {
  if (!region?.hasAttribute("popover")) return;
  try { if (region.matches(":popover-open")) region.hidePopover(); region.showPopover(); } catch { /* not supported */ }
}

function build(t) {
  const li = document.createElement("div");
  li.className = "tx-toast";
  li.tabIndex = 0;
  li.setAttribute("aria-atomic", "true");
  li.addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target === li) { e.preventDefault(); dismiss(t.id); } });
  /* Swipe toward the near edge to dismiss. */
  let drag = null, dx = 0;
  li.addEventListener("pointerdown", (e) => { if (e.button !== 0 || !t.open || e.target.closest("button")) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now(), active: false }; });
  li.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    dx = e.clientX - drag.x;
    if (!drag.active) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.active = true;
      li.setPointerCapture?.(e.pointerId);
    }
    const dir = region.dataset.x === "left" ? -1 : 1;
    if (region.dataset.x !== "center" && Math.sign(dx) !== dir) dx /= 6;
    li.setAttribute("data-swiping", "");
    li.style.setProperty("--_dx", `${dx}px`);
  });
  const up = () => {
    const d = drag;
    drag = null;
    li.removeAttribute("data-swiping");
    if (!d?.active) return;
    const dir = region.dataset.x === "left" ? -1 : 1;
    const velocity = Math.abs(dx) / Math.max(1, Date.now() - d.t);
    if ((region.dataset.x === "center" || Math.sign(dx) === dir) && (Math.abs(dx) > 70 || velocity > 0.45)) { li.setAttribute("data-swiped", ""); dismiss(t.id); }
    else li.style.setProperty("--_dx", "0px");
  };
  li.addEventListener("pointerup", up);
  li.addEventListener("pointercancel", () => { drag = null; li.removeAttribute("data-swiping"); li.style.setProperty("--_dx", "0px"); });
  t.el = li;
  fillToast(t);
  requestAnimationFrame(() => requestAnimationFrame(() => { li.setAttribute("data-mounted", ""); layout(); }));
  return li;
}

function fillToast(t) {
  const li = t.el;
  const assertive = t.type === "error";
  li.setAttribute("role", assertive ? "alert" : "status");
  li.setAttribute("aria-live", assertive ? "assertive" : "polite");
  li.dataset.type = t.type;
  li.setAttribute("data-state", t.open ? "open" : "closed");
  const body = document.createElement("div");
  body.className = "tx-toast-body";
  const icon = t.type === "loading" ? SPINNER : TYPE_ICON[t.type] ? ICONS[TYPE_ICON[t.type]] : "";
  if (icon) { const s = document.createElement("span"); s.className = "tx-toast-icon"; s.setAttribute("aria-hidden", "true"); s.innerHTML = icon; body.appendChild(s); }
  const text = document.createElement("div");
  text.className = "tx-toast-text";
  const title = document.createElement("div");
  title.className = "tx-toast-title";
  title.appendChild(textOf(t.title));
  text.appendChild(title);
  if (t.description) { const d = document.createElement("div"); d.className = "tx-toast-description"; d.appendChild(textOf(t.description)); text.appendChild(d); }
  body.appendChild(text);
  if (t.action) {
    const a = document.createElement("button");
    a.type = "button";
    a.className = "tx-toast-action";
    a.textContent = t.action.label;
    a.addEventListener("click", (e) => { t.action.onClick?.(e); if (!e.defaultPrevented) dismiss(t.id); });
    body.appendChild(a);
  }
  if (settings.closeButton) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "tx-toast-close";
    c.setAttribute("aria-label", "Dismiss notification");
    c.innerHTML = ICONS["x:14"];
    c.addEventListener("click", () => dismiss(t.id));
    body.appendChild(c);
  }
  li.replaceChildren(body);
}

/* The stack: offsets, scale, which toasts hide, the list's height; and the timers (paused while spread out). */
function layout() {
  if (!list) return;
  const expanded = settings.expand || hovered || focusWithin;
  region.toggleAttribute("data-expanded", expanded);
  const paused = hovered || focusWithin || document.visibilityState === "hidden";
  const newestFirst = [...toasts].reverse();
  const heights = new Map(newestFirst.map((t) => {
    const body = t.el.firstElementChild;
    return [t.id, body ? body.offsetHeight + (t.el.offsetHeight - t.el.clientHeight) : 0];
  }));
  const live = newestFirst.filter((t) => t.open);
  const frontHeight = heights.get(live[0]?.id) ?? 0;
  const [y] = settings.position.split("-");
  const sign = y === "bottom" ? -1 : 1;
  let acc = 0, liveIndex = 0, stack = 0;
  for (const t of newestFirst) {
    const index = t.open ? liveIndex++ : Math.max(0, liveIndex - 1);
    const lift = acc;
    if (t.open) acc += heights.get(t.id) + GAP;
    const hidden = index >= settings.visibleToasts;
    const front = index === 0 && t.open;
    const mounted = t.el.hasAttribute("data-mounted");
    const ty = !mounted ? -sign * 16 : expanded ? sign * lift : sign * Math.min(index, settings.visibleToasts - 1) * PEEK;
    t.el.style.setProperty("--_ty", `${ty}px`);
    t.el.style.setProperty("--_scale", String(expanded || !mounted ? 1 : 1 - Math.min(index, 3) * 0.05));
    if (!t.el.style.getPropertyValue("--_dx")) t.el.style.setProperty("--_dx", "0px");
    t.el.style.zIndex = String(1000 - index);
    t.el.style.height = !expanded && !front && frontHeight ? `${frontHeight}px` : "";
    t.el.toggleAttribute("data-front", front);
    t.el.toggleAttribute("data-hidden", hidden);
    if (hidden) { t.el.setAttribute("aria-hidden", "true"); t.el.inert = true; } else { t.el.removeAttribute("aria-hidden"); t.el.inert = false; }
    if (t.open && !hidden) stack += (expanded ? heights.get(t.id) + GAP : 0);
    /* Timer: runs while visible and not paused. */
    const run = t.open && !paused && !hidden && Number.isFinite(t.remaining);
    if (run && !t.timer) { t.started = Date.now(); t.timer = setTimeout(() => dismiss(t.id), t.remaining); }
    else if (!run && t.timer) { clearTimeout(t.timer); t.timer = 0; t.remaining -= Date.now() - t.started; }
  }
  const shown = Math.min(live.length, settings.visibleToasts);
  list.style.height = `${expanded ? Math.max(0, stack - GAP) : frontHeight + Math.max(0, shown - 1) * PEEK}px`;
  if (!toasts.length) { hovered = false; focusWithin = false; region.removeAttribute("data-expanded"); try { if (region.matches(":popover-open")) region.hidePopover(); } catch { /* */ } }
}

function upsert(type, title, opts = {}) {
  ensureRegion();
  const id = opts.id ?? `tx-toast-${++counter}`;
  let t = toasts.find((x) => x.id === id);
  if (t) {
    Object.assign(t, opts, { type, title, open: true, version: t.version + 1 });
    clearTimeout(t.timer); t.timer = 0;
    t.remaining = defaultDuration(t);
    fillToast(t);
  } else {
    t = { ...opts, id, type, title, open: true, version: 0, timer: 0 };
    t.remaining = defaultDuration(t);
    toasts.push(t);
    list.prepend(build(t));
  }
  raise();
  layout();
  return id;
}

function dismiss(id) {
  const closing = toasts.filter((t) => t.open && (id === undefined || t.id === id));
  for (const t of closing) {
    t.open = false;
    clearTimeout(t.timer); t.timer = 0;
    t.el.setAttribute("data-state", "closed");
    t.onDismiss?.();
    setTimeout(() => {
      const i = toasts.indexOf(t);
      if (i >= 0 && !t.open) { toasts.splice(i, 1); t.el.remove(); layout(); }
    }, EXIT_MS);
  }
  if (closing.length) layout();
}

export const toast = Object.assign((title, opts) => upsert("default", title, opts), {
  success: (title, opts) => upsert("success", title, opts),
  error: (title, opts) => upsert("error", title, opts),
  warning: (title, opts) => upsert("warning", title, opts),
  info: (title, opts) => upsert("info", title, opts),
  loading: (title, opts) => upsert("loading", title, opts),
  promise: (promise, m, opts = {}) => {
    const id = upsert("loading", m.loading, { ...opts, description: m.description ?? opts.description });
    promise.then(
      (v) => upsert("success", typeof m.success === "function" ? m.success(v) : m.success, { ...opts, id, description: opts.description }),
      (e) => upsert("error", typeof m.error === "function" ? m.error(e) : m.error, { ...opts, id, description: opts.description }),
    );
    return promise;
  },
  dismiss,
  /** Corner, stack size and the rest — before the first toast, or any time (the region is rebuilt). */
  configure(next) {
    Object.assign(settings, next);
    if (region) { region.remove(); region = null; list = null; for (const t of toasts) t.el = null; const keep = toasts.splice(0); for (const t of keep) if (t.open) upsert(t.type, t.title, { ...t, id: t.id }); }
  },
});

if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => {
    if (e.key !== settings.hotkey) return;
    const first = list?.querySelector(".tx-toast");
    if (first) { e.preventDefault(); first.focus(); }
  });
  document.addEventListener("visibilitychange", () => layout());
}

const optsFrom = (el) => ({
  description: el.dataset.txToastDescription,
  duration: el.dataset.txToastDuration ? Number(el.dataset.txToastDuration) : undefined,
});
register("toaster", "[data-tx-toaster]", (el) => {
  const d = el.dataset;
  toast.configure({
    position: d.position ?? settings.position,
    visibleToasts: d.visible ? Number(d.visible) : settings.visibleToasts,
    expand: d.expand !== undefined ? d.expand !== "false" : settings.expand,
    closeButton: d.closeButton !== "false",
    offset: d.offset ? Number(d.offset) : settings.offset,
  });
});
register("toast", "[data-tx-toast]", (el) => {
  const type = el.dataset.txToastType ?? "default";
  const show = () => (type === "default" ? toast : toast[type] ?? toast)(el.dataset.txToast, optsFrom(el));
  if (el.tagName === "TEMPLATE") { show(); return; }
  el.addEventListener("click", (e) => { if (!e.defaultPrevented) show(); });
});

