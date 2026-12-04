"use client";

import { useId, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { formatPercent } from "../../lib/format";

export type ProgressTone = "accent" | "neutral" | "info" | "success" | "warning" | "danger";

type Shared = {
  /** Current value. Leave undefined for an indeterminate bar (work under way, length unknown). */
  value?: number | null;
  /** Default 100. */
  max?: number;
  /** Fill colour. Default "accent". */
  tone?: ProgressTone;
  /** A visible label. Without it, pass `aria-label`. */
  label?: ReactNode;
  /** Show the value as text ("42%", or `formatValue`'s result). */
  showValue?: boolean;
  /** Turn the value into words for the screen and for `aria-valuetext`. A percent when not given. */
  formatValue?: (value: number, max: number) => string;
};

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
const defaultFormat = (v: number, max: number) => formatPercent(max > 0 ? v / max : 0, 0);

function useBar({ value, max = 100, formatValue = defaultFormat }: Shared) {
  const determinate = value != null && Number.isFinite(value);
  const v = determinate ? clamp(value!, max) : 0;
  const ratio = max > 0 ? v / max : 0;
  const text = determinate ? formatValue(v, max) : undefined;
  const aria = {
    role: "progressbar" as const,
    "aria-valuemin": 0,
    "aria-valuemax": max,
    "aria-valuenow": determinate ? v : undefined,
    "aria-valuetext": text,
  };
  return { determinate, ratio, text, aria };
}

export type ProgressProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & Shared & {
  ref?: Ref<HTMLDivElement>;
  /** Track thickness: sm 4px, md 6px (default), lg 10px. */
  size?: "sm" | "md" | "lg";
};

/** A linear progress bar: an import, an upload, a budget used. */
export function Progress({ value, max = 100, tone = "accent", size = "md", label, showValue = false, formatValue, className, style, ref, "aria-label": ariaLabel, ...rest }: ProgressProps) {
  const id = useId();
  const { determinate, ratio, text, aria } = useBar({ value, max, formatValue });
  return (
    <div ref={ref} className={cn("tx-progress", className)} data-tone={tone} data-size={size} data-state={determinate ? (ratio >= 1 ? "complete" : "loading") : "indeterminate"} style={style} {...rest}>
      {label || (showValue && text) ? (
        <div className="tx-progress-header">
          {label ? <span className="tx-progress-label" id={`${id}-l`}>{label}</span> : <span />}
          {showValue && text ? <span className="tx-progress-value" aria-hidden="true">{text}</span> : null}
        </div>
      ) : null}
      <div className="tx-progress-track" {...aria} aria-label={ariaLabel} aria-labelledby={label && !ariaLabel ? `${id}-l` : undefined}>
        <div className="tx-progress-fill" style={determinate ? ({ "--_ratio": ratio } as CSSProperties) : undefined} />
      </div>
    </div>
  );
}

export type ProgressCircleProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & Shared & {
  ref?: Ref<HTMLDivElement>;
  /** Diameter: sm 24, md 40 (default), lg 64. The value shows inside only from md up. */
  size?: "sm" | "md" | "lg";
  /** Ring thickness in px. Scales with size when not given. */
  thickness?: number;
};

const DIAMETER = { sm: 24, md: 40, lg: 64 } as const;
const THICK = { sm: 3, md: 4, lg: 6 } as const;

/** A ring-shaped progress indicator, with the value in the middle. */
export function ProgressCircle({ value, max = 100, tone = "accent", size = "md", thickness, label, showValue = false, formatValue, className, ref, "aria-label": ariaLabel, ...rest }: ProgressCircleProps) {
  const id = useId();
  const { determinate, ratio, text, aria } = useBar({ value, max, formatValue });
  const d = DIAMETER[size];
  const t = thickness ?? THICK[size];
  const r = (d - t) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div ref={ref} className={cn("tx-progress-circle", className)} data-tone={tone} data-size={size} data-state={determinate ? (ratio >= 1 ? "complete" : "loading") : "indeterminate"} {...rest}>
      <div className="tx-progress-ring" style={{ width: d, height: d }} {...aria} aria-label={ariaLabel} aria-labelledby={label && !ariaLabel ? `${id}-l` : undefined}>
        <svg viewBox={`0 0 ${d} ${d}`} width={d} height={d} aria-hidden="true">
          <circle className="tx-progress-ring-track" cx={d / 2} cy={d / 2} r={r} strokeWidth={t} fill="none" />
          <circle
            className="tx-progress-ring-fill"
            cx={d / 2} cy={d / 2} r={r} strokeWidth={t} fill="none" strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={determinate ? c * (1 - ratio) : c * 0.72}
            transform={`rotate(-90 ${d / 2} ${d / 2})`}
          />
        </svg>
        {showValue && text && size !== "sm" ? <span className="tx-progress-ring-value" aria-hidden="true">{text}</span> : null}
      </div>
      {label ? <span className="tx-progress-label" id={`${id}-l`}>{label}</span> : null}
    </div>
  );
}
