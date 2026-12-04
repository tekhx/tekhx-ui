"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useControllableState } from "../../lib/useControllableState";

/* Before paint in the browser (the pill never flashes in the wrong place), a no-op on the server. */
const useBeforePaint = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type SegmentedOption<V extends string = string> = {
  value: V;
  /** The words on the segment. With `hideLabel` it is still the segment's accessible name and tooltip. */
  label: ReactNode;
  /** An icon before the label (16px reads best; 14px in "sm"). */
  icon?: ReactNode;
  /** Show only the icon; the label becomes the accessible name (and `title` when it is text). */
  hideLabel?: boolean;
  disabled?: boolean;
};

export type SegmentedControlProps<V extends string = string> = Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> & {
  ref?: Ref<HTMLDivElement>;
  /** The choices, in order. Two to five read best. */
  options: SegmentedOption<V>[];
  /** The chosen value (controlled). */
  value?: V;
  /** The first choice when uncontrolled. Default: the first option. */
  defaultValue?: V;
  /** Called with the new value when the viewer picks a segment (click, arrow keys, Home / End). */
  onValueChange?: (value: V) => void;
  /** Heights 28 / 32 / 36px — "md" matches a small button, "lg" a default one. Default "md". */
  size?: "sm" | "md" | "lg";
  /** Stretch to the container's width, the segments sharing it equally. Default false. */
  fullWidth?: boolean;
  /** Disable every segment. */
  disabled?: boolean;
  /** The group's accessible name, e.g. "Layout". Use this or `aria-labelledby`. */
  label?: string;
};

/**
 * A row of mutually exclusive choices with a pill that slides to the chosen one — the
 * Mac's segmented control. For switching a view or a mode in place (Cards / Table, All /
 * Unread, Day / Week / Month); use Tabs when each choice owns a panel of content.
 *
 * It is a radio group: one tab stop, arrow keys move and choose, Home / End jump to the
 * ends, disabled segments are skipped. The pill springs with the alive motion settings and
 * stays put with motion off or reduced motion.
 *
 *   <SegmentedControl label="Layout" value={layout} onValueChange={setLayout}
 *     options={[{ value: "cards", label: "Cards", icon: <LayoutGridIcon /> }, { value: "table", label: "Table", icon: <TableIcon /> }]} />
 */
export function SegmentedControl<V extends string = string>({
  options, value, defaultValue, onValueChange, size = "md", fullWidth = false, disabled = false, label,
  className, style, ref, ...rest
}: SegmentedControlProps<V>) {
  const [current, setCurrent] = useControllableState<V | undefined>({ value, defaultValue: defaultValue ?? options[0]?.value, onChange: (v) => { if (v !== undefined) onValueChange?.(v); } });
  const root = useRef<HTMLDivElement | null>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const [animate, setAnimate] = useState(false);
  const baseId = useId();
  const index = options.findIndex((o) => o.value === current);

  /* Measure the chosen segment so the pill can sit under it (and slide on the next change). */
  const measure = useCallback(() => {
    const el = items.current[index];
    if (!el) { setPill(null); return; }
    setPill((prev) => (prev && prev.x === el.offsetLeft && prev.w === el.offsetWidth ? prev : { x: el.offsetLeft, w: el.offsetWidth }));
  }, [index]);
  useBeforePaint(measure, [measure, options.length, size]);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    items.current.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  }, [measure, options.length]);
  /* Slide only after the first placement, so the pill does not fly in from the left on mount. */
  useEffect(() => { if (pill && !animate) { const f = requestAnimationFrame(() => setAnimate(true)); return () => cancelAnimationFrame(f); } }, [pill, animate]);

  const enabled = (i: number) => !disabled && !options[i]?.disabled;
  const pick = (i: number) => { const o = options[i]; if (o && enabled(i)) setCurrent(o.value); };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = options.length;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (enabled(j)) { next = j; break; } } }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { for (let k = 1; k <= n; k++) { const j = (i - k + n) % n; if (enabled(j)) { next = j; break; } } }
    else if (e.key === "Home") { next = options.findIndex((_, j) => enabled(j)); }
    else if (e.key === "End") { for (let j = n - 1; j >= 0; j--) if (enabled(j)) { next = j; break; } }
    if (next < 0) return;
    e.preventDefault();
    pick(next);
    items.current[next]?.focus();
  };
  /* The one tab stop: the chosen segment, or the first enabled one when nothing is chosen. */
  const tabStop = index >= 0 && enabled(index) ? index : options.findIndex((_, j) => enabled(j));

  return (
    <div
      ref={(el) => { root.current = el; if (typeof ref === "function") ref(el); else if (ref) ref.current = el; }}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn("tx-segmented", className)}
      data-size={size}
      data-full-width={fullWidth ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      data-pill={pill ? "" : undefined}
      style={{ ...(pill ? { "--_pill-x": `${pill.x}px`, "--_pill-w": `${pill.w}px` } : null), ...style } as CSSProperties}
      {...rest}
    >
      {pill ? <span className="tx-segmented-pill" data-animate={animate ? "" : undefined} aria-hidden="true" /> : null}
      {options.map((o, i) => {
        const on = i === index;
        const text = typeof o.label === "string" ? o.label : undefined;
        return (
          <button
            key={o.value}
            id={`${baseId}-${i}`}
            ref={(el) => { items.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.hideLabel ? text : undefined}
            title={o.hideLabel ? text : undefined}
            tabIndex={i === tabStop ? 0 : -1}
            disabled={!enabled(i)}
            className="tx-segmented-item"
            data-state={on ? "on" : "off"}
            data-icon-only={o.hideLabel ? "" : undefined}
            onClick={() => pick(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.icon ? <span className="tx-segmented-icon" aria-hidden="true">{o.icon}</span> : null}
            {o.hideLabel ? (text ? null : <span className="tx-visually-hidden">{o.label}</span>) : <span className="tx-segmented-label">{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
