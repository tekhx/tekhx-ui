"use client";

import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";
import { useFieldControl } from "../field/field";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  /** Goes to the <input> — what react-hook-form's `register` needs. */
  ref?: Ref<HTMLInputElement>;
  /** Default "md" (36px). */
  size?: "sm" | "md" | "lg";
  /** Red border and `aria-invalid`. Set automatically inside a Field with an error. */
  invalid?: boolean;
  /** Content inside the box before the text: an icon, "$", "https://". */
  startAdornment?: ReactNode;
  /** Content inside the box after the text: a unit, a clear button. */
  endAdornment?: ReactNode;
  /** Class for the outer box. `className` goes there too; this is kept for symmetry with other kits. */
  wrapperClassName?: string;
};

/**
 * A text input. Behaves exactly like <input>: `value` + `onChange(event)` or
 * `defaultValue`, and every native attribute. `className` styles the visible box;
 * `ref` and the other props go to the <input> itself.
 */
export function Input({ size = "md", invalid, startAdornment, endAdornment, className, wrapperClassName, style, ref, ...rest }: InputProps) {
  const field = useFieldControl({ ...rest, invalid });
  return (
    <div
      className={cn("tx-input", className, wrapperClassName)}
      style={style}
      data-size={size}
      data-invalid={field.invalid ? "" : undefined}
      data-disabled={field.disabled ? "" : undefined}
    >
      {startAdornment ? <span className="tx-input-adornment" data-side="start">{startAdornment}</span> : null}
      <input
        ref={ref}
        {...rest}
        id={field.id}
        disabled={field.disabled}
        required={field.required}
        aria-invalid={field["aria-invalid"]}
        aria-describedby={field["aria-describedby"]}
        className="tx-input-field"
      />
      {endAdornment ? <span className="tx-input-adornment" data-side="end">{endAdornment}</span> : null}
    </div>
  );
}
