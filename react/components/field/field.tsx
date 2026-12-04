"use client";

import { createContext, useContext, useId, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";

/* What a Field tells the control inside it. Controls read it if present and
   work the same without it. */
type FieldContextValue = {
  id: string;
  /** The label element's id — for controls that are named by `aria-labelledby` (radio groups, list boxes). */
  labelId?: string;
  hintId?: string;
  errorId?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

/** For control authors: the id, aria wiring and flags of the surrounding Field, or null. */
export function useField(): FieldContextValue | null {
  return useContext(FieldContext);
}

/** Merge a control's own props with its Field's: own props win. */
export function useFieldControl<P extends { id?: string; disabled?: boolean; required?: boolean; invalid?: boolean; "aria-describedby"?: string }>(props: P) {
  const field = useField();
  const invalid = props.invalid ?? field?.invalid ?? false;
  const describedBy = [props["aria-describedby"], field?.hintId, invalid ? field?.errorId : undefined].filter(Boolean).join(" ") || undefined;
  return {
    id: props.id ?? field?.id,
    disabled: props.disabled ?? field?.disabled,
    required: props.required ?? field?.required,
    invalid,
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
  };
}

export type FieldProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  ref?: Ref<HTMLDivElement>;
  /** The visible label. */
  label?: ReactNode;
  /** Help under the control. Hidden while an error shows. */
  hint?: ReactNode;
  /** An error message. Marks the control invalid and is announced with it. */
  error?: ReactNode;
  /** Adds the required marker and passes `required` to the control. */
  required?: boolean;
  disabled?: boolean;
  /** Something at the right end of the label row (a "Forgot?" link, a counter). */
  labelAside?: ReactNode;
  /** Label beside the control instead of above it. */
  orientation?: "vertical" | "horizontal";
  /** The id for the control. Generated when absent. */
  htmlFor?: string;
  children: ReactNode;
};

/**
 * Label, hint and error around one control, wired for screen readers:
 *
 *   <Field label="Email" hint="We send receipts here." error={errors.email?.message}>
 *     <Input type="email" {...register("email")} />
 *   </Field>
 */
export function Field({ label, hint, error, required = false, disabled = false, labelAside, orientation = "vertical", htmlFor, className, children, ref, ...rest }: FieldProps) {
  const auto = useId();
  const id = htmlFor ?? `tx-field-${auto}`;
  const hasError = error != null && error !== false && error !== "";
  const hintId = hint && !hasError ? `${id}-hint` : undefined;
  const errorId = hasError ? `${id}-error` : undefined;

  return (
    <FieldContext.Provider value={{ id, labelId: label ? `${id}-label` : undefined, hintId, errorId, invalid: hasError, required, disabled }}>
      <div
        ref={ref}
        className={cn("tx-field", className)}
        data-orientation={orientation}
        data-invalid={hasError ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        {...rest}
      >
        {label || labelAside ? (
          <div className="tx-field-label-row">
            {label ? (
              <label id={`${id}-label`} className="tx-field-label" htmlFor={id}>
                {label}
                {required ? <span className="tx-field-required" aria-hidden="true">*</span> : null}
              </label>
            ) : <span />}
            {labelAside ? <span className="tx-field-aside">{labelAside}</span> : null}
          </div>
        ) : null}
        <div className="tx-field-body">
          {children}
          {hasError ? (
            <p id={errorId} className="tx-field-error" role="alert">{error}</p>
          ) : hint ? (
            <p id={hintId} className="tx-field-hint">{hint}</p>
          ) : null}
        </div>
      </div>
    </FieldContext.Provider>
  );
}
