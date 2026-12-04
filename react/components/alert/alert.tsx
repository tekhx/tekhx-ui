"use client";

import { useId, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { IconButton } from "../button/icon-button";
import { AlertTriangleIcon, CheckCircleIcon, InfoIcon, XCircleIcon, XIcon } from "../icon";

export type AlertTone = "info" | "success" | "warning" | "danger" | "neutral";

const ICONS: Record<AlertTone, ReactNode> = {
  info: <InfoIcon />,
  success: <CheckCircleIcon />,
  warning: <AlertTriangleIcon />,
  danger: <XCircleIcon />,
  neutral: <InfoIcon />,
};

export type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  ref?: Ref<HTMLDivElement>;
  /** Colour and default icon. Default "info". */
  tone?: AlertTone;
  /** The headline. The children are the description under it. */
  title?: ReactNode;
  /** Replace the tone's icon, or `false` for none. */
  icon?: ReactNode | false;
  /** Buttons or a link, shown after the text. */
  action?: ReactNode;
  /** Shows a close button that calls this. Hide the alert in your own state. */
  onDismiss?: () => void;
  /** The close button's label. Default "Dismiss". */
  dismissLabel?: string;
};

/**
 * A message in the page flow: an overdue balance, a sync that failed, a change that saved.
 * Danger and warning are announced at once (`role="alert"`); the others politely (`role="status"`).
 */
export function Alert({ tone = "info", title, icon, action, onDismiss, dismissLabel = "Dismiss", className, children, role, ref, ...rest }: AlertProps) {
  const id = useId();
  const shownIcon = icon === false ? null : icon ?? ICONS[tone];
  const hasBody = children != null && children !== false;
  return (
    <div
      ref={ref}
      role={role ?? (tone === "danger" || tone === "warning" ? "alert" : "status")}
      aria-labelledby={title ? `${id}-t` : undefined}
      className={cn("tx-alert", className)}
      data-tone={tone}
      data-dismissible={onDismiss ? "" : undefined}
      {...rest}
    >
      {shownIcon ? <span className="tx-alert-icon" aria-hidden="true">{shownIcon}</span> : null}
      <div className="tx-alert-body">
        {title ? <p className="tx-alert-title" id={`${id}-t`}>{title}</p> : null}
        {hasBody ? <div className="tx-alert-description">{children}</div> : null}
        {action ? <div className="tx-alert-action">{action}</div> : null}
      </div>
      {onDismiss ? (
        <IconButton label={dismissLabel} size="sm" className="tx-alert-close" onClick={onDismiss}>
          <XIcon />
        </IconButton>
      ) : null}
    </div>
  );
}
