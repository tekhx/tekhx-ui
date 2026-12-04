"use client";

import { createContext, useContext, useId, useRef, type HTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { useField, useFieldControl } from "../field/field";

type Ctx = {
  name: string;
  value: string | null;
  setValue: (v: string) => void;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  size: "sm" | "md";
  variant: "default" | "card";
};
const RadioGroupContext = createContext<Ctx | null>(null);

export type RadioGroupRootProps = Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> & {
  ref?: Ref<HTMLDivElement>;
  /** The selected item's value (controlled). `null` selects none. */
  value?: string | null;
  /** The item selected at first (uncontrolled). */
  defaultValue?: string | null;
  /** Called with the newly selected value. */
  onValueChange?: (value: string) => void;
  /** Shared `name` of the radio inputs, so the choice submits with a native form. Generated when absent. */
  name?: string;
  /** Default "vertical". Arrow keys follow it, and both axes work. */
  orientation?: "vertical" | "horizontal";
  /** Disables every item. */
  disabled?: boolean;
  /** Marks the group required (`aria-required` and `required` on the inputs). */
  required?: boolean;
  /** Red marks and `aria-invalid`. Set automatically inside a Field with an error. */
  invalid?: boolean;
  /** Default "md". */
  size?: "sm" | "md";
  /** "card" draws each item as a bordered tile — for picking a plan, a payment method, a warehouse. Default "default". */
  variant?: "default" | "card";
};

function Root({ value, defaultValue = null, onValueChange, name, orientation = "vertical", disabled, required, invalid, size = "md", variant = "default", className, children, onKeyDown, ref, ...rest }: RadioGroupRootProps) {
  const field = useFieldControl({ ...rest, disabled, required, invalid });
  const [current, setCurrent] = useControllableState<string | null>({ value, defaultValue, onChange: onValueChange as ((v: string | null) => void) | undefined });
  const auto = useId();
  const own = useRef<HTMLDivElement>(null);
  const setRef = useComposedRefs(ref, own);
  const fieldLabelId = useField()?.labelId;
  const labelId = rest["aria-labelledby"] != null || rest["aria-label"] != null ? undefined : fieldLabelId;

  // Arrow keys move and select, the way native radios do — handled here so every
  // browser (and the test DOM) behaves the same, skipping disabled items.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    const edge = e.key === "Home" ? "first" : e.key === "End" ? "last" : null;
    if (!step && !edge) return;
    const items = Array.from(own.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []).filter((el) => !el.disabled);
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLInputElement);
    const next = edge === "first" ? items[0]! : edge === "last" ? items[items.length - 1]! : items[(at + step + items.length) % items.length]!;
    next.focus();
    setCurrent(next.value);
  };

  return (
    <RadioGroupContext.Provider value={{ name: name ?? `tx-radio-${auto}`, value: current, setValue: setCurrent, disabled: !!field.disabled, required: !!field.required, invalid: field.invalid, size, variant }}>
      <div
        ref={setRef}
        role="radiogroup"
        aria-labelledby={labelId}
        {...rest}
        id={field.id}
        aria-orientation={orientation}
        aria-required={field.required || undefined}
        aria-invalid={field["aria-invalid"]}
        aria-describedby={field["aria-describedby"]}
        aria-disabled={field.disabled || undefined}
        className={cn("tx-radio-group", className)}
        data-orientation={orientation}
        data-variant={variant}
        data-size={size}
        data-invalid={field.invalid ? "" : undefined}
        data-disabled={field.disabled ? "" : undefined}
        onKeyDown={onKey}
      >
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
}

export type RadioGroupItemProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "value" | "checked" | "defaultChecked" | "name"> & {
  /** Goes to the <input type="radio">. */
  ref?: Ref<HTMLInputElement>;
  /** What the group's value becomes when this item is picked. */
  value: string;
  /** Text beside the dot. Clicking it picks the item. */
  label?: ReactNode;
  /** Smaller text under the label, linked with `aria-describedby`. */
  description?: ReactNode;
  /** Content at the far end of a card item: a badge, a lead time, an icon. */
  aside?: ReactNode;
};

/** One choice. The whole row (or card) is its label. */
function Item({ value, label, description, aside, disabled, className, style, children, onChange, ref, ...rest }: RadioGroupItemProps) {
  const ctx = useContext(RadioGroupContext);
  if (!ctx) throw new Error("<RadioGroup.Item> must be inside <RadioGroup.Root>.");
  const auto = useId();
  const descriptionId = description ? `tx-radio-${auto}-desc` : undefined;
  const checked = ctx.value === value;
  const isDisabled = ctx.disabled || !!disabled;

  return (
    <label
      className={cn("tx-radio", className)}
      style={style}
      data-variant={ctx.variant}
      data-size={ctx.size}
      data-state={checked ? "checked" : "unchecked"}
      data-invalid={ctx.invalid ? "" : undefined}
      data-disabled={isDisabled ? "" : undefined}
    >
      <span className="tx-radio-box">
        <input
          ref={ref}
          type="radio"
          {...rest}
          name={ctx.name}
          value={value}
          checked={checked}
          disabled={isDisabled}
          required={ctx.required}
          aria-describedby={[rest["aria-describedby"], descriptionId].filter(Boolean).join(" ") || undefined}
          className="tx-radio-input"
          onChange={(e) => { onChange?.(e); if (e.target.checked) ctx.setValue(value); }}
        />
        <span className="tx-radio-control" aria-hidden="true" />
      </span>
      {label != null || description != null || children != null ? (
        <span className="tx-radio-text">
          {label != null ? <span className="tx-radio-label">{label}</span> : null}
          {description != null ? <span id={descriptionId} className="tx-radio-description">{description}</span> : null}
          {children}
        </span>
      ) : null}
      {aside != null ? <span className="tx-radio-aside">{aside}</span> : null}
    </label>
  );
}

/**
 * One choice out of a few, all visible. Native radio inputs sharing a `name`,
 * so the choice submits with a form; arrow keys move and select.
 *
 *   <RadioGroup.Root defaultValue="net-30" aria-label="Payment terms">
 *     <RadioGroup.Item value="due" label="Due on receipt" />
 *     <RadioGroup.Item value="net-30" label="Net 30" description="Most customers" />
 *   </RadioGroup.Root>
 *
 * `variant="card"` draws bordered tiles for bigger choices.
 */
export const RadioGroup = { Root, Item };

/* The parts as named exports too. A Next.js Server Component cannot dot into a client module
   (`<RadioGroup.Root>` fails there), so it imports these: `<RadioGroupRoot>`. */
export const RadioGroupRoot = RadioGroup.Root;
export const RadioGroupItem = RadioGroup.Item;
