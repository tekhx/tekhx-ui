"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]", "area[href]", "button:not([disabled])", "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])", "textarea:not([disabled])", "iframe", "audio[controls]", "video[controls]",
  "[contenteditable]:not([contenteditable=false])", "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Focusable descendants in tab order, skipping hidden ones. */
export function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("inert") && el.getClientRects().length > 0,
  );
}

/** Is `el` inside a floating layer (popover, list, menu) that a control in `root` opened? Such layers are
 *  portalled to the end of the page, outside `root`, and point back by the opener's aria-controls. */
function inOwnedLayer(root: HTMLElement, el: Element | null): boolean {
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    if (n.id && root.querySelector(`[aria-controls~="${CSS.escape(n.id)}"]`)) return true;
  }
  return false;
}

/* Open traps, oldest first. Only the newest one handles Tab: a dialog opened from inside a dialog
   (a record's "Record payment") sits in its own portal, outside the first one's box, and two traps
   pulling focus back to their own first field would pin it in place — a keyboard trap. */
const stack: { root: HTMLElement }[] = [];

/**
 * Keep Tab inside `ref` while `active`, focus the first field (or `initialFocus`) on open,
 * and hand focus back to whatever had it before on close.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, opts: { initialFocus?: RefObject<HTMLElement | null>; restoreFocus?: boolean } = {}) {
  const { initialFocus, restoreFocus = true } = opts;
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    // Where focus came from, outward: if that element is gone on close (the button that opened the dialog
    // was replaced — a paid invoice has no "Record payment"), focus lands on its nearest surviving container.
    const path: HTMLElement[] = [];
    for (let el = previous?.parentElement ?? null; el && el !== document.body; el = el.parentElement) path.push(el);
    const me = { root };
    stack.push(me);

    const first = initialFocus?.current ?? root.querySelector<HTMLElement>("[data-autofocus],[autofocus]") ?? getFocusable(root)[0] ?? root;
    if (first === root && !root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
    first.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || stack[stack.length - 1] !== me) return;
      const items = getFocusable(root);
      if (items.length === 0) { e.preventDefault(); return; }
      const head = items[0]!, tail = items[items.length - 1]!;
      const at = document.activeElement;
      // A popover opened from inside (a column filter in a sheet, a date picker in a dialog) handles its
      // own Tab: through its fields, then back to the control after its trigger.
      if (at && !root.contains(at) && inOwnedLayer(root, at)) return;
      if (e.shiftKey && (at === head || !root.contains(at))) { e.preventDefault(); tail.focus(); }
      else if (!e.shiftKey && (at === tail || !root.contains(at))) { e.preventDefault(); head.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const at = stack.indexOf(me);
      if (at >= 0) stack.splice(at, 1);
      if (!restoreFocus) return;
      if (previous && document.contains(previous)) { previous.focus({ preventScroll: true }); return; }
      // The opener is gone. Into the dialog still open under this one, else the nearest container that
      // survived and can hold focus (a table, the page's main) — never dropped on <body>.
      const under = stack[stack.length - 1];
      if (under) { (getFocusable(under.root)[0] ?? under.root).focus({ preventScroll: true }); return; }
      const keep = path.find((el) => document.contains(el) && (el.matches(FOCUSABLE) || el.hasAttribute("tabindex")));
      keep?.focus({ preventScroll: true });
    };
  }, [active, ref, initialFocus, restoreFocus]);
}
