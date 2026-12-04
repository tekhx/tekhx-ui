"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { ChevronRightIcon, MoreHorizontalIcon } from "../icon";

export type BreadcrumbItem = {
  label: ReactNode;
  /** Where the crumb goes. The last item is the current page and is never a link. */
  href?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /** An icon before the label (a home icon on the first crumb, say). */
  icon?: ReactNode;
};

export type BreadcrumbLinkProps = {
  href: string;
  className: string;
  title?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  children: ReactNode;
};

export type BreadcrumbsProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  ref?: Ref<HTMLElement>;
  /** The trail, root first. The last item is the current page. */
  items: BreadcrumbItem[];
  /** Collapse the middle into "…" when there are more items than this. Default 4. */
  maxItems?: number;
  /** Items kept before the "…". Default 1. */
  itemsBeforeCollapse?: number;
  /** Items kept after the "…". Default 2. */
  itemsAfterCollapse?: number;
  /** Between items. A chevron when not given. */
  separator?: ReactNode;
  /** Render links through your router: `renderLink={(p) => <Link to={p.href} {...p} />}`. Without it, a plain `<a>`. */
  renderLink?: (props: BreadcrumbLinkProps) => ReactNode;
  /** Longest a label may grow before it is cut with "…". Default 220px. */
  maxLabelWidth?: number | string;
  /** Label of the "…" button. Default "Show N more". */
  expandLabel?: (hidden: number) => string;
};

const text = (n: ReactNode) => (typeof n === "string" || typeof n === "number" ? String(n) : undefined);

/**
 * Where the current page sits: Sales › Invoices › INV-2026-0142.
 * Long trails collapse their middle into a "…" button that expands them.
 */
export function Breadcrumbs({
  items, maxItems = 4, itemsBeforeCollapse = 1, itemsAfterCollapse = 2, separator, renderLink, maxLabelWidth = 220,
  expandLabel = (n) => `Show ${n} more`, className, style, ref, ...rest
}: BreadcrumbsProps) {
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const focusAfterExpand = useRef(false);

  const collapse = !expanded && items.length > maxItems && itemsBeforeCollapse + itemsAfterCollapse < items.length;
  const before = Math.max(0, itemsBeforeCollapse);
  const after = Math.max(1, itemsAfterCollapse);
  const hidden = collapse ? items.length - before - after : 0;

  useEffect(() => {
    if (!expanded || !focusAfterExpand.current) return;
    focusAfterExpand.current = false;
    // Put focus on the first crumb that was hidden, so keyboard users land where the "…" was.
    const target = listRef.current?.querySelectorAll<HTMLElement>(".tx-breadcrumbs-item")[before]?.querySelector<HTMLElement>("a, button, [tabindex]");
    target?.focus();
  }, [expanded, before]);

  const sep = <span className="tx-breadcrumbs-separator" aria-hidden="true">{separator ?? <ChevronRightIcon size={14} />}</span>;

  const crumb = (item: BreadcrumbItem, index: number) => {
    const current = index === items.length - 1;
    const content = (
      <>
        {item.icon ? <span className="tx-breadcrumbs-icon" aria-hidden="true">{item.icon}</span> : null}
        <span className="tx-breadcrumbs-label">{item.label}</span>
      </>
    );
    const title = text(item.label);
    if (current) {
      return <span className="tx-breadcrumbs-current" aria-current="page" title={title}>{content}</span>;
    }
    if (item.href != null) {
      const props: BreadcrumbLinkProps = { href: item.href, className: "tx-breadcrumbs-link", title, onClick: item.onClick, children: content };
      return renderLink ? renderLink(props) : <a {...props} />;
    }
    if (item.onClick) {
      return <button type="button" className="tx-breadcrumbs-link" title={title} onClick={item.onClick}>{content}</button>;
    }
    return <span className="tx-breadcrumbs-text" title={title}>{content}</span>;
  };

  const shown: Array<{ item: BreadcrumbItem; index: number } | "ellipsis"> = collapse
    ? [
        ...items.slice(0, before).map((item, i) => ({ item, index: i })),
        "ellipsis" as const,
        ...items.slice(items.length - after).map((item, i) => ({ item, index: items.length - after + i })),
      ]
    : items.map((item, index) => ({ item, index }));

  return (
    <nav
      ref={ref}
      aria-label="Breadcrumb"
      className={cn("tx-breadcrumbs", className)}
      data-collapsed={collapse ? "" : undefined}
      style={{ "--tx-breadcrumbs-max": typeof maxLabelWidth === "number" ? `${maxLabelWidth}px` : maxLabelWidth, ...style } as CSSProperties}
      {...rest}
    >
      <ol ref={listRef} className="tx-breadcrumbs-list">
        {shown.map((entry, i) =>
          entry === "ellipsis" ? (
            <li key="ellipsis" className="tx-breadcrumbs-item">
              {i > 0 ? sep : null}
              <button
                type="button"
                className="tx-breadcrumbs-ellipsis"
                aria-label={expandLabel(hidden)}
                title={expandLabel(hidden)}
                onClick={() => { focusAfterExpand.current = true; setExpanded(true); }}
              >
                <MoreHorizontalIcon size={16} />
              </button>
            </li>
          ) : (
            <li key={entry.index} className="tx-breadcrumbs-item">
              {i > 0 ? sep : null}
              {crumb(entry.item, entry.index)}
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
