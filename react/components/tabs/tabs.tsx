"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";

type Ctx = {
  value: string | undefined;
  select: (v: string) => void;
  baseId: string;
  orientation: "horizontal" | "vertical";
  activationMode: "automatic" | "manual";
  variant: "line" | "pill";
  /** Values that have a Tabs.Content — a tab points at its panel (aria-controls) only when one exists,
   *  so a tab row used as a filter (no panels) never references a missing id. */
  panels: ReadonlySet<string>;
  register: (v: string) => () => void;
};
const TabsContext = createContext<Ctx | null>(null);

function useTabs(part: string): Ctx {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<Tabs.${part}> must be inside <Tabs.Root>.`);
  return ctx;
}

/** A value made safe for an id attribute. */
const slug = (v: string) => v.replace(/[^A-Za-z0-9_-]/g, (c) => `_${c.charCodeAt(0).toString(16)}`);
const tabId = (base: string, v: string) => `${base}-tab-${slug(v)}`;
const panelId = (base: string, v: string) => `${base}-panel-${slug(v)}`;

export type TabsRootProps = Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "dir"> & {
  ref?: Ref<HTMLDivElement>;
  /** The selected tab (controlled). */
  value?: string;
  /** The tab selected first (uncontrolled). */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Default "horizontal". Vertical uses Up/Down arrows and stacks the list beside the panels. */
  orientation?: "horizontal" | "vertical";
  /** "automatic" (default): arrow keys select as they move. "manual": arrows move focus, Enter or Space selects — for panels that load data. */
  activationMode?: "automatic" | "manual";
  /** "line" (default): an underline under the active tab. "pill": a segmented control. */
  variant?: "line" | "pill";
};

function Root({ value, defaultValue, onValueChange, orientation = "horizontal", activationMode = "automatic", variant = "line", className, ref, ...rest }: TabsRootProps) {
  const [current, setCurrent] = useControllableState<string | undefined>({ value, defaultValue, onChange: onValueChange as (v: string | undefined) => void });
  const baseId = useId();
  const [panels, setPanels] = useState<ReadonlySet<string>>(() => new Set());
  const register = useCallback((v: string) => {
    setPanels((s) => (s.has(v) ? s : new Set(s).add(v)));
    return () => setPanels((s) => { if (!s.has(v)) return s; const n = new Set(s); n.delete(v); return n; });
  }, []);
  return (
    <TabsContext.Provider value={{ value: current, select: setCurrent, baseId, orientation, activationMode, variant, panels, register }}>
      <div ref={ref} data-orientation={orientation} data-variant={variant} className={cn("tx-tabs", className)} {...rest} />
    </TabsContext.Provider>
  );
}

export type TabsListProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Arrow keys wrap from the last tab to the first. Default true. */
  loop?: boolean;
};

/** The row of tabs. Label it with `aria-label` when the page has more than one tab set. Scrolls sideways when it does not fit. */
function List({ loop = true, className, ref, onKeyDown, children, ...rest }: TabsListProps) {
  const ctx = useTabs("List");
  const list = useRef<HTMLDivElement>(null);
  const setRef = useComposedRefs(ref, list);

  // Roving tabindex: exactly one tab is in the Tab order — the selected one, else the first.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const tabs = Array.from(el.querySelectorAll<HTMLElement>('[role="tab"]'));
    if (tabs.length && !tabs.some((t) => t.tabIndex === 0)) {
      const first = tabs.find((t) => !t.hasAttribute("disabled"));
      if (first) first.tabIndex = 0;
    }
  });

  return (
    <div
      ref={setRef}
      role="tablist"
      aria-orientation={ctx.orientation}
      data-orientation={ctx.orientation}
      data-variant={ctx.variant}
      className={cn("tx-tabs-list", className)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'));
        const at = tabs.indexOf(document.activeElement as HTMLButtonElement);
        if (at < 0) return;
        const prev = ctx.orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
        const next = ctx.orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
        let to = -1;
        if (e.key === next) to = at + 1 < tabs.length ? at + 1 : loop ? 0 : at;
        else if (e.key === prev) to = at > 0 ? at - 1 : loop ? tabs.length - 1 : at;
        else if (e.key === "Home") to = 0;
        else if (e.key === "End") to = tabs.length - 1;
        else return;
        e.preventDefault();
        const tab = tabs[to]!;
        tab.focus();
        tab.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        if (ctx.activationMode === "automatic") ctx.select(tab.dataset.value!);
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export type TabsTriggerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value"> & {
  ref?: Ref<HTMLButtonElement>;
  /** Names the tab; matches a `Tabs.Content` value. */
  value: string;
  /** A count after the label — "Invoices 12", "Pending 4". */
  count?: ReactNode;
  /** An icon before the label. */
  icon?: ReactNode;
};

function Trigger({ value, count, icon, disabled, className, children, ref, onClick, onFocus, ...rest }: TabsTriggerProps) {
  const ctx = useTabs("Trigger");
  const selected = ctx.value === value;
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      id={tabId(ctx.baseId, value)}
      aria-selected={selected}
      aria-controls={selected && ctx.panels.has(value) ? panelId(ctx.baseId, value) : undefined}
      tabIndex={selected ? 0 : -1}
      disabled={disabled}
      data-state={selected ? "active" : "inactive"}
      data-disabled={disabled ? "" : undefined}
      data-value={value}
      className={cn("tx-tabs-trigger", className)}
      onClick={(e) => { onClick?.(e); if (!e.defaultPrevented && !disabled) ctx.select(value); }}
      {...rest}
    >
      {icon ? <span className="tx-tabs-icon" aria-hidden="true">{icon}</span> : null}
      <span className="tx-tabs-label">{children}</span>
      {count != null && count !== "" ? <span className="tx-tabs-count">{count}</span> : null}
    </button>
  );
}

export type TabsContentProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Matches a `Tabs.Trigger` value. */
  value: string;
  /** Keep the panel in the DOM (hidden) while inactive — for forms that must keep their input, or heavy views. Default false: inactive panels unmount. */
  forceMount?: boolean;
};

function Content({ value, forceMount = false, className, ref, ...rest }: TabsContentProps) {
  const ctx = useTabs("Content");
  const selected = ctx.value === value;
  const { register } = ctx;
  useEffect(() => register(value), [register, value]);
  if (!selected && !forceMount) return null;
  return (
    <div
      ref={ref}
      role="tabpanel"
      id={panelId(ctx.baseId, value)}
      aria-labelledby={tabId(ctx.baseId, value)}
      tabIndex={0}
      hidden={!selected}
      data-state={selected ? "active" : "inactive"}
      data-orientation={ctx.orientation}
      className={cn("tx-tabs-content", className)}
      {...rest}
    />
  );
}

/**
 * Views of one record or page, one at a time.
 *
 *   <Tabs.Root defaultValue="overview">
 *     <Tabs.List aria-label="Customer">
 *       <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
 *       <Tabs.Trigger value="invoices" count={12}>Invoices</Tabs.Trigger>
 *     </Tabs.List>
 *     <Tabs.Content value="overview">…</Tabs.Content>
 *     <Tabs.Content value="invoices">…</Tabs.Content>
 *   </Tabs.Root>
 */
export const Tabs = { Root, List, Trigger, Content };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<Tabs.Root>` fails there), so it imports these: `<TabsRoot>`. */
export const TabsRoot = Tabs.Root;
export const TabsList = Tabs.List;
export const TabsTrigger = Tabs.Trigger;
export const TabsContent = Tabs.Content;
