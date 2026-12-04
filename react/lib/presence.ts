"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Keep an overlay mounted while its closing animation plays.
 * Returns whether to render and the `data-state` to put on it; the CSS animates
 * `[data-state="closed"]` and the element unmounts when that animation ends.
 */
export function usePresence(open: boolean): { mounted: boolean; state: "open" | "closed"; ref: (el: HTMLElement | null) => void } {
  const [mounted, setMounted] = useState(open);
  const el = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) { setMounted(true); return; }
    const node = el.current;
    if (!node) { setMounted(false); return; }
    const name = getComputedStyle(node).animationName;
    if (!name || name === "none") { setMounted(false); return; }
    const done = (e: AnimationEvent) => { if (e.target === node) setMounted(false); };
    node.addEventListener("animationend", done);
    const t = window.setTimeout(() => setMounted(false), 400);
    return () => { node.removeEventListener("animationend", done); window.clearTimeout(t); };
  }, [open]);

  return { mounted: open || mounted, state: open ? "open" : "closed", ref: (n) => { el.current = n; } };
}
