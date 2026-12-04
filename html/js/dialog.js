/* Dialog (and ConfirmDialog, Drawer, a record over a page): a native <dialog class="tx-modal"> holding the kit's
 * overlay, positioner and window.
 *
 *   <button data-tx-open="edit-customer-dialog">Edit customer</button>
 *   <dialog class="tx-modal" id="edit-customer-dialog" aria-labelledby="…">…<button data-tx-close>Cancel</button>…</dialog>
 *
 * As in React: focus moves in ([data-autofocus], else the first field) and stays in, Escape or a press outside
 * closes it (data-close-escape="false" / data-close-outside="false" on .tx-dialog turn either off), the page
 * behind does not scroll, focus returns to the trigger, the exit animation plays. Events: tx:open, tx:close. */
import { closeAnimated, emit, lockScroll, pushLayer, register, trapFocus } from "./core.js";

const state = new WeakMap();

const panelOf = (dlg) => dlg.querySelector(".tx-dialog");
const parts = (dlg) => [dlg.querySelector(".tx-dialog-overlay"), dlg.querySelector(".tx-dialog-positioner"), panelOf(dlg)].filter(Boolean);
const resolve = (target) => (typeof target === "string" ? document.getElementById(target) : target);

/** Open a dialog: its id or the element. `trigger` gets focus back and aria-expanded. */
export function openDialog(target, trigger = document.activeElement) {
  const dlg = resolve(target);
  if (!dlg || state.get(dlg)?.open) return;
  const panel = panelOf(dlg);
  if (!panel) return;
  if (!emit(dlg, "open", { trigger })) return;
  if (typeof dlg.showModal === "function") { try { dlg.showModal(); } catch { dlg.setAttribute("open", ""); } }
  else dlg.setAttribute("open", "");
  for (const p of parts(dlg)) p.setAttribute("data-state", "open");
  const owners = trigger && trigger !== document.body ? [trigger] : [];
  for (const t of document.querySelectorAll(`[data-tx-open="${dlg.id}"]`)) { t.setAttribute("aria-expanded", "true"); t.setAttribute("data-state", "open"); }
  const s = { open: true, trigger: owners[0] ?? null };
  state.set(dlg, s);
  s.unlock = lockScroll();
  s.release = trapFocus(panel, { restore: false });
  const layer = {
    escape: panel.dataset.closeEscape !== "false",
    outside: panel.dataset.closeOutside !== "false",
    inside: () => [panel],
    onDismiss: () => closeDialog(dlg),
  };
  s.leave = pushLayer(layer);
}

/** Close a dialog (its id or the element), with its exit animation. */
export function closeDialog(target, returnValue) {
  const dlg = resolve(target);
  const s = dlg && state.get(dlg);
  if (!s?.open) return;
  if (!emit(dlg, "close", { returnValue })) return;
  s.open = false;
  s.leave?.();
  s.release?.();
  const panel = panelOf(dlg);
  for (const p of parts(dlg)) p.setAttribute("data-state", "closed");
  for (const t of document.querySelectorAll(`[data-tx-open="${dlg.id}"]`)) { t.setAttribute("aria-expanded", "false"); t.removeAttribute("data-state"); }
  closeAnimated(panel, () => {
    if (dlg.open && typeof dlg.close === "function") { s.closing = true; dlg.close(returnValue); s.closing = false; }
    dlg.removeAttribute("open");
    s.unlock?.();
    /* Back to the opener; if it is gone (a paid invoice has no "Record payment"), into the dialog still open
       underneath, else the nearest surviving container — never <body>. */
    s.release?.restore?.(s.trigger ?? undefined);
  });
}

register("dialog", "dialog.tx-modal", (dlg) => {
  /* Escape on a native modal fires `cancel`: the overlay stack decides instead (a menu inside closes first). */
  dlg.addEventListener("cancel", (e) => e.preventDefault());
  /* <form method="dialog"> or your own dlg.close(): keep the state in step. */
  dlg.addEventListener("close", () => {
    const s = state.get(dlg);
    if (s?.open && !s.closing) {
      s.open = false; s.leave?.(); s.release?.(); s.unlock?.();
      for (const p of parts(dlg)) p.setAttribute("data-state", "closed");
      s.release?.restore?.(s.trigger ?? undefined);
    }
  });
  dlg.addEventListener("click", (e) => {
    const close = e.target.closest?.("[data-tx-close]");
    if (close && dlg.contains(close) && close.closest("dialog.tx-modal") === dlg) closeDialog(dlg);
  });
});

/* Any element with data-tx-open="<dialog id>" opens it. */
document.addEventListener("click", (e) => {
  const t = e.target.closest?.("[data-tx-open]");
  if (!t || t.hasAttribute("disabled") || t.getAttribute("aria-disabled") === "true") return;
  const dlg = document.getElementById(t.getAttribute("data-tx-open"));
  if (!dlg?.matches("dialog.tx-modal")) return;
  e.preventDefault();
  openDialog(dlg, t);
});

export const dialog = { open: openDialog, close: closeDialog };
