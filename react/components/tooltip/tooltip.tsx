"use client";

import { createContext, useCallback, useEffect, useId, useRef, type CSSProperties, type HTMLAttributes, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { Portal } from "../../lib/portal";
import { Slot } from "../../lib/slot";
import { usePresence } from "../../lib/presence";
import { usePosition, type Align, type Side } from "../../lib/position";
import { focusFromNavigation, useNavigationKeys } from "../../lib/nav-focus";

/* Moving from one tooltip trigger to the next shows the next one at once:
   a tooltip that closed in the last 300ms (or is still open) skips the delay. */
let openCount = 0;
let lastClosedAt = 0;
const WARM_MS = 300;
const isWarm = () => openCount > 0 || Date.now() - lastClosedAt < WARM_MS;

export type TooltipProps = Omit<HTMLAttributes<HTMLDivElement>, "content" | "children"> & {
  ref?: Ref<HTMLDivElement>;
  /** What the tooltip says. Keep it short — a label or a hint, never a form or a link. */
  content: ReactNode;
  /** The element it describes. One element that takes a ref and pointer/focus handlers (a button, an IconButton, a link). */
  children: ReactElement;
  /** Side of the trigger to show on. Default "top"; flips when there is no room. */
  side?: Side;
  /** Alignment along that side. Default "center". */
  align?: Align;
  /** Gap to the trigger, px. Default 6. */
  sideOffset?: number;
  /** Hover delay before it shows, ms. Default 500. Keyboard focus shows it at once. */
  delay?: number;
  /** Draw a small arrow pointing at the trigger. Default true. */
  arrow?: boolean;
  /** Controlled open state. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Never show (the trigger renders as is). */
  disabled?: boolean;
  /** Portal target. Default document.body. */
  container?: Element | null;
};

/**
 * A short label shown on hover and keyboard focus — for icon buttons and truncated text.
 *
 *   <Tooltip content="Print invoice"><IconButton label="Print"><PrinterIcon /></IconButton></Tooltip>
 *
 * The trigger gets `aria-describedby` while it shows. Escape, blur or moving the pointer
 * away hides it. Touch devices never show it, so put nothing essential in it.
 */
/* Focus shows a tooltip only when the person moved it with the keyboard (Tab, arrows) — see lib/nav-focus. */

/** True inside a Tooltip's trigger, so an IconButton there does not add a tooltip of its own. */
export const InTooltip = createContext(false);

export function Tooltip({
  content, children, side = "top", align = "center", sideOffset = 6, delay = 500, arrow = true,
  open, defaultOpen = false, onOpenChange, disabled = false, container, className, style, ref, onPointerEnter, onPointerLeave, ...rest
}: TooltipProps) {
  const [isOpen, setOpenState] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const shown = isOpen && !disabled && content != null && content !== "";
  const id = useId();
  useNavigationKeys();
  const trigger = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pointerDown = useRef(false);
  const presence = usePresence(shown);
  const setPanel = useComposedRefs<HTMLDivElement>(ref, panel, presence.ref);
  const pos = usePosition(trigger, panel, presence.mounted, { side, align, sideOffset });

  const clear = () => { window.clearTimeout(timer.current); timer.current = undefined; };
  const setOpen = useCallback((v: boolean) => { clear(); setOpenState(v); }, [setOpenState]);

  // Count open tooltips for the warm-up rule.
  useEffect(() => {
    if (!shown) return;
    openCount++;
    return () => { openCount--; lastClosedAt = Date.now(); };
  }, [shown]);

  // Escape hides it. Capture phase, and the key is consumed, so a dialog behind does not close too.
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [shown, setOpen]);

  useEffect(() => clear, []);

  const show = (instant: boolean) => {
    clear();
    // A trigger whose menu or popover is open has its answer on screen already.
    const t = trigger.current;
    if (t?.hasAttribute("aria-haspopup") && t.getAttribute("aria-expanded") === "true") return;
    if (instant || delay <= 0 || isWarm()) setOpen(true);
    else timer.current = window.setTimeout(() => setOpen(true), delay);
  };
  // A short grace period lets the pointer travel from the trigger onto the tooltip (WCAG 1.4.13).
  const hideSoon = () => { clear(); timer.current = window.setTimeout(() => setOpen(false), 100); };

  // Disabled: the bare trigger — and an IconButton inside keeps quiet too.
  if (disabled) return <InTooltip.Provider value>{children}</InTooltip.Provider>;

  const childProps = (children.props ?? {}) as Record<string, unknown>;
  const describedBy = [childProps["aria-describedby"] as string | undefined, shown ? id : undefined].filter(Boolean).join(" ") || undefined;

  const triggerProps = {
    "aria-describedby": describedBy,
    "data-state": shown ? "open" : "closed",
    /* An IconButton's native title would draw a second tooltip. */
    title: "",
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") show(false); },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType !== "touch") hideSoon(); },
    onPointerDown: () => { pointerDown.current = true; setOpen(false); },
    onFocus: () => {
      // Focus from a press, or moved there by a dialog or menu opening, is not keyboard navigation: no tooltip.
      if (pointerDown.current) { pointerDown.current = false; return; }
      if (focusFromNavigation()) show(true);
    },
    onBlur: () => { pointerDown.current = false; setOpen(false); },
  };

  // Point the arrow at the trigger's centre even after the panel shifted to stay on screen.
  let arrowStyle: CSSProperties | undefined;
  if (arrow && pos && trigger.current) {
    const r = trigger.current.getBoundingClientRect();
    const vertical = pos.side === "top" || pos.side === "bottom";
    arrowStyle = vertical
      ? { left: Math.max(8, r.left + r.width / 2 - pos.left) }
      : { top: Math.max(8, r.top + r.height / 2 - pos.top) };
  }

  return (
    <>
      <InTooltip.Provider value><Slot ref={trigger} {...(triggerProps as HTMLAttributes<HTMLElement>)}>{children}</Slot></InTooltip.Provider>
      {presence.mounted ? (
        <Portal container={container}>
          <div
            ref={setPanel}
            id={id}
            role="tooltip"
            data-state={presence.state}
            data-side={pos?.side ?? side}
            data-align={pos?.align ?? align}
            className={cn("tx-tooltip", className)}
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, ...(pos ? null : { opacity: 0 }), ...style }}
            onPointerEnter={(e) => { onPointerEnter?.(e); clear(); }}
            onPointerLeave={(e) => { onPointerLeave?.(e); hideSoon(); }}
            {...rest}
          >
            {content}
            {arrow ? <span className="tx-tooltip-arrow" aria-hidden="true" style={arrowStyle} /> : null}
          </div>
        </Portal>
      ) : null}
    </>
  );
}
