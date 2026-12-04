"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

export type Side = "top" | "right" | "bottom" | "left";
export type Align = "start" | "center" | "end";

export type PositionOptions = {
  side?: Side;
  align?: Align;
  /** Gap between anchor and panel, px. Default 6. */
  sideOffset?: number;
  /** Minimum distance from the viewport edge, px. Default 8. */
  collisionPadding?: number;
  /** Match the anchor's width (select lists). */
  matchWidth?: boolean;
};

export type Position = { top: number; left: number; side: Side; align: Align; anchorWidth: number; maxHeight: number };

const opposite: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };

function compute(anchor: DOMRect, panel: { width: number; height: number }, o: Required<Omit<PositionOptions, "matchWidth">>): Position {
  const vw = window.innerWidth, vh = window.innerHeight, pad = o.collisionPadding, gap = o.sideOffset;
  const room: Record<Side, number> = { top: anchor.top - gap - pad, bottom: vh - anchor.bottom - gap - pad, left: anchor.left - gap - pad, right: vw - anchor.right - gap - pad };
  const need = (s: Side) => (s === "top" || s === "bottom" ? panel.height : panel.width);
  let side = o.side;
  if (room[side] < need(side) && room[opposite[side]] > room[side]) side = opposite[side];

  let top = 0, left = 0;
  const vertical = side === "top" || side === "bottom";
  if (vertical) {
    top = side === "bottom" ? anchor.bottom + gap : anchor.top - gap - panel.height;
    left = o.align === "start" ? anchor.left : o.align === "end" ? anchor.right - panel.width : anchor.left + anchor.width / 2 - panel.width / 2;
    left = Math.min(Math.max(left, pad), Math.max(pad, vw - pad - panel.width));
  } else {
    left = side === "right" ? anchor.right + gap : anchor.left - gap - panel.width;
    top = o.align === "start" ? anchor.top : o.align === "end" ? anchor.bottom - panel.height : anchor.top + anchor.height / 2 - panel.height / 2;
    top = Math.min(Math.max(top, pad), Math.max(pad, vh - pad - panel.height));
    /* No room on either side (a submenu on a phone): overlap the anchor rather than leave the screen. */
    left = Math.min(Math.max(left, pad), Math.max(pad, vw - pad - panel.width));
  }
  const maxHeight = Math.max(120, vertical ? room[side] : vh - pad * 2);
  if (side === "top" && panel.height > room.top) top = Math.max(pad, anchor.top - gap - Math.min(panel.height, maxHeight));
  return { top, left, side, align: o.align, anchorWidth: anchor.width, maxHeight };
}

/**
 * Place a floating panel next to its anchor with `position: fixed`, flipping to the
 * other side and shifting along it when the viewport is too tight. Follows scroll,
 * resize and size changes of either element while `open`.
 */
export function usePosition(anchor: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>, open: boolean, opts: PositionOptions = {}): Position | null {
  const { side = "bottom", align = "start", sideOffset = 6, collisionPadding = 8 } = opts;
  const [pos, setPos] = useState<Position | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    let frame = 0;
    const update = () => {
      const a = anchor.current, p = panel.current;
      if (!a || !p) return;
      const next = compute(a.getBoundingClientRect(), { width: p.offsetWidth, height: p.offsetHeight }, { side, align, sideOffset, collisionPadding });
      setPos((prev) => (prev && prev.top === next.top && prev.left === next.left && prev.side === next.side && prev.anchorWidth === next.anchorWidth && prev.maxHeight === next.maxHeight ? prev : next));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    if (anchor.current) ro.observe(anchor.current);
    if (panel.current) ro.observe(panel.current);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule, true); window.removeEventListener("resize", schedule); ro.disconnect(); };
  }, [open, anchor, panel, side, align, sideOffset, collisionPadding]);

  return pos;
}
