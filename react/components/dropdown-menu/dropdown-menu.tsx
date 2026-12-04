"use client";

import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref, type RefObject,
} from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { Portal } from "../../lib/portal";
import { Slot } from "../../lib/slot";
import { useDismiss } from "../../lib/dismiss";
import { usePresence } from "../../lib/presence";
import { usePosition, type Align, type Side } from "../../lib/position";
import { CheckIcon, ChevronRightIcon } from "../icon";

/* ── Contexts ───────────────────────────────────────────────────────────── */

type FocusTarget = "first" | "last" | "menu" | "none";

type RootCtx = {
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Close every level; return focus to the trigger unless the user pressed elsewhere. */
  closeAll: (returnFocus: boolean) => void;
  triggerRef: RefObject<HTMLElement | null>;
  triggerId: string;
  contentId: string;
  /** Where focus lands when the menu opens: keyboard opens land on an item. */
  openFocus: RefObject<FocusTarget>;
};
const RootContext = createContext<RootCtx | null>(null);

/** One menu level (the root menu or a submenu): which of its submenus is open. */
type LevelCtx = {
  openSub: string | null;
  setOpenSub: (id: string | null) => void;
  /** Close the open submenu after a short grace, so the pointer can cross a neighbour on its way into it. */
  closeSubSoon: () => void;
};
const LevelContext = createContext<LevelCtx | null>(null);

type SubCtx = {
  id: string;
  open: boolean;
  setOpen: (v: boolean) => void;
  triggerRef: RefObject<HTMLElement | null>;
  triggerId: string;
  contentId: string;
  openFocus: RefObject<FocusTarget>;
  /** The pointer reached the submenu: cancel a pending close. */
  keepOpen: () => void;
};
const SubContext = createContext<SubCtx | null>(null);

type RadioCtx = { value: string | undefined; onValueChange: (v: string) => void };
const RadioContext = createContext<RadioCtx | null>(null);

function useRoot(part: string): RootCtx {
  const ctx = useContext(RootContext);
  if (!ctx) throw new Error(`<DropdownMenu.${part}> must be inside <DropdownMenu.Root>.`);
  return ctx;
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

const ITEM = '[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]';

/** Enabled items of one menu panel, in order. Submenus are portalled, so never included. */
function itemsOf(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return [];
  return Array.from(menu.querySelectorAll<HTMLElement>(ITEM)).filter((el) => !el.hasAttribute("data-disabled") && el.closest('[role="menu"]') === menu);
}

function focusItem(el: HTMLElement | undefined | null) {
  el?.focus({ preventScroll: false });
}

/** Keyboard for one menu panel: arrows, Home/End, typeahead. Returns the handler. */
function useMenuKeys(loop: boolean) {
  const typed = useRef({ text: "", at: 0 });
  return useCallback((e: ReactKeyboardEvent<HTMLDivElement>) => {
    const menu = e.currentTarget;
    // Keys from a portalled submenu bubble here through React; leave them to it.
    if ((e.target as HTMLElement).closest('[role="menu"]') !== menu) return;
    const items = itemsOf(menu);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => { e.preventDefault(); focusItem(items[i]); };
    switch (e.key) {
      case "ArrowDown": return go(at < 0 ? 0 : at + 1 < items.length ? at + 1 : loop ? 0 : at);
      case "ArrowUp": return go(at < 0 ? items.length - 1 : at > 0 ? at - 1 : loop ? items.length - 1 : 0);
      case "Home": case "PageUp": return go(0);
      case "End": case "PageDown": return go(items.length - 1);
    }
    // Typeahead: letters typed within half a second build a prefix.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
      const now = Date.now();
      const t = typed.current;
      t.text = now - t.at > 500 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
      t.at = now;
      const label = (el: HTMLElement) => (el.dataset.textValue ?? el.textContent ?? "").trim().toLowerCase();
      // Repeating one letter cycles through the items that start with it.
      const same = t.text.split("").every((c) => c === t.text[0]);
      const prefix = same ? t.text[0]! : t.text;
      const start = same || t.text.length === 1 ? at + 1 : Math.max(at, 0);
      const order = [...items.slice(start), ...items.slice(0, start)];
      const hit = order.find((el) => label(el).startsWith(prefix));
      if (hit) { e.preventDefault(); focusItem(hit); }
    }
  }, [loop]);
}

/* ── Root and trigger ───────────────────────────────────────────────────── */

export type DropdownMenuRootProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

function Root({ open, defaultOpen = false, onOpenChange, children }: DropdownMenuRootProps) {
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const id = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  const openFocus = useRef<FocusTarget>("menu");
  const closeAll = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }, [setOpen]);
  return (
    <RootContext.Provider value={{ open: isOpen, setOpen, closeAll, triggerRef, triggerId: `${id}-trigger`, contentId: `${id}-menu`, openFocus }}>
      {children}
    </RootContext.Provider>
  );
}

type ButtonPartProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; asChild?: boolean };

/** Opens the menu. Enter, Space or ArrowDown open it on the first item; ArrowUp on the last. */
function Trigger({ asChild, onClick, onKeyDown, ref, id, ...rest }: ButtonPartProps) {
  const ctx = useRoot("Trigger");
  const setRef = useComposedRefs(ref, ctx.triggerRef as Ref<HTMLButtonElement>);
  const props = {
    ...rest,
    id: id ?? ctx.triggerId,
    "aria-haspopup": "menu" as const,
    "aria-expanded": ctx.open,
    "aria-controls": ctx.open ? ctx.contentId : undefined,
    "data-state": ctx.open ? "open" : "closed",
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(e);
      if (e.defaultPrevented) return;
      // detail 0 = a click made by Enter/Space or assistive tech: land on the first item.
      ctx.openFocus.current = e.detail === 0 ? "first" : "menu";
      ctx.setOpen(!ctx.open);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        ctx.openFocus.current = e.key === "ArrowDown" ? "first" : "last";
        ctx.setOpen(true);
      }
    },
  };
  if (asChild) return <Slot ref={setRef as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)} />;
  return <button ref={setRef} type="button" {...props} />;
}

/* ── Panels ─────────────────────────────────────────────────────────────── */

type PanelOptions = {
  /** Side of the trigger to open on: "bottom" for the menu, "right" for a submenu unless set. Flips when there is no room. */
  side?: Side;
  /** Alignment along that side. Default "start". */
  align?: Align;
  /** Gap to the trigger in px: 4 for the menu, 2 for a submenu unless set. */
  sideOffset?: number;
  /** Arrow keys wrap from the last item to the first. Default true. */
  loop?: boolean;
  /** Portal target. Default document.body. */
  container?: Element | null;
};

export type DropdownMenuContentProps = HTMLAttributes<HTMLDivElement> & PanelOptions & { ref?: Ref<HTMLDivElement> };

type PanelProps = DropdownMenuContentProps & {
  open: boolean;
  anchor: RefObject<HTMLElement | null>;
  labelledBy: string;
  menuId: string;
  openFocus: RefObject<FocusTarget>;
  onDismiss: (reason: "escape" | "outside") => void;
  extraKeys?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  sub?: boolean;
};

function Panel({
  open, anchor, labelledBy, menuId, openFocus, onDismiss, extraKeys, sub = false,
  side, align = "start", sideOffset, loop = true, container, className, style, children, ref, onKeyDown, ...rest
}: PanelProps) {
  const root = useRoot(sub ? "SubContent" : "Content");
  const presence = usePresence(open);
  const panel = useRef<HTMLDivElement>(null);
  const setPanel = useComposedRefs(ref, panel, presence.ref);
  const pos = usePosition(anchor, panel, presence.mounted, { side: side ?? (sub ? "right" : "bottom"), align, sideOffset: sideOffset ?? (sub ? 2 : 4) });
  const keys = useMenuKeys(loop);
  const [openSub, setOpenSubState] = useState<string | null>(null);
  const subTimer = useRef<number | undefined>(undefined);
  const setOpenSub = useCallback((id: string | null) => { window.clearTimeout(subTimer.current); subTimer.current = undefined; setOpenSubState(id); }, []);
  const closeSubSoon = useCallback(() => {
    if (subTimer.current !== undefined) return;
    subTimer.current = window.setTimeout(() => { subTimer.current = undefined; setOpenSubState(null); }, 250);
  }, []);
  useEffect(() => () => window.clearTimeout(subTimer.current), []);

  // Escape closes this level only (the topmost layer). A press in a parent menu closes a submenu.
  useDismiss({ enabled: open, inside: [panel, anchor], outside: sub, onDismiss });

  // A press outside every panel of this menu closes all of it, however deep the open submenu is.
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  useEffect(() => {
    if (!open || sub) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || root.triggerRef.current?.contains(t) || t.closest?.(`[data-menu-tree="${root.contentId}"]`)) return;
      onDismissRef.current("outside");
    };
    document.addEventListener("pointerdown", onPointer, true);
    return () => document.removeEventListener("pointerdown", onPointer, true);
  }, [open, sub, root.triggerRef, root.contentId]);

  // Focus on open: the first or last item for keyboard opens, else the menu itself.
  useEffect(() => {
    if (!open) { setOpenSub(null); return; }
    const menu = panel.current;
    if (!menu) return;
    const items = itemsOf(menu);
    if (openFocus.current === "none") return;
    const target = openFocus.current === "first" ? items[0] : openFocus.current === "last" ? items[items.length - 1] : null;
    (target ?? menu).focus({ preventScroll: true });
  }, [open, openFocus]);

  if (!presence.mounted) return null;
  return (
    <Portal container={container}>
      <LevelContext.Provider value={{ openSub, setOpenSub, closeSubSoon }}>
        <div
          ref={setPanel}
          id={menuId}
          role="menu"
          aria-orientation="vertical"
          aria-labelledby={labelledBy}
          tabIndex={-1}
          data-state={presence.state}
          data-side={pos?.side ?? side ?? (sub ? "right" : "bottom")}
          data-align={pos?.align ?? align ?? "start"}
          data-sub={sub ? "" : undefined}
          data-menu-tree={root.contentId}
          className={cn("tx-menu", className)}
          style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, maxHeight: pos?.maxHeight, ...(pos ? null : { opacity: 0 }), ...style }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented) return;
            if (e.key === "Tab") { e.preventDefault(); root.closeAll(true); return; }
            extraKeys?.(e);
            if (!e.defaultPrevented) keys(e);
          }}
          {...rest}
        >
          {children}
        </div>
      </LevelContext.Provider>
    </Portal>
  );
}

/** The menu panel. Portalled, positioned under the trigger, flips when there is no room. */
function Content(props: DropdownMenuContentProps) {
  const ctx = useRoot("Content");
  return (
    <Panel
      {...props}
      open={ctx.open}
      anchor={ctx.triggerRef}
      labelledBy={ctx.triggerId}
      menuId={ctx.contentId}
      openFocus={ctx.openFocus}
      onDismiss={(reason) => ctx.closeAll(reason === "escape")}
    />
  );
}

/* ── Items ──────────────────────────────────────────────────────────────── */

/** The event `onSelect` receives. Call `preventDefault()` to keep the menu open. */
export type MenuSelectEvent = Event;

type ItemBaseProps = Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  ref?: Ref<HTMLDivElement>;
  /** Runs when the item is chosen by click, Enter or Space. `event.preventDefault()` keeps the menu open. */
  onSelect?: (event: MenuSelectEvent) => void;
  /** Greyed out, skipped by the arrow keys, cannot be chosen. */
  disabled?: boolean;
  /** Text for typeahead when the label is not plain text. */
  textValue?: string;
};

type ItemInternalProps = ItemBaseProps & {
  role: "menuitem" | "menuitemcheckbox" | "menuitemradio";
  lead?: ReactNode;
  trail?: ReactNode;
  tone?: "neutral" | "danger";
  asChild?: boolean;
  extra?: Record<string, unknown>;
  /** Submenu triggers open instead of selecting. */
  onActivate?: () => void;
};

function ItemBase({
  role, lead, trail, tone = "neutral", asChild, extra, onActivate, onSelect, disabled = false, textValue,
  className, children, ref, onClick, onKeyDown, onPointerMove, onPointerLeave, ...rest
}: ItemInternalProps) {
  const root = useRoot("Item");
  const level = useContext(LevelContext);

  const select = () => {
    if (disabled) return;
    if (onActivate) { onActivate(); return; }
    const event = new Event("tx.menu.select", { cancelable: true });
    onSelect?.(event);
    if (!event.defaultPrevented) root.closeAll(true);
  };

  const props = {
    ...rest,
    ...extra,
    role,
    tabIndex: -1,
    "aria-disabled": disabled || undefined,
    "data-disabled": disabled ? "" : undefined,
    "data-tone": tone === "danger" ? "danger" : undefined,
    "data-text-value": textValue,
    className: cn("tx-menu-item", className),
    onClick: (e: React.MouseEvent<HTMLDivElement>) => { onClick?.(e); if (disabled) { e.preventDefault(); return; } if (!e.defaultPrevented) select(); },
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerMove?.(e);
      if (e.pointerType === "touch") return;
      const el = e.currentTarget;
      if (!disabled && document.activeElement !== el) el.focus({ preventScroll: true });
      if (disabled) (el.closest('[role="menu"]') as HTMLElement | null)?.focus({ preventScroll: true });
      if (!onActivate && level?.openSub) level.closeSubSoon();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(e);
      const el = e.currentTarget;
      if (document.activeElement === el && el.getAttribute("aria-expanded") !== "true") (el.closest('[role="menu"]') as HTMLElement | null)?.focus({ preventScroll: true });
    },
  };

  if (asChild) return <Slot ref={ref as Ref<HTMLElement>} {...(props as HTMLAttributes<HTMLElement>)}>{children as React.ReactElement}</Slot>;
  return (
    <div ref={ref} {...props}>
      {lead !== undefined ? <span className="tx-menu-lead" aria-hidden="true">{lead}</span> : null}
      <span className="tx-menu-label">{children}</span>
      {trail ? <span className="tx-menu-trail">{trail}</span> : null}
    </div>
  );
}

export type DropdownMenuItemProps = ItemBaseProps & {
  /** An icon before the label. */
  icon?: ReactNode;
  /** A keyboard hint on the right, e.g. "Ctrl+P". Display only — wire the key yourself. */
  shortcut?: ReactNode;
  /** "danger" for destructive actions (Delete, Void). */
  tone?: "neutral" | "danger";
  /** Render your own element (a router Link) as the item. */
  asChild?: boolean;
};

/** One action. */
function Item({ icon, shortcut, tone, asChild, ...rest }: DropdownMenuItemProps) {
  return <ItemBase {...rest} role="menuitem" tone={tone} asChild={asChild} lead={icon ?? undefined} trail={shortcut ? <kbd className="tx-menu-shortcut">{shortcut}</kbd> : undefined} />;
}

export type DropdownMenuCheckboxItemProps = ItemBaseProps & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  shortcut?: ReactNode;
};

/** An on/off option — a column to show, a filter to apply. Closes the menu unless `onSelect` prevents it. */
function CheckboxItem({ checked = false, onCheckedChange, onSelect, shortcut, ...rest }: DropdownMenuCheckboxItemProps) {
  return (
    <ItemBase
      {...rest}
      role="menuitemcheckbox"
      extra={{ "aria-checked": checked, "data-state": checked ? "checked" : "unchecked" }}
      lead={checked ? <CheckIcon size={16} /> : null}
      trail={shortcut ? <kbd className="tx-menu-shortcut">{shortcut}</kbd> : undefined}
      onSelect={(e) => { onSelect?.(e); onCheckedChange?.(!checked); }}
    />
  );
}

export type DropdownMenuRadioGroupProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  value?: string;
  onValueChange?: (value: string) => void;
};

/** One choice out of several — sort order, density, a view. */
function RadioGroup({ value, onValueChange, ref, ...rest }: DropdownMenuRadioGroupProps) {
  return (
    <RadioContext.Provider value={{ value, onValueChange: (v) => onValueChange?.(v) }}>
      <div ref={ref} role="group" {...rest} />
    </RadioContext.Provider>
  );
}

export type DropdownMenuRadioItemProps = ItemBaseProps & { value: string };

function RadioItem({ value, onSelect, ...rest }: DropdownMenuRadioItemProps) {
  const group = useContext(RadioContext);
  if (!group) throw new Error("<DropdownMenu.RadioItem> must be inside <DropdownMenu.RadioGroup>.");
  const checked = group.value === value;
  return (
    <ItemBase
      {...rest}
      role="menuitemradio"
      extra={{ "aria-checked": checked, "data-state": checked ? "checked" : "unchecked" }}
      lead={checked ? <span className="tx-menu-dot" /> : null}
      onSelect={(e) => { onSelect?.(e); group.onValueChange(value); }}
    />
  );
}

type DivProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

/** A small heading over a group of items. Not focusable. */
function Label({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={cn("tx-menu-group-label", className)} {...rest} />;
}

function Separator({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} role="separator" aria-orientation="horizontal" className={cn("tx-menu-separator", className)} {...rest} />;
}

/** Groups related items for screen readers. Label it with `aria-label` or a `DropdownMenu.Label` id. */
function Group({ ref, ...rest }: DivProps) {
  return <div ref={ref} role="group" {...rest} />;
}

/* ── Submenus ───────────────────────────────────────────────────────────── */

export type DropdownMenuSubProps = { children: ReactNode };

/** A nested menu: `Sub` holds a `SubTrigger` (an item) and a `SubContent` (the panel). */
function Sub({ children }: DropdownMenuSubProps) {
  const root = useRoot("Sub");
  const level = useContext(LevelContext);
  const id = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  const openFocus = useRef<FocusTarget>("menu");
  const open = root.open && level?.openSub === id;
  const setOpen = useCallback((v: boolean) => {
    if (!level) return;
    if (v) level.setOpenSub(id);
    else if (level.openSub === id) level.setOpenSub(null);
  }, [level, id]);
  // `keepOpen` re-asserts this submenu, which cancels a pending close from a neighbour's hover.
  const keepOpen = useCallback(() => level?.setOpenSub(id), [level, id]);
  return (
    <SubContext.Provider value={{ id, open, setOpen, triggerRef, triggerId: `${id}-subtrigger`, contentId: `${id}-submenu`, openFocus, keepOpen }}>
      {children}
    </SubContext.Provider>
  );
}

function useSub(part: string): SubCtx {
  const ctx = useContext(SubContext);
  if (!ctx) throw new Error(`<DropdownMenu.${part}> must be inside <DropdownMenu.Sub>.`);
  return ctx;
}

export type DropdownMenuSubTriggerProps = Omit<ItemBaseProps, "onSelect"> & { icon?: ReactNode };

/** The item that opens a submenu: on hover, ArrowRight, Enter or Space. */
function SubTrigger({ icon, ref, ...rest }: DropdownMenuSubTriggerProps) {
  const sub = useSub("SubTrigger");
  const setRef = useComposedRefs(ref, sub.triggerRef as Ref<HTMLDivElement>);
  const hover = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hover.current), []);
  const openWith = (focus: FocusTarget) => {
    sub.openFocus.current = focus;
    // Already open from a hover: just move into it.
    if (sub.open && focus === "first") { focusItem(itemsOf(document.getElementById(sub.contentId))[0]); return; }
    sub.setOpen(true);
  };
  return (
    <ItemBase
      {...rest}
      ref={setRef}
      role="menuitem"
      id={sub.triggerId}
      lead={icon ?? undefined}
      trail={<ChevronRightIcon size={16} className="tx-menu-chevron" />}
      extra={{ "aria-haspopup": "menu", "aria-expanded": sub.open, "aria-controls": sub.open ? sub.contentId : undefined, "data-state": sub.open ? "open" : "closed" }}
      onActivate={() => openWith("first")}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" && !rest.disabled) { e.preventDefault(); openWith("first"); }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "touch" || rest.disabled || sub.open) return;
        window.clearTimeout(hover.current);
        hover.current = window.setTimeout(() => openWith("none"), 100);
      }}
      onPointerLeave={() => window.clearTimeout(hover.current)}
    />
  );
}

export type DropdownMenuSubContentProps = DropdownMenuContentProps;

function SubContent({ onPointerEnter, ...props }: DropdownMenuSubContentProps) {
  const sub = useSub("SubContent");
  const back = () => { sub.setOpen(false); sub.triggerRef.current?.focus({ preventScroll: true }); };
  return (
    <Panel
      {...props}
      sub
      open={sub.open}
      anchor={sub.triggerRef}
      labelledBy={sub.triggerId}
      menuId={sub.contentId}
      openFocus={sub.openFocus}
      onDismiss={(reason) => { if (reason === "escape") back(); else sub.setOpen(false); }}
      onPointerEnter={(e) => { onPointerEnter?.(e); sub.keepOpen(); }}
      extraKeys={(e) => {
        if ((e.target as HTMLElement).closest('[role="menu"]') !== e.currentTarget) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
      }}
    />
  );
}

/**
 * A menu of actions on a button — row actions, "More", a view switcher. Full menu keyboard:
 * arrows, Home/End, typeahead, Enter/Space to choose, ArrowRight/Left for submenus,
 * Escape closes one level, Tab closes all.
 *
 *   <DropdownMenu.Root>
 *     <DropdownMenu.Trigger asChild><IconButton label="Actions"><MoreHorizontalIcon /></IconButton></DropdownMenu.Trigger>
 *     <DropdownMenu.Content>
 *       <DropdownMenu.Item icon={<PencilIcon />} onSelect={edit}>Edit</DropdownMenu.Item>
 *       <DropdownMenu.Separator />
 *       <DropdownMenu.Item tone="danger" icon={<TrashIcon />} onSelect={remove}>Delete</DropdownMenu.Item>
 *     </DropdownMenu.Content>
 *   </DropdownMenu.Root>
 */
export const DropdownMenu = { Root, Trigger, Content, Item, CheckboxItem, RadioGroup, RadioItem, Label, Separator, Group, Sub, SubTrigger, SubContent };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<DropdownMenu.Root>` fails there), so it imports these: `<DropdownMenuRoot>`. */
export const DropdownMenuRoot = DropdownMenu.Root;
export const DropdownMenuTrigger = DropdownMenu.Trigger;
export const DropdownMenuContent = DropdownMenu.Content;
export const DropdownMenuItem = DropdownMenu.Item;
export const DropdownMenuCheckboxItem = DropdownMenu.CheckboxItem;
export const DropdownMenuRadioGroup = DropdownMenu.RadioGroup;
export const DropdownMenuRadioItem = DropdownMenu.RadioItem;
export const DropdownMenuLabel = DropdownMenu.Label;
export const DropdownMenuSeparator = DropdownMenu.Separator;
export const DropdownMenuGroup = DropdownMenu.Group;
export const DropdownMenuSub = DropdownMenu.Sub;
export const DropdownMenuSubTrigger = DropdownMenu.SubTrigger;
export const DropdownMenuSubContent = DropdownMenu.SubContent;
