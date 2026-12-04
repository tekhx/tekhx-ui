"use client";

import { useId, useLayoutEffect, useRef, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useFieldControl } from "../field/field";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> & {
  /** Goes to the <input type="checkbox"> — what react-hook-form's `register` needs. */
  ref?: Ref<HTMLInputElement>;
  /** Default "md" (16px box, 14px text). */
  size?: "sm" | "md";
  /** Red border and `aria-invalid`. Set automatically inside a Field with an error. */
  invalid?: boolean;
  /** The "some but not all" state of a select-all box. Shows a dash and announces "mixed". */
  indeterminate?: boolean;
  /** Text beside the box. Clicking it toggles the box. */
  label?: ReactNode;
  /** Smaller text under the label, linked with `aria-describedby`. */
  description?: ReactNode;
};

/**
 * A checkbox. A real <input type="checkbox"> sits under the drawn box, so it
 * behaves exactly like the native one: `checked` + `onChange(event)` or
 * `defaultChecked`, `name`, `value`, `required`, and `register` works unchanged.
 * `className` styles the outer label; `ref` and the other props go to the input.
 *
 *   <Checkbox label="Send a copy to the customer" defaultChecked />
 */
export function Checkbox({ size = "md", invalid, indeterminate = false, label, description, className, style, ref, ...rest }: CheckboxProps) {
  const field = useFieldControl({ ...rest, invalid });
  const own = useRef<HTMLInputElement>(null);
  const setRef = useComposedRefs(ref, own);
  const auto = useId();
  const descriptionId = description ? `tx-checkbox-${auto}-desc` : undefined;

  // `indeterminate` exists only as a DOM property, never an attribute.
  useLayoutEffect(() => {
    if (own.current) own.current.indeterminate = indeterminate;
  }, [indeterminate]);

  const hasText = label != null || description != null;
  const Root = hasText ? "label" : "span";

  return (
    <Root
      className={cn("tx-checkbox", className)}
      style={style}
      data-size={size}
      data-invalid={field.invalid ? "" : undefined}
      data-disabled={field.disabled ? "" : undefined}
    >
      <span className="tx-checkbox-box">
        <input
          ref={setRef}
          type="checkbox"
          {...rest}
          id={field.id}
          disabled={field.disabled}
          required={field.required}
          aria-invalid={field["aria-invalid"]}
          aria-describedby={[field["aria-describedby"], descriptionId].filter(Boolean).join(" ") || undefined}
          aria-checked={indeterminate ? "mixed" : rest["aria-checked"]}
          className="tx-checkbox-input"
        />
        <span className="tx-checkbox-control" aria-hidden="true">
          <svg className="tx-checkbox-check" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.4l2.9 2.9 6-6.3" /></svg>
          <svg className="tx-checkbox-dash" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 8h8" /></svg>
        </span>
      </span>
      {hasText ? (
        <span className="tx-checkbox-text">
          {label != null ? <span className="tx-checkbox-label">{label}</span> : null}
          {description != null ? <span id={descriptionId} className="tx-checkbox-description">{description}</span> : null}
        </span>
      ) : null}
    </Root>
  );
}
