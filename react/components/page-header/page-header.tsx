import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";

export type PageHeaderProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  ref?: Ref<HTMLElement>;
  title: ReactNode;
  description?: ReactNode;
  /** Above the title: a Breadcrumbs. */
  breadcrumbs?: ReactNode;
  /** Buttons at the end: the page's main action last. */
  actions?: ReactNode;
  /** Under the title row: Tabs, filters. */
  children?: ReactNode;
  /** Stay at the top while the content scrolls under it (a long form, a modal). Opaque, with a hairline. */
  sticky?: boolean;
};

/** The top of a list or dashboard page: where you are, what it is, and its main actions. For one record, use RecordView.Header. */
export function PageHeader({ title, description, breadcrumbs, actions, children, sticky, className, ref, ...rest }: PageHeaderProps) {
  return (
    <header ref={ref} className={cn("tx-page-header", className)} data-sticky={sticky ? "" : undefined} {...rest}>
      {breadcrumbs ? <div className="tx-page-header-crumbs">{breadcrumbs}</div> : null}
      <div className="tx-page-header-row">
        <div className="tx-page-header-heading">
          <h1 className="tx-page-header-title">{title}</h1>
          {description ? <p className="tx-page-header-description">{description}</p> : null}
        </div>
        {actions ? <div className="tx-page-header-actions">{actions}</div> : null}
      </div>
      {children ? <div className="tx-page-header-extra">{children}</div> : null}
    </header>
  );
}
