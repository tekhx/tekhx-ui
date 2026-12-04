"use client";

import { useEffect, useRef, type RefObject } from "react";

/* Open overlays form a stack: Escape and outside presses go to the top one only,
   so a Select open inside a Dialog closes itself, not the dialog. */
const stack: symbol[] = [];

/**
 * Call `onDismiss` on Escape, or on a press outside every element in `inside`,
 * while `enabled`. Only the most recently opened layer responds.
 */
export function useDismiss(opts: {
  enabled: boolean;
  onDismiss: (reason: "escape" | "outside") => void;
  inside: Array<RefObject<HTMLElement | null>>;
  escape?: boolean;
  outside?: boolean;
}) {
  const { enabled, escape = true, outside = true } = opts;
  const latest = useRef(opts);
  latest.current = opts;

  useEffect(() => {
    if (!enabled) return;
    const id = Symbol("layer");
    stack.push(id);
    const isTop = () => stack[stack.length - 1] === id;

    const onKey = (e: KeyboardEvent) => {
      if (!escape || e.key !== "Escape" || !isTop() || e.defaultPrevented) return;
      e.preventDefault();
      latest.current.onDismiss("escape");
    };
    const onPointer = (e: PointerEvent) => {
      if (!outside || !isTop()) return;
      const t = e.target as Node | null;
      if (t && latest.current.inside.some((r) => r.current?.contains(t))) return;
      latest.current.onDismiss("outside");
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [enabled, escape, outside]);
}
