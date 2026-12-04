/* Tekhx UI (HTML) — the shared core: one auto-init for every behaviour, the overlay stack (Escape and outside
 * presses go to the top layer only), focus trapping, placement next to a trigger, and the floating layer.
 * Plain ES modules, no dependencies. Mirrors the React kit's lib/ (dismiss, focus, position, presence,
 * scroll-lock, nav-focus), so keyboard and screen-reader behaviour is the same in both. */

/* ── Auto-init ─────────────────────────────────────────────────────────────
   Each behaviour registers a selector and an init. `start()` runs them on the page and then watches it:
   markup added later (htmx swaps, Alpine templates, your own innerHTML) comes alive by itself. */
const registry = [];
const done = new WeakMap();
let observer = null;

/** Register a behaviour: `init(el)` runs once per element matching `selector` (and may return a cleanup). */
export function register(name, selector, init) {
  registry.push({ name, selector, init });
  if (observer) scan(document);
}

function scan(root) {
  for (const { name, selector, init } of registry) {
    const found = [];
    if (root.nodeType === 1 && root.matches(selector)) found.push(root);
    if (root.querySelectorAll) found.push(...root.querySelectorAll(selector));
    for (const el of found) {
      let names = done.get(el);
      if (!names) done.set(el, (names = new Set()));
      if (names.has(name)) continue;
      names.add(name);
      try { init(el); } catch (err) { console.error(`[tekhx-ui] ${name}:`, err); }
    }
  }
}

/** Bring every Tekhx element in `root` (default: the page) to life, then keep watching for new ones. */
export function start(root = document) {
  const go = () => {
    scan(root);
    if (!observer && typeof MutationObserver !== "undefined" && root === document) {
      observer = new MutationObserver((list) => {
        for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}

/** Stop watching the page (tests). */
export function stop() { observer?.disconnect(); observer = null; }

/* ── Small helpers ── */
let seq = 0;
export const uid = (prefix = "tx") => `${prefix}-h${(++seq).toString(36)}`;
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
/** HTML from a string (one root element). */
export function html(markup) {
  const t = document.createElement("template");
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Fill a template's @@SLOT@@ holes; values are escaped unless the key ends in "!" (trusted markup). */
export function fill(template, values) {
  return template.replace(/@@([A-Z_]+)@@/g, (_, k) => (k in values ? String(values[k]) : (`${k}!` in values ? values[`${k}!`] : "")));
}
/** Dispatch `tx:<name>` (bubbles; cancelable). Returns false when a listener called preventDefault(). */
export function emit(el, name, detail) {
  return el.dispatchEvent(new CustomEvent(`tx:${name}`, { bubbles: true, cancelable: true, detail }));
}
export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── Presence: play the closing animation, then hide ── */
/** Set data-state="closed", wait for the element's exit animation (if any), then run `done`. */
export function closeAnimated(el, done) {
  el.setAttribute("data-state", "closed");
  const name = typeof getComputedStyle === "function" ? getComputedStyle(el).animationName : "none";
  if (!name || name === "none") { done(); return; }
  let finished = false;
  const end = (e) => { if (e && e.target !== el) return; if (finished) return; finished = true; el.removeEventListener("animationend", end); clearTimeout(t); done(); };
  el.addEventListener("animationend", end);
  const t = setTimeout(end, 400);
}

/* ── Overlay stack (lib/dismiss) ──────────────────────────────────────────
   Open overlays form a stack: Escape and a press outside go to the top one only, so a Select open inside a
   Dialog closes itself, not the dialog. */
const layers = [];
let stackListening = false;
function listenStack() {
  if (stackListening) return;
  stackListening = true;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const top = layers[layers.length - 1];
    if (!top || top.escape === false) return;
    e.preventDefault();
    top.onDismiss("escape", e);
  });
  document.addEventListener("pointerdown", (e) => {
    const top = layers[layers.length - 1];
    if (!top || top.outside === false) return;
    const t = e.target;
    if (t && top.inside().some((el) => el && el.contains(t))) return;
    top.onDismiss("outside", e);
  }, true);
}
/** Join the stack. `inside()` returns the elements a press may land on without closing. Returns `leave()`. */
export function pushLayer(layer) {
  listenStack();
  layers.push(layer);
  return () => { const i = layers.indexOf(layer); if (i >= 0) layers.splice(i, 1); };
}
export const isTopLayer = (layer) => layers[layers.length - 1] === layer;

/* ── Focus (lib/focus) ── */
const FOCUSABLE = [
  "a[href]", "area[href]", "button:not([disabled])", "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])", "textarea:not([disabled])", "iframe", "audio[controls]", "video[controls]",
  "[contenteditable]:not([contenteditable=false])", "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Focusable descendants in tab order, skipping hidden ones. */
export function getFocusable(root) {
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter((el) => !el.hasAttribute("inert") && !el.closest("[inert],[hidden]") && el.getClientRects().length > 0);
}

/** Is `el` inside a floating layer (popover, list, menu) a control in `root` opened? Such a layer floats to the
 *  layer root, outside `root`, and points back by the opener's aria-controls. */
function inOwnedLayer(root, el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.id && root.querySelector(`[aria-controls~="${CSS.escape(n.id)}"]`)) return true;
  }
  return false;
}

/* Open traps, oldest first. Only the newest handles Tab: a dialog opened from inside a dialog sits outside the
   first one's box, and two traps pulling focus back to their own first field would pin it — a keyboard trap. */
const traps = [];

/** Keep Tab inside `root`, focus its first field (or [data-autofocus]) now. Returns `release()`, which hands
 *  focus back when `restore` (and `release.restore()` to do that later, after an exit animation): to the
 *  element that had it, or — when that is gone — into the trap still open underneath, else the nearest
 *  surviving container that can hold focus. Never dropped on <body>. As the React kit's lib/focus. */
export function trapFocus(root, { initial, restore = true } = {}) {
  const previous = document.activeElement;
  const path = [];
  for (let el = previous?.parentElement ?? null; el && el !== document.body; el = el.parentElement) path.push(el);
  const me = { root };
  traps.push(me);
  const first = initial ?? root.querySelector("[data-autofocus],[autofocus]") ?? getFocusable(root)[0] ?? root;
  if (first === root && !root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
  first.focus({ preventScroll: true });
  const onKey = (e) => {
    if (e.key !== "Tab" || traps[traps.length - 1] !== me) return;
    const items = getFocusable(root);
    if (!items.length) { e.preventDefault(); return; }
    const head = items[0], tail = items[items.length - 1];
    const at = document.activeElement;
    /* A popover opened from inside (a filter in a sheet, a date picker in a dialog) handles its own Tab. */
    if (at && !root.contains(at) && inOwnedLayer(root, at)) return;
    if (e.shiftKey && (at === head || !root.contains(at))) { e.preventDefault(); tail.focus(); }
    else if (!e.shiftKey && (at === tail || !root.contains(at))) { e.preventDefault(); head.focus(); }
  };
  document.addEventListener("keydown", onKey, true);
  const giveBack = (to = previous) => {
    if (to && to.focus && document.contains(to) && to !== document.body) { to.focus({ preventScroll: true }); return; }
    const under = traps[traps.length - 1];
    if (under) { (getFocusable(under.root)[0] ?? under.root).focus({ preventScroll: true }); return; }
    const keep = path.find((el) => document.contains(el) && (el.matches(FOCUSABLE) || el.hasAttribute("tabindex")));
    keep?.focus({ preventScroll: true });
  };
  const release = () => {
    document.removeEventListener("keydown", onKey, true);
    const i = traps.indexOf(me);
    if (i >= 0) traps.splice(i, 1);
    if (restore) giveBack();
  };
  release.restore = giveBack;
  return release;
}

/* Focus opens a hover overlay (a tooltip) only when it came from the keyboard — not when a dialog moved it. */
let lastNavKey = 0;
let navListening = false;
const NAV_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);
export function watchNavigationKeys() {
  if (navListening) return;
  navListening = true;
  document.addEventListener("keydown", (e) => { lastNavKey = NAV_KEYS.has(e.key) ? Date.now() : 0; }, true);
  document.addEventListener("pointerdown", () => { lastNavKey = 0; }, true);
}
export const focusFromNavigation = () => Date.now() - lastNavKey < 800;

/* ── Scroll lock (lib/scroll-lock) ── */
let locks = 0;
let saved = { overflow: "", paddingRight: "" };
export function lockScroll() {
  const body = document.body;
  if (locks++ === 0) {
    saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    const gap = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (gap > 0) body.style.paddingRight = `${gap}px`;
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) { body.style.overflow = saved.overflow; body.style.paddingRight = saved.paddingRight; }
  };
}

/* ── Placement (lib/position) ── */
const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" };

/** Where a panel goes next to its anchor: flips to the roomier side, shifts to stay on screen. */
export function computePosition(anchor, panel, { side = "bottom", align = "start", sideOffset = 6, collisionPadding = 8 } = {}) {
  const vw = window.innerWidth, vh = window.innerHeight, pad = collisionPadding, gap = sideOffset;
  const room = { top: anchor.top - gap - pad, bottom: vh - anchor.bottom - gap - pad, left: anchor.left - gap - pad, right: vw - anchor.right - gap - pad };
  const need = (s) => (s === "top" || s === "bottom" ? panel.height : panel.width);
  let s = side;
  if (room[s] < need(s) && room[opposite[s]] > room[s]) s = opposite[s];
  let top = 0, left = 0;
  const vertical = s === "top" || s === "bottom";
  if (vertical) {
    top = s === "bottom" ? anchor.bottom + gap : anchor.top - gap - panel.height;
    left = align === "start" ? anchor.left : align === "end" ? anchor.right - panel.width : anchor.left + anchor.width / 2 - panel.width / 2;
    left = Math.min(Math.max(left, pad), Math.max(pad, vw - pad - panel.width));
  } else {
    left = s === "right" ? anchor.right + gap : anchor.left - gap - panel.width;
    top = align === "start" ? anchor.top : align === "end" ? anchor.bottom - panel.height : anchor.top + anchor.height / 2 - panel.height / 2;
    top = Math.min(Math.max(top, pad), Math.max(pad, vh - pad - panel.height));
    left = Math.min(Math.max(left, pad), Math.max(pad, vw - pad - panel.width));
  }
  const maxHeight = Math.max(120, vertical ? room[s] : vh - pad * 2);
  if (s === "top" && panel.height > room.top) top = Math.max(pad, anchor.top - gap - Math.min(panel.height, maxHeight));
  return { top, left, side: s, align, anchorWidth: anchor.width, maxHeight };
}

/**
 * Keep `panel` (position: fixed) placed against `anchor` while it is open: on scroll, resize and size changes.
 * `apply(pos)` writes the result (default: top / left / max-height and data-side). Returns `stop()`.
 */
export function follow(anchor, panel, opts = {}, apply) {
  let frame = 0;
  const write = apply ?? ((pos) => {
    panel.style.top = `${pos.top}px`;
    panel.style.left = `${pos.left}px`;
    if (opts.maxHeight !== false) panel.style.maxHeight = `${pos.maxHeight}px`;
    panel.setAttribute("data-side", pos.side);
    panel.setAttribute("data-align", pos.align);
  });
  const update = () => {
    if (!anchor.isConnected || !panel.isConnected) return;
    const pos = computePosition(anchor.getBoundingClientRect(), { width: panel.offsetWidth, height: panel.offsetHeight }, opts);
    write(pos);
  };
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
  update();
  window.addEventListener("scroll", schedule, true);
  window.addEventListener("resize", schedule);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
  ro?.observe(anchor);
  ro?.observe(panel);
  return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule, true); window.removeEventListener("resize", schedule); ro?.disconnect(); };
}

/* ── The floating layer ───────────────────────────────────────────────────
   A panel written next to its trigger cannot stay there while open: a frosted sidebar or dialog (backdrop-filter)
   would trap its position: fixed, and a modal <dialog> makes the rest of the page inert. So, while open, a panel
   lives in the layer root — the open <dialog> its trigger sits in, else <body> — and goes home when it closes. */
const homes = new WeakMap();
export function layerRoot(from) {
  return from?.closest?.("dialog[open]") ?? document.body;
}
export function float(panel, trigger) {
  if (!homes.has(panel)) {
    const mark = document.createComment("tx-panel");
    panel.parentNode?.insertBefore(mark, panel);
    homes.set(panel, mark);
  }
  layerRoot(trigger).appendChild(panel);
}
export function unfloat(panel) {
  const mark = homes.get(panel);
  if (mark?.parentNode) { mark.parentNode.insertBefore(panel, mark); mark.remove(); }
  homes.delete(panel);
}

/** The element an id points at, or the panel right after the trigger. */
export function controlled(trigger, selector) {
  const id = trigger.getAttribute("aria-controls");
  const byId = id ? document.getElementById(id) : null;
  if (byId) return byId;
  let n = trigger.nextElementSibling;
  while (n && !n.matches(selector)) n = n.nextElementSibling;
  return n;
}

/** The trigger to place against: the trigger itself, or the element its `data-tx-anchor` names. */
export const anchorOf = (trigger) => (trigger.dataset.txAnchor ? trigger.closest(trigger.dataset.txAnchor) ?? document.querySelector(trigger.dataset.txAnchor) : null) ?? trigger;

/* ── Settings (the kit's configureKit) ──
   `configure({ locale, currency })` — or <html data-tx-locale="en-GB" data-tx-currency="EUR">. */
export const config = { locale: "en-US", currency: "USD" };
export function configure(next) { Object.assign(config, next); }
if (typeof document !== "undefined") {
  const d = document.documentElement.dataset;
  if (d.txLocale) config.locale = d.txLocale;
  if (d.txCurrency) config.currency = d.txCurrency;
}
