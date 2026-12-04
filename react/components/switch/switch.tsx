"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useFieldControl } from "../field/field";

export type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> & {
  /** Goes to the <input type="checkbox" role="switch"> — what react-hook-form's `register` needs. */
  ref?: Ref<HTMLInputElement>;
  /** Default "md" (34 × 20 track); "sm" is 28 × 16. */
  size?: "sm" | "md";
  /** Red outline and `aria-invalid`. Set automatically inside a Field with an error. */
  invalid?: boolean;
  /** Text beside the switch. Clicking it flips the switch. */
  label?: ReactNode;
  /** Smaller text under the label, linked with `aria-describedby`. */
  description?: ReactNode;
  /** Which side of the switch the text sits. "start" makes a settings row: text left, switch right. Default "end". */
  labelPosition?: "start" | "end";
};

/**
 * An on/off switch for settings that apply at once. A real
 * <input type="checkbox" role="switch"> sits under the drawn track, so it behaves
 * exactly like a native checkbox: `checked` + `onChange(event)` or `defaultChecked`,
 * `name`, `register`. `className` styles the outer label; `ref` and the rest go to the input.
 *
 *   <Switch label="Email me when an invoice is paid" defaultChecked />
 */
export function Switch({ size = "md", invalid, label, description, labelPosition = "end", className, style, ref, ...rest }: SwitchProps) {
  const field = useFieldControl({ ...rest, invalid });
  const auto = useId();
  const descriptionId = description ? `tx-switch-${auto}-desc` : undefined;
  const hasText = label != null || description != null;
  const Root = hasText ? "label" : "span";

  return (
    <Root
      className={cn("tx-switch", className)}
      style={style}
      data-size={size}
      data-label-position={labelPosition}
      data-invalid={field.invalid ? "" : undefined}
      data-disabled={field.disabled ? "" : undefined}
    >
      <span className="tx-switch-box">
        <input
          ref={ref}
          type="checkbox"
          role="switch"
          {...rest}
          id={field.id}
          disabled={field.disabled}
          required={field.required}
          aria-invalid={field["aria-invalid"]}
          aria-describedby={[field["aria-describedby"], descriptionId].filter(Boolean).join(" ") || undefined}
          className="tx-switch-input"
        />
        <span className="tx-switch-track" aria-hidden="true"><span className="tx-switch-thumb" /></span>
      </span>
      {hasText ? (
        <span className="tx-switch-text">
          {label != null ? <span className="tx-switch-label">{label}</span> : null}
          {description != null ? <span id={descriptionId} className="tx-switch-description">{description}</span> : null}
        </span>
      ) : null}
    </Root>
  );
}
