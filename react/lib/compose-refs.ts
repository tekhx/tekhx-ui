"use client";

import { useCallback, type Ref } from "react";

type PossibleRef<T> = Ref<T> | undefined;

function setRef<T>(ref: PossibleRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

/** One callback ref that writes to several refs. */
export function composeRefs<T>(...refs: PossibleRef<T>[]): (node: T | null) => void {
  return (node) => { for (const r of refs) setRef(r, node); };
}

export function useComposedRefs<T>(...refs: PossibleRef<T>[]): (node: T | null) => void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback(composeRefs(...refs), refs);
}
