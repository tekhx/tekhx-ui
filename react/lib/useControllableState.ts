"use client";

import { useCallback, useRef, useState } from "react";

/**
 * State that is controlled when `value` is given and uncontrolled otherwise —
 * the pattern behind every `value` / `defaultValue` / `onValueChange` prop.
 */
export function useControllableState<T>(opts: { value?: T; defaultValue: T; onChange?: (v: T) => void }): [T, (next: T | ((prev: T) => T)) => void] {
  const { value, defaultValue, onChange } = opts;
  const [own, setOwn] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : own;
  const ref = useRef(current);
  ref.current = current;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const set = useCallback((next: T | ((prev: T) => T)) => {
    const v = typeof next === "function" ? (next as (p: T) => T)(ref.current) : next;
    if (Object.is(v, ref.current)) return;
    if (!controlled) setOwn(v);
    ref.current = v;
    onChangeRef.current?.(v);
  }, [controlled]);

  return [current, set];
}
