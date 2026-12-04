"use client";

import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";
import { formatNumber } from "../../lib/format";
import { useControllableState } from "../../lib/useControllableState";
import { Button } from "../button/button";
import { ButtonGroup } from "../button/button-group";
import { IconButton } from "../button/icon-button";
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from "../icon";

/** The page numbers to show, with "ellipsis" where a run is skipped: [1, "ellipsis", 4, 5, 6, "ellipsis", 65]. */
export function paginationRange(page: number, pageCount: number, siblingCount = 1, boundaryCount = 1): Array<number | "ellipsis"> {
  const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  // Pages shown when every slot is filled: boundaries + siblings + current + two ellipses.
  const slots = boundaryCount * 2 + siblingCount * 2 + 3;
  if (pageCount <= slots) return range(1, pageCount);

  const startPages = range(1, boundaryCount);
  const endPages = range(pageCount - boundaryCount + 1, pageCount);
  const siblingsStart = Math.max(Math.min(page - siblingCount, pageCount - boundaryCount - siblingCount * 2 - 1), boundaryCount + 2);
  const siblingsEnd = Math.min(Math.max(page + siblingCount, boundaryCount + siblingCount * 2 + 2), pageCount - boundaryCount - 1);

  return [
    ...startPages,
    ...(siblingsStart > boundaryCount + 2 ? ["ellipsis" as const] : boundaryCount + 1 < pageCount - boundaryCount ? [boundaryCount + 1] : []),
    ...range(siblingsStart, siblingsEnd),
    ...(siblingsEnd < pageCount - boundaryCount - 1 ? ["ellipsis" as const] : pageCount - boundaryCount > boundaryCount ? [pageCount - boundaryCount] : []),
    ...endPages,
  ];
}

export type PaginationProps = Omit<HTMLAttributes<HTMLElement>, "onChange"> & {
  ref?: Ref<HTMLElement>;
  /** The current page, from 1. Controlled. */
  page?: number;
  /** The first page when uncontrolled. Default 1. */
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Number of pages. Or give `total` and `pageSize` and it is worked out. */
  pageCount?: number;
  /** Number of records across all pages. Enables the "Showing 21–40 of 1,284" summary. */
  total?: number;
  /** Records per page. Controlled. */
  pageSize?: number;
  /** Records per page when uncontrolled. Falls back to the first of `pageSizeOptions`, else 20. */
  defaultPageSize?: number;
  /** Show a rows-per-page picker with these choices, e.g. [20, 50, 100]. */
  pageSizeOptions?: number[];
  /** Called when the rows-per-page picker changes. The page moves so the first visible record stays in view. */
  onPageSizeChange?: (pageSize: number) => void;
  /** Pages shown either side of the current one. Default 1. */
  siblingCount?: number;
  /** Pages always shown at each end. Default 1. */
  boundaryCount?: number;
  /** Show the "Showing…" summary when `total` is known. Default true. */
  showSummary?: boolean;
  /** Write the summary yourself. */
  renderSummary?: (info: { from: number; to: number; total: number; page: number; pageCount: number }) => ReactNode;
  /** Button size: "sm" 32px or "md" 36px (default). */
  size?: "sm" | "md";
  /** Label of the rows-per-page picker. Default "Rows". */
  pageSizeLabel?: string;
};

/**
 * Pages through a long list: previous and next, page numbers with ellipses, an optional
 * rows-per-page picker and a "Showing 21–40 of 1,284" summary. Narrow containers get a
 * compact "Page 3 of 65" with only previous and next.
 */
export function Pagination({
  page, defaultPage = 1, onPageChange, pageCount, total, pageSize, defaultPageSize, pageSizeOptions, onPageSizeChange,
  siblingCount = 1, boundaryCount = 1, showSummary = true, renderSummary, size = "md", pageSizeLabel = "Rows",
  className, ref, ...rest
}: PaginationProps) {
  const [size_, setSize] = useControllableState({ value: pageSize, defaultValue: defaultPageSize ?? pageSizeOptions?.[0] ?? 20, onChange: onPageSizeChange });
  const [rawPage, setPage] = useControllableState({ value: page, defaultValue: defaultPage, onChange: onPageChange });
  const count = Math.max(1, pageCount ?? (total != null ? Math.ceil(total / Math.max(1, size_)) : 1));
  const current = Math.min(Math.max(1, Math.floor(rawPage)), count);

  const go = (p: number) => { const next = Math.min(Math.max(1, p), count); if (next !== current) setPage(next); };
  const changeSize = (s: number) => {
    if (s === size_) return;
    const firstIndex = (current - 1) * size_;
    setSize(s);
    setPage(Math.floor(firstIndex / s) + 1);
  };

  const from = total != null && total > 0 ? (current - 1) * size_ + 1 : 0;
  const to = total != null ? Math.min(current * size_, total) : 0;
  const summary = total != null && showSummary
    ? renderSummary
      ? renderSummary({ from, to, total, page: current, pageCount: count })
      : total === 0
        ? "No records"
        : <>Showing <b>{formatNumber(from)}–{formatNumber(to)}</b> of <b>{formatNumber(total)}</b></>
    : null;

  const btnSize = size;
  const items = paginationRange(current, count, siblingCount, boundaryCount);

  return (
    <nav ref={ref} aria-label="Pagination" className={cn("tx-pagination", className)} data-size={size} {...rest}>
      <div className="tx-pagination-inner">
        {summary != null || pageSizeOptions?.length ? (
          <div className="tx-pagination-meta">
            {summary != null ? <p className="tx-pagination-summary" aria-live="polite">{summary}</p> : null}
            {pageSizeOptions?.length ? (
              <div className="tx-pagination-size">
                <span className="tx-pagination-size-label" aria-hidden="true">{pageSizeLabel}</span>
                <ButtonGroup attached aria-label="Rows per page">
                  {pageSizeOptions.map((opt) => (
                    <Button
                      key={opt}
                      size="sm"
                      variant={opt === size_ ? "soft" : "outline"}
                      tone={opt === size_ ? "accent" : "neutral"}
                      aria-pressed={opt === size_}
                      aria-label={`${opt} rows per page`}
                      onClick={() => changeSize(opt)}
                    >
                      {formatNumber(opt)}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="tx-pagination-pages">
          <IconButton label="Previous page" variant="outline" size={btnSize} disabled={current <= 1} onClick={() => go(current - 1)} className="tx-pagination-prev">
            <ChevronLeftIcon />
          </IconButton>
          <ul className="tx-pagination-list">
            {items.map((it, i) =>
              it === "ellipsis" ? (
                <li key={`e${i}`} className="tx-pagination-ellipsis" aria-hidden="true"><MoreHorizontalIcon size={16} /></li>
              ) : (
                <li key={it}>
                  <Button
                    size={btnSize}
                    variant={it === current ? "soft" : "ghost"}
                    tone={it === current ? "accent" : "neutral"}
                    className="tx-pagination-page"
                    aria-current={it === current ? "page" : undefined}
                    aria-label={`Page ${it}`}
                    data-selected={it === current ? "" : undefined}
                    onClick={() => go(it)}
                  >
                    {formatNumber(it)}
                  </Button>
                </li>
              ),
            )}
          </ul>
          <span className="tx-pagination-compact" aria-current="page">Page <b>{formatNumber(current)}</b> of {formatNumber(count)}</span>
          <IconButton label="Next page" variant="outline" size={btnSize} disabled={current >= count} onClick={() => go(current + 1)} className="tx-pagination-next">
            <ChevronRightIcon />
          </IconButton>
        </div>
      </div>
    </nav>
  );
}
