"use client";

import { useContext, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import type { Side } from "../../lib/position";
import { InTooltip, Tooltip } from "../tooltip/tooltip";
import { Button, type ButtonProps } from "./button";

export type IconButtonProps = Omit<ButtonProps, "startIcon" | "endIcon" | "children" | "fullWidth"> & {
  /** The icon. */
  children: ReactNode;
  /** What the button does, for screen readers and its tooltip. Required: an icon has no words. */
  label: string;
  /** The tooltip shown on hover and keyboard focus: the `label` by default, your own words (a shortcut,
   *  a hint), or `false` for none. Never shown twice when you wrap the button in your own Tooltip. */
  tooltip?: ReactNode | false;
  /** Side for the tooltip. Default "bottom" — icon buttons mostly sit in bars at the top. */
  tooltipSide?: Side;
  /** A count badge pinned to the icon's top-right corner (unread notifications, items in a queue). 0 or
   *  undefined shows nothing. Say the count in `label` too ("Notifications, 6 unread") — the badge is
   *  hidden from screen readers. */
  count?: number;
  /** Highest number shown before it reads "99+". Default 99. */
  max?: number;
  /** A small dot on the icon's corner instead of a number: "something new". Ignored when `count` shows. */
  dot?: boolean;
  /** The badge colour. Default "danger". */
  badgeTone?: "danger" | "accent" | "warning" | "success" | "neutral";
};

/** A square button holding one icon, named by a tooltip. Default variant "ghost", tone "neutral". */
export function IconButton({ label, tooltip, tooltipSide = "bottom", variant = "ghost", className, title, children, count, max = 99, dot, badgeTone = "danger", ...rest }: IconButtonProps) {
  const wrapped = useContext(InTooltip);
  const shown = count && count > 0 ? (count > max ? `${max}+` : String(count)) : null;
  const badge = shown ? (
    <span className="tx-icon-badge" data-tone={badgeTone} data-wide={shown.length > 1 ? "" : undefined} aria-hidden="true">{shown}</span>
  ) : dot ? (
    <span className="tx-icon-badge" data-tone={badgeTone} data-dot="" aria-hidden="true" />
  ) : null;
  const button = (
    <Button {...rest} variant={variant} aria-label={label} title={title} className={cn("tx-icon-button", className)}>
      {badge ? <span className="tx-icon-badge-anchor">{children}{badge}</span> : children}
    </Button>
  );
  if (wrapped || tooltip === false) return button;
  return <Tooltip content={tooltip ?? label} side={tooltipSide}>{button}</Tooltip>;
}
