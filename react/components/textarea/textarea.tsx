"use client";

import { useLayoutEffect, useRef, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useFieldControl } from "../field/field";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
  invalid?: boolean;
  /** Grow with the text, from `rows` up to `maxRows`. */
  autoResize?: boolean;
  maxRows?: number;
};

/** A multi-line text input. Behaves exactly like <textarea>. */
export function Textarea({ invalid, autoResize = false, rows = 3, maxRows = 12, className, style, ref, onInput, ...rest }: TextareaProps) {
  const field = useFieldControl({ ...rest, invalid });
  const own = useRef<HTMLTextAreaElement>(null);
  const setRef = useComposedRefs(ref, own);

  const fit = () => {
    const el = own.current;
    if (!el || !autoResize) return;
    const cs = getComputedStyle(el);
    const line = Number.parseFloat(cs.lineHeight) || 20;
    const pad = Number.parseFloat(cs.paddingTop) + Number.parseFloat(cs.paddingBottom);
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, line * maxRows + pad)}px`;
  };
  useLayoutEffect(fit);

  return (
    <div className={cn("tx-textarea", className)} style={style} data-invalid={field.invalid ? "" : undefined} data-disabled={field.disabled ? "" : undefined}>
      <textarea
        ref={setRef}
        rows={rows}
        {...rest}
        onInput={(e) => { fit(); onInput?.(e); }}
        id={field.id}
        disabled={field.disabled}
        required={field.required}
        aria-invalid={field["aria-invalid"]}
        aria-describedby={field["aria-describedby"]}
        className="tx-textarea-field"
        data-autoresize={autoResize ? "" : undefined}
      />
    </div>
  );
}
