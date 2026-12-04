/* Popover: a panel anchored to a button — a filter form, a quick edit, a detail card.
 *
 *   <button aria-haspopup="dialog" aria-expanded="false" aria-controls="filter-pop">Filter</button>
 *   <div class="tx-popover" id="filter-pop" role="dialog" aria-label="Filter invoices" hidden>…<button data-tx-close>Apply</button></div>
 *
 * As in React: not modal by default — focus moves in, Tab can leave (which closes it), Escape (focus back to the
 * trigger) or a press outside closes it. data-modal keeps Tab inside. Placement from data-side (bottom),
 * data-align (center) and data-offset (6); data-tx-anchor on the trigger places it against another element.
 * Events: tx:open, tx:close on the panel. */
import { anchorOf, closeAnimated, controlled, emit, float, follow, getFocusable, pushLayer, register, trapFocus, unfloat } from "./core.js";

const open = new WeakMap();

/**
 * Open `panel` against `trigger` (both elements). Used by the popover behaviour and by the date picker,
 * the table's filters and the sidebar's fly-outs. Returns `close(returnFocus)`.
 */
export function openPopover(trigger, panel, opts = {}) {
  if (open.has(panel)) return open.get(panel).close;
  if (!emit(panel, "open", { trigger })) return () => {};
  const anchor = opts.anchor ?? anchorOf(trigger);
  const modal = opts.modal ?? panel.hasAttribute("data-modal");
  float(panel, trigger);
  panel.removeAttribute("hidden");
  panel.setAttribute("data-state", "open");
  panel.style.opacity = "0";
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("data-state", "open");
  if (panel.id) trigger.setAttribute("aria-controls", panel.id);
  const stopFollow = follow(anchor, panel, {
    side: opts.side ?? panel.dataset.side ?? "bottom",
    align: opts.align ?? panel.dataset.align ?? "center",
    sideOffset: Number(opts.offset ?? panel.dataset.offset ?? 6),
  }, (pos) => {
    panel.style.top = `${pos.top}px`;
    panel.style.left = `${pos.left}px`;
    panel.style.maxHeight = `${pos.maxHeight}px`;
    panel.style.opacity = "";
    panel.setAttribute("data-side", pos.side);
  });

  let release = null;
  let focusWithin = false;
  const close = (returnFocus = false) => {
    if (!open.has(panel)) return;
    if (!emit(panel, "close", { trigger })) return;
    open.delete(panel);
    leave();
    release?.();
    stopFollow();
    panel.removeEventListener("keydown", onKey);
    panel.removeEventListener("focusin", onIn);
    panel.removeEventListener("focusout", onOut);
    panel.removeEventListener("click", onClick);
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("data-state", "closed");
    closeAnimated(panel, () => {
      if (open.has(panel)) return;
      panel.setAttribute("hidden", "");
      panel.style.top = panel.style.left = panel.style.maxHeight = "";
      unfloat(panel);
      opts.onClose?.();
    });
    if (returnFocus) trigger.focus({ preventScroll: true });
  };
  const leave = pushLayer({
    escape: panel.dataset.closeEscape !== "false",
    outside: panel.dataset.closeOutside !== "false",
    inside: () => [panel, trigger, ...(opts.inside?.() ?? [])],
    onDismiss: (reason) => close(reason === "escape"),
  });

  /* Not modal: Tab past the last field goes on to what follows the trigger; Shift+Tab before the first goes back to it. */
  const onKey = (e) => {
    if (e.defaultPrevented || e.key !== "Tab" || modal) return;
    const items = getFocusable(panel);
    const at = document.activeElement;
    if (e.shiftKey && (at === items[0] || at === panel)) { e.preventDefault(); close(true); }
    else if (!e.shiftKey && (at === items[items.length - 1] || items.length === 0)) {
      e.preventDefault();
      const page = getFocusable(document.body).filter((el) => !panel.contains(el));
      const next = page[page.indexOf(trigger) + 1];
      close(false);
      (next ?? trigger).focus();
    }
  };
  const onIn = () => { focusWithin = true; };
  const onOut = (e) => {
    focusWithin = false;
    const to = e.relatedTarget;
    if (modal || !to || trigger.contains(to) || (opts.inside?.() ?? []).some((el) => el?.contains(to))) return;
    setTimeout(() => { if (!focusWithin && open.has(panel) && !panel.contains(document.activeElement)) close(false); }, 0);
  };
  const onClick = (e) => {
    const c = e.target.closest?.("[data-tx-close]");
    if (c && panel.contains(c)) close(true);
  };
  panel.addEventListener("keydown", onKey);
  panel.addEventListener("focusin", onIn);
  panel.addEventListener("focusout", onOut);
  panel.addEventListener("click", onClick);
  open.set(panel, { close });

  if (modal) release = trapFocus(panel, { restore: false });
  else if (opts.focus !== false) {
    const first = panel.querySelector("[data-autofocus],[autofocus]") ?? getFocusable(panel)[0] ?? panel;
    if (first === panel && !panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
    first.focus({ preventScroll: true });
  }
  return close;
}

export const isPopoverOpen = (panel) => open.has(panel);
export const closePopover = (panel, returnFocus = false) => open.get(panel)?.close(returnFocus);

register("popover", '[aria-haspopup="dialog"][aria-controls]', (trigger) => {
  const panel = controlled(trigger, ".tx-popover");
  if (!panel?.classList.contains("tx-popover")) return;
  trigger.addEventListener("click", (e) => {
    if (e.defaultPrevented) return;
    if (open.has(panel)) closePopover(panel, false);
    else openPopover(trigger, panel);
  });
});

export const popover = { open: openPopover, close: closePopover, isOpen: isPopoverOpen };
