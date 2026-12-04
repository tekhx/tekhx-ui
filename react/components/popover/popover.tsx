"use client";

import { createContext, useContext, useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type Ref, type RefObject } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { Portal } from "../../lib/portal";
import { Slot } from "../../lib/slot";
import { useDismiss } from "../../lib/dismiss";
import { getFocusable, useFocusTrap } from "../../lib/focus";
import { usePresence } from "../../lib/presence";
import { usePosition, type Align, type Side } from "../../lib/position";

type Ctx = {
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Close and, unless the user pressed somewhere else, hand focus back to the trigger. */
  close: (returnFocus: boolean) => void;
  modal: boolean;
  contentId: string;
  triggerRef: RefObject<HTMLElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
};
const PopoverContext = createContext<Ctx | null>(null);

function usePopover(part: string): Ctx {
  const ctx = useContext(PopoverContext);
  if (!ctx) throw new Error(`<Popover.${part}> must be inside <Popover.Root>.`);
  return ctx;
}

export type PopoverRootProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Keep Tab inside the panel until it closes. Default false: Tab can leave, and leaving closes it. */
  modal?: boolean;
  children: ReactNode;
};

function Root({ open, defaultOpen = false, onOpenChange, modal = false, children }: PopoverRootProps) {
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const id = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  };
  return (
    <PopoverContext.Provider value={{ open: isOpen, setOpen, close, modal, contentId: `${id}-popover`, triggerRef, anchorRef }}>
      {children}
    </PopoverContext.Provider>
  );
}

type ButtonPartProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; asChild?: boolean };

/** Opens and closes the popover. `asChild` puts that on your own button. */
function Trigger({ asChild, onClick, ref, ...rest }: ButtonPartProps) {
  const ctx = usePopover("Trigger");
  const setRef = useComposedRefs(ref, ctx.triggerRef as Ref<HTMLButtonElement>);
  const props = {
    ...rest,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": ctx.open,
    "aria-controls": ctx.open ? ctx.contentId : undefined,
    "data-state": ctx.open ? "open" : "closed",
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => { onClick?.(e); if (!e.defaultPrevented) ctx.setOpen(!ctx.open); },
  };
  if (asChild) return <Slot ref={setRef as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)} />;
  return <button ref={setRef} type="button" {...props} />;
}

type DivProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement>; asChild?: boolean };

/** Positions the panel against something other than the trigger — a whole toolbar, a table cell. */
function Anchor({ asChild, ref, ...rest }: DivProps) {
  const ctx = usePopover("Anchor");
  const setRef = useComposedRefs(ref, ctx.anchorRef as Ref<HTMLDivElement>);
  if (asChild) return <Slot ref={setRef as Ref<HTMLElement>} {...(rest as HTMLAttributes<HTMLElement>)} />;
  return <div ref={setRef} {...rest} />;
}

export type PopoverContentProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Side of the trigger to open on. Default "bottom"; flips when there is no room. */
  side?: Side;
  /** Alignment along that side. Default "center". */
  align?: Align;
  /** Gap to the trigger, px. Default 6. */
  sideOffset?: number;
  /** Close on a press outside. Default true. */
  closeOnOutsidePress?: boolean;
  /** Close on Escape. Default true. */
  closeOnEscape?: boolean;
  /** Element to focus on open. Default: the first `[data-autofocus]`, else the first focusable, else the panel. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Portal target. Default document.body. */
  container?: Element | null;
};

function Content({
  side = "bottom", align = "center", sideOffset = 6, closeOnOutsidePress = true, closeOnEscape = true,
  initialFocus, container, className, style, children, ref, onFocus, onBlur, onKeyDown, ...rest
}: PopoverContentProps) {
  const ctx = usePopover("Content");
  const presence = usePresence(ctx.open);
  const panel = useRef<HTMLDivElement>(null);
  const setPanel = useComposedRefs(ref, panel, presence.ref);
  const anchor = ctx.anchorRef.current ? ctx.anchorRef : ctx.triggerRef;
  const pos = usePosition(anchor, panel, presence.mounted, { side, align, sideOffset });
  const focusWithin = useRef(false);

  useFocusTrap(panel, ctx.modal && ctx.open && presence.mounted, { initialFocus, restoreFocus: false });
  useDismiss({
    enabled: ctx.open,
    inside: [panel, ctx.triggerRef],
    escape: closeOnEscape,
    outside: closeOnOutsidePress,
    onDismiss: (reason) => ctx.close(reason === "escape"),
  });

  // Not modal: move focus in on open, without holding it there.
  const initial = useRef(initialFocus);
  initial.current = initialFocus;
  useEffect(() => {
    if (ctx.modal || !ctx.open) return;
    const root = panel.current;
    if (!root) return;
    const first = initial.current?.current ?? root.querySelector<HTMLElement>("[data-autofocus],[autofocus]") ?? getFocusable(root)[0] ?? root;
    first.focus({ preventScroll: true });
  }, [ctx.open, ctx.modal]);

  if (!presence.mounted) return null;
  return (
    <Portal container={container}>
      <div
        ref={setPanel}
        id={ctx.contentId}
        role="dialog"
        aria-modal={ctx.modal || undefined}
        tabIndex={-1}
        data-state={presence.state}
        data-side={pos?.side ?? side}
        data-align={align}
        className={cn("tx-popover", className)}
        style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, maxHeight: pos?.maxHeight, ...(pos ? null : { opacity: 0 }), ...style }}
        onFocus={(e) => { onFocus?.(e); focusWithin.current = true; }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented || e.key !== "Tab" || ctx.modal || !panel.current) return;
          // The panel is portalled to the end of the page. Tab past its last field goes on to
          // what follows the trigger; Shift+Tab before its first field goes back to the trigger.
          const items = getFocusable(panel.current);
          const at = document.activeElement as HTMLElement | null;
          const trigger = ctx.triggerRef.current;
          if (e.shiftKey && (at === items[0] || at === panel.current)) { e.preventDefault(); ctx.close(true); }
          else if (!e.shiftKey && (at === items[items.length - 1] || items.length === 0) && trigger) {
            e.preventDefault();
            const page = getFocusable(document.body).filter((el) => !panel.current!.contains(el));
            const next = page[page.indexOf(trigger) + 1];
            ctx.close(false);
            (next ?? trigger).focus();
          }
        }}
        onBlur={(e) => {
          onBlur?.(e);
          // Not modal: Tab out of the panel (anywhere but the trigger) closes it. React focus
          // events bubble through portals, so a Select list opened from inside counts as inside.
          focusWithin.current = false;
          const to = e.relatedTarget as Node | null;
          if (ctx.modal || !to || ctx.triggerRef.current?.contains(to)) return;
          window.setTimeout(() => { if (!focusWithin.current && ctx.open) ctx.close(false); }, 0);
        }}
        {...rest}
      >
        {children}
      </div>
    </Portal>
  );
}

/** Closes the popover and returns focus to the trigger. `asChild` puts that on your own button. */
function Close({ asChild, onClick, ref, ...rest }: ButtonPartProps) {
  const ctx = usePopover("Close");
  const props = { ...rest, onClick: (e: React.MouseEvent<HTMLButtonElement>) => { onClick?.(e); if (!e.defaultPrevented) ctx.close(true); } };
  if (asChild) return <Slot ref={ref as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)} />;
  return <button ref={ref} type="button" {...props} />;
}

/**
 * A panel anchored to a button — a filter form, a quick edit, a detail card. Not modal
 * by default: focus moves in, Tab can leave (which closes it), Escape or a press outside closes it.
 *
 *   <Popover.Root>
 *     <Popover.Trigger asChild><Button variant="outline">Filter</Button></Popover.Trigger>
 *     <Popover.Content aria-label="Filter invoices">
 *       …fields…
 *       <Popover.Close asChild><Button>Apply</Button></Popover.Close>
 *     </Popover.Content>
 *   </Popover.Root>
 */
export const Popover = { Root, Trigger, Anchor, Content, Close };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<Popover.Root>` fails there), so it imports these: `<PopoverRoot>`. */
export const PopoverRoot = Popover.Root;
export const PopoverTrigger = Popover.Trigger;
export const PopoverAnchor = Popover.Anchor;
export const PopoverContent = Popover.Content;
export const PopoverClose = Popover.Close;
