import { Icon, type IconName } from "../icon/icon";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";

export type EmptyStateProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  ref?: Ref<HTMLDivElement>;
  /** An icon in a soft tile: a kit icon name ("inbox") or an element (`<InboxIcon />`). */
  icon?: IconName | ReactNode;
  /** What is empty: "No invoices yet", "No results for 'acme'". */
  title: ReactNode;
  /** One sentence on why, or what to do next. */
  description?: ReactNode;
  /** One or two buttons. */
  action?: ReactNode;
  /** "sm" for inside a table or card, "md" (default) for a whole page region. */
  size?: "sm" | "md";
  /** "plain" (default) or "dashed" — a dashed frame, for a drop zone or an empty board column. */
  variant?: "plain" | "dashed";
  /** The title's element. Default "h3". */
  titleAs?: "h2" | "h3" | "h4" | "p";
};

/** What a list, table or page shows when there is nothing in it yet — and the way forward. */
export function EmptyState({ icon, title, description, action, size = "md", variant = "plain", titleAs: TitleTag = "h3", className, children, ref, ...rest }: EmptyStateProps) {
  return (
    <div ref={ref} className={cn("tx-empty-state", className)} data-size={size} data-variant={variant} {...rest}>
      {icon ? <div className="tx-empty-state-icon" aria-hidden="true">{typeof icon === "string" ? <Icon name={icon as IconName} /> : icon}</div> : null}
      <TitleTag className="tx-empty-state-title">{title}</TitleTag>
      {description ? <p className="tx-empty-state-description">{description}</p> : null}
      {children}
      {action ? <div className="tx-empty-state-action">{action}</div> : null}
    </div>
  );
}
