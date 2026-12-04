/* Lists and records in the address, so every view can be shared, bookmarked and reloaded:
 *
 *   /invoices?status=overdue&sort=-total&q=northwind    the list, filtered and sorted
 *   /invoices?status=overdue&invoice=INV-1032           …with that invoice open over it
 *
 * Filters replace the history entry (Back does not step through every keystroke);
 * opening a record pushes one, so Back closes it. */
import { useEffect, useMemo } from "react";
import { tableStateFromParams, tableStateToParams, type DataTableColumn, type FiltersState, type SortState } from "@/tekhx-ui";
import { useGo, useParams } from "./nav";

/** `?a=1&b=2` with some keys changed (null removes one). */
export function withParams(params: URLSearchParams, patch: Record<string, string | null | undefined>): string {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") next.delete(k);
    else next.set(k, v);
  }
  const qs = next.toString();
  return qs ? `?${qs}` : "?";
}

/** Search, sort, filters and page of a DataTable, kept in the address. Spread the result onto <DataTable>. */
export function useTableUrl<T>(columns: DataTableColumn<T>[], defaultSort: SortState = null) {
  const params = useParams();
  const go = useGo();
  const state = useMemo(() => tableStateFromParams(params, columns), [params, columns]);
  const write = (patch: Partial<{ search: string; sort: SortState; filters: FiltersState; page: number }>) => {
    const next = { ...state, sort: state.sort ?? defaultSort, ...patch };
    const isDefault = JSON.stringify(next.sort) === JSON.stringify(defaultSort);
    go.replace(withParams(params, tableStateToParams({ ...next, sort: isDefault ? null : next.sort }, columns)));
  };
  return {
    search: state.search,
    onSearchChange: (search: string) => write({ search, page: 1 }),
    sort: state.sort ?? defaultSort,
    onSortChange: (sort: SortState) => write({ sort }),
    filters: state.filters,
    onFiltersChange: (filters: FiltersState) => write({ filters, page: 1 }),
    page: state.page,
    onPageChange: (page: number) => write({ page }),
  };
}

/* Which records were opened from inside the app (then Close = Back, so the history stays clean) rather than
   arriving with the address (a shared link: then Close just drops the param). Keyed by param, holding the id. */
const openedHere = new Map<string, string>();

/** A record named in the address: `?invoice=INV-1042`. */
export function useRecordParam(key: string) {
  const params = useParams();
  const go = useGo();
  const value = params.get(key);
  // Closed some other way (the browser's Back): forget it.
  useEffect(() => { if (!value) openedHere.delete(key); }, [key, value]);
  return {
    value,
    open: (id: string) => {
      openedHere.set(key, id);
      go.push(withParams(params, { [key]: id }));
    },
    close: () => {
      const mine = value != null && openedHere.get(key) === value;
      openedHere.delete(key);
      if (mine) go.back();
      else go.replace(withParams(params, { [key]: null }));
    },
  };
}
