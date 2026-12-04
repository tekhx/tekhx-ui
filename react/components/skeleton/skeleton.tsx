import type { CSSProperties, HTMLAttributes, Ref } from "react";
import { cn } from "../../lib/cn";

const len = (v: number | string | undefined) => (typeof v === "number" ? `${v}px` : v);

export type SkeletonProps = HTMLAttributes<HTMLSpanElement> & {
  ref?: Ref<HTMLSpanElement>;
  /** Number (px) or any CSS length. Full width when not given. */
  width?: number | string;
  /** Number (px) or any CSS length. Default 14px (one line of text). */
  height?: number | string;
  /** Corner radius. The control radius (6px) when not given. */
  radius?: number | string;
  /** A circle `width` across (avatars). Default size 40. */
  circle?: boolean;
};

/**
 * A placeholder block shown while content loads. Hidden from screen readers —
 * mark the loading region itself with `aria-busy="true"`.
 */
export function Skeleton({ width, height, radius, circle = false, className, style, ref, ...rest }: SkeletonProps) {
  const size = circle ? len(width ?? height ?? 40) : undefined;
  const s: CSSProperties = {
    width: size ?? len(width),
    height: size ?? len(height),
    borderRadius: circle ? "50%" : len(radius),
    ...style,
  };
  return <span ref={ref} aria-hidden="true" className={cn("tx-skeleton", className)} data-shape={circle ? "circle" : "block"} style={s} {...rest} />;
}

export type SkeletonTextProps = HTMLAttributes<HTMLSpanElement> & {
  ref?: Ref<HTMLSpanElement>;
  /** Number of lines. Default 3. */
  lines?: number;
  /** Width of the last line, so the block reads as a paragraph. Default "60%". */
  lastLineWidth?: number | string;
  /** Line height in px. Default 12. */
  lineHeight?: number;
  /** Space between lines in px. Default 8. */
  gap?: number;
};

/** Several skeleton lines standing in for a paragraph. */
export function SkeletonText({ lines = 3, lastLineWidth = "60%", lineHeight = 12, gap = 8, className, style, ref, ...rest }: SkeletonTextProps) {
  return (
    <span ref={ref} aria-hidden="true" className={cn("tx-skeleton-text", className)} style={{ gap, ...style }} {...rest}>
      {Array.from({ length: Math.max(1, lines) }, (_, i) => (
        <Skeleton key={i} height={lineHeight} width={i === lines - 1 && lines > 1 ? lastLineWidth : "100%"} />
      ))}
    </span>
  );
}
