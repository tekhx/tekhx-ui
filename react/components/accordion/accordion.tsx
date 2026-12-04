"use client";

import { createContext, useContext, useId, type ButtonHTMLAttributes, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useControllableState } from "../../lib/useControllableState";
import { Icon } from "../icon/icon";

type RootCtx = {
  open: string[];
  toggle: (value: string) => void;
  baseId: string;
  disabled: boolean;
  headingLevel: 2 | 3 | 4 | 5 | 6;
};
const RootContext = createContext<RootCtx | null>(null);
type ItemCtx = { value: string; open: boolean; disabled: boolean; triggerId: string; panelId: string };
const ItemContext = createContext<ItemCtx | null>(null);

function useRoot(part: string): RootCtx {
  const ctx = useContext(RootContext);
  if (!ctx) throw new Error(`<Accordion.${part}> must be inside <Accordion.Root>.`);
  return ctx;
}
function useItem(part: string): ItemCtx {
  const ctx = useContext(ItemContext);
  if (!ctx) throw new Error(`<Accordion.${part}> must be inside <Accordion.Item>.`);
  return ctx;
}

/** A value made safe for an id attribute. */
const slug = (v: string) => v.replace(/[^A-Za-z0-9_-]/g, (c) => `_${c.charCodeAt(0).toString(16)}`);

type RootBase = Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "dir"> & {
  ref?: Ref<HTMLDivElement>;
  /** "line" (default): rows divided by hairlines. "contained": one bordered box. "separated": each item its own card. */
  variant?: "line" | "contained" | "separated";
  /** "sm" for dense side panels, "md" (default). */
  size?: "sm" | "md";
  /** Every item read-only and shut to presses. */
  disabled?: boolean;
  /** The heading level each trigger sits in, to fit the page outline. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
};

export type AccordionSingleProps = RootBase & {
  /** "single" (default): one item open at a time. */
  type?: "single";
  /** The open item (controlled); `null` for none. */
  value?: string | null;
  /** The item open first (uncontrolled). */
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** The open item can be closed again, leaving none open. Default true. */
  collapsible?: boolean;
};

export type AccordionMultipleProps = RootBase & {
  /** "multiple": any number open at once. */
  type: "multiple";
  /** The open items (controlled). */
  value?: string[];
  /** The items open first (uncontrolled). */
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  collapsible?: never;
};

export type AccordionRootProps = AccordionSingleProps | AccordionMultipleProps;

function Root({ type = "single", value, defaultValue, onValueChange, collapsible = true, variant = "line", size = "md", disabled = false, headingLevel = 3, className, onKeyDown, ref, ...rest }: AccordionRootProps) {
  const multiple = type === "multiple";
  const toList = (v: unknown): string[] | undefined => (v === undefined ? undefined : Array.isArray(v) ? v : v == null ? [] : [v as string]);
  const [open, setOpen] = useControllableState<string[]>({
    value: toList(value),
    defaultValue: toList(defaultValue) ?? [],
    onChange: (next) => (onValueChange as ((v: unknown) => void) | undefined)?.(multiple ? next : next[0] ?? null),
  });
  const baseId = useId();

  const toggle = (v: string) => {
    if (multiple) { setOpen(open.includes(v) ? open.filter((x) => x !== v) : [...open, v]); return; }
    if (open.includes(v)) { if (collapsible) setOpen([]); return; }
    setOpen([v]);
  };

  // Arrow keys move between this accordion's headers (not a nested one's), Home / End jump to the ends.
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const root = e.currentTarget;
    const target = e.target as HTMLElement;
    if (!target.matches(".tx-accordion-trigger") || target.closest(".tx-accordion") !== root) return;
    const triggers = Array.from(root.querySelectorAll<HTMLButtonElement>(".tx-accordion-trigger:not([disabled])")).filter((t) => t.closest(".tx-accordion") === root);
    const at = triggers.indexOf(target as HTMLButtonElement);
    const to = e.key === "Home" ? 0 : e.key === "End" ? triggers.length - 1 : e.key === "ArrowDown" ? (at + 1) % triggers.length : (at - 1 + triggers.length) % triggers.length;
    e.preventDefault();
    triggers[to]?.focus();
  };

  return (
    <RootContext.Provider value={{ open, toggle, baseId, disabled, headingLevel }}>
      <div
        ref={ref}
        className={cn("tx-accordion", className)}
        data-variant={variant}
        data-size={size}
        data-type={type}
        data-disabled={disabled ? "" : undefined}
        onKeyDown={keys}
        {...rest}
      />
    </RootContext.Provider>
  );
}

export type AccordionItemProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Names the item: what `value` / `onValueChange` hold. */
  value: string;
  /** This item cannot be opened or closed. */
  disabled?: boolean;
};

function Item({ value, disabled = false, className, ref, ...rest }: AccordionItemProps) {
  const root = useRoot("Item");
  const open = root.open.includes(value);
  const off = disabled || root.disabled;
  const id = `${root.baseId}-${slug(value)}`;
  return (
    <ItemContext.Provider value={{ value, open, disabled: off, triggerId: `${id}-trigger`, panelId: `${id}-panel` }}>
      <div ref={ref} className={cn("tx-accordion-item", className)} data-state={open ? "open" : "closed"} data-disabled={off ? "" : undefined} {...rest} />
    </ItemContext.Provider>
  );
}

export type AccordionTriggerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  ref?: Ref<HTMLButtonElement>;
  /** An icon before the title: a kit icon element. */
  icon?: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** Something at the end, before the chevron: a count, a status chip. */
  meta?: ReactNode;
};

function Trigger({ icon, description, meta, className, children, onClick, ref, ...rest }: AccordionTriggerProps) {
  const root = useRoot("Trigger");
  const item = useItem("Trigger");
  const H = `h${root.headingLevel}` as "h3";
  return (
    <H className="tx-accordion-heading">
      <button
        ref={ref}
        type="button"
        id={item.triggerId}
        aria-expanded={item.open}
        aria-controls={item.panelId}
        disabled={item.disabled}
        data-state={item.open ? "open" : "closed"}
        className={cn("tx-accordion-trigger", className)}
        onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) root.toggle(item.value); }}
        {...rest}
      >
        {icon ? <span className="tx-accordion-icon" aria-hidden="true">{icon}</span> : null}
        <span className="tx-accordion-title">
          <span className="tx-accordion-label">{children}</span>
          {description ? <span className="tx-accordion-description">{description}</span> : null}
        </span>
        {meta ? <span className="tx-accordion-meta">{meta}</span> : null}
        <Icon name="chevron-down" className="tx-accordion-chevron" aria-hidden="true" still />
      </button>
    </H>
  );
}

export type AccordionContentProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
};

/** The panel. It stays in the page while shut (so find-in-page and the height animation work) but is inert. */
function Content({ className, children, ref, ...rest }: AccordionContentProps) {
  const item = useItem("Content");
  return (
    <div
      ref={ref}
      id={item.panelId}
      role="region"
      aria-labelledby={item.triggerId}
      inert={!item.open}
      data-state={item.open ? "open" : "closed"}
      className={cn("tx-accordion-content", className)}
      {...rest}
    >
      <div className="tx-accordion-clip">
        <div className="tx-accordion-body">{children}</div>
      </div>
    </div>
  );
}

/**
 * Sections that open one at a time (or several): FAQs, settings groups, a long form's
 * optional parts. Headers are buttons inside headings; arrow keys move between them.
 *
 *   <Accordion.Root defaultValue="billing">
 *     <Accordion.Item value="billing">
 *       <Accordion.Trigger>How does billing work?</Accordion.Trigger>
 *       <Accordion.Content>Invoices go out on the first of the month…</Accordion.Content>
 *     </Accordion.Item>
 *   </Accordion.Root>
 */
export const Accordion = { Root, Item, Trigger, Content };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<Accordion.Root>` fails there), so it imports these: `<AccordionRoot>`. */
export const AccordionRoot = Accordion.Root;
export const AccordionItem = Accordion.Item;
export const AccordionTrigger = Accordion.Trigger;
export const AccordionContent = Accordion.Content;
