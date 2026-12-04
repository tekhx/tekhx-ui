"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";
import { Slot } from "../../lib/slot";

export type ButtonVariant = "solid" | "soft" | "outline" | "ghost" | "link";
export type Tone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";
export type Size = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>;
  /** Default "solid". */
  variant?: ButtonVariant;
  /** Default "accent" for solid and soft, "neutral" for outline and ghost. */
  tone?: Tone;
  /** Default "md" (36px). */
  size?: Size;
  /** Shows a spinner, sets `aria-busy` and blocks presses. */
  loading?: boolean;
  /** An icon before the label. Replaced by the spinner while loading. */
  startIcon?: ReactNode;
  /** An icon after the label. */
  endIcon?: ReactNode;
  /** Stretch to the container's width. */
  fullWidth?: boolean;
  /** Render the single child (a link, a router Link) with the button's look and behaviour. */
  asChild?: boolean;
};

function Spinner() {
  return (
    <svg className="tx-button-spinner" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" opacity=".25" />
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  );
}

/**
 * The action control. Five looks (`variant`) in six colours (`tone`), three sizes,
 * a loading state, icons either side, and `asChild` to put the look on a link.
 */
export function Button({
  variant = "solid", tone, size = "md", loading = false, startIcon, endIcon, fullWidth, asChild,
  className, children, disabled, type, ref, onClick, ...rest
}: ButtonProps) {
  const t = tone ?? (variant === "outline" || variant === "ghost" ? "neutral" : "accent");
  const inert = disabled || loading;
  const shared = {
    ...rest,
    className: cn("tx-button", fullWidth && "tx-button-full", className),
    "data-variant": variant,
    "data-tone": t,
    "data-size": size,
    "data-loading": loading ? "" : undefined,
    "data-disabled": inert ? "" : undefined,
    "aria-busy": loading || undefined,
  };
  const content = (
    <>
      {loading ? <Spinner /> : startIcon ? <span className="tx-button-icon">{startIcon}</span> : null}
      {children != null && children !== false ? <span className="tx-button-label">{children}</span> : null}
      {endIcon ? <span className="tx-button-icon">{endIcon}</span> : null}
    </>
  );

  if (asChild) {
    return (
      <Slot ref={ref as Ref<HTMLElement>} {...shared} aria-disabled={inert || undefined} onClick={(e) => { if (inert) { e.preventDefault(); return; } onClick?.(e as never); }}>
        {children}
      </Slot>
    );
  }
  return (
    <button ref={ref} type={type ?? "button"} disabled={inert} onClick={onClick} {...shared}>
      {content}
    </button>
  );
}
