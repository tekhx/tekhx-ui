import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";

export type BadgeTone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";
export type BadgeVariant = "solid" | "soft" | "outline";

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  ref?: Ref<HTMLSpanElement>;
  /** Colour. Default "neutral". */
  tone?: BadgeTone;
  /** "soft" (default) is a tinted fill with tone ink; "solid" a full fill; "outline" a tone border on the surface. */
  variant?: BadgeVariant;
  /** "sm" 20px, "md" 22px (default). */
  size?: "sm" | "md";
  /** An icon before the label. */
  icon?: ReactNode;
  /** A small dot in the tone colour before the label — the status-chip look. */
  dot?: boolean;
};

/** A short label in a pill: a count, a category, a state. `<Badge tone="success">Paid</Badge>`. */
export function Badge({ tone = "neutral", variant = "soft", size = "md", icon, dot = false, className, children, ref, ...rest }: BadgeProps) {
  return (
    <span ref={ref} className={cn("tx-badge", className)} data-tone={tone} data-variant={variant} data-size={size} {...rest}>
      {dot ? <span className="tx-badge-dot" aria-hidden="true" /> : null}
      {icon ? <span className="tx-badge-icon" aria-hidden="true">{icon}</span> : null}
      {children != null && children !== false ? <span className="tx-badge-label">{children}</span> : null}
    </span>
  );
}
