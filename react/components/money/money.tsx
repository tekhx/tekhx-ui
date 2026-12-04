import type { HTMLAttributes, Ref } from "react";
import { cn } from "../../lib/cn";
import { kitConfig } from "../../lib/config";
import { formatMoney } from "../../lib/format";

export type MoneyProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  ref?: Ref<HTMLSpanElement>;
  value: number | null | undefined;
  /** ISO 4217 code. Default: the kit's currency. */
  currency?: string;
  /** "$12.9K" — the full amount stays in the tooltip and for screen readers. */
  compact?: boolean;
  /** Negatives in brackets, the accountant's way: "($45.00)". */
  accounting?: boolean;
  /** Always show the sign: "+$45.00" for a change. */
  signed?: boolean;
  /** Colour by sign: negatives red, (with `signed`) positives green. Default false. */
  colored?: boolean;
};

/** An amount of money, formatted for the locale and aligned in columns (tabular figures). */
export function Money({ value, currency = kitConfig.currency, compact = false, accounting = false, signed = false, colored = false, className, title, ref, ...rest }: MoneyProps) {
  const full = formatMoney(value, currency, { accounting, signDisplay: signed ? "exceptZero" : "auto" });
  const text = compact && value != null && Number.isFinite(value)
    ? new Intl.NumberFormat(kitConfig.locale, { style: "currency", currency, notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1, signDisplay: signed ? "exceptZero" : "auto", currencySign: accounting ? "accounting" : "standard" }).format(value)
    : full;
  const sign = value == null || !Number.isFinite(value) || value === 0 ? "zero" : value < 0 ? "negative" : "positive";
  return (
    <span ref={ref} className={cn("tx-money", className)} data-sign={sign} data-colored={colored ? "" : undefined} data-signed={signed ? "" : undefined} title={title ?? (text !== full ? full : undefined)} {...rest}>
      {text !== full ? <><span aria-hidden="true">{text}</span><span className="tx-visually-hidden">{full}</span></> : text}
    </span>
  );
}
