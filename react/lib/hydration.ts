"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

/* Server rendering (Next.js, Remix…) paints HTML before the browser runs any code; React then
   hydrates it and the first client render must produce the SAME output. Anything the server
   cannot know — localStorage, a media query, the OS theme, the platform, the viewer's clock —
   must start at a server-safe value while hydrating and switch right after. In a client-only app
   (Vite) there is no hydration, so these read the browser on the very first render: no flash. */

const noSubscribe = () => () => {};

/** False during server rendering and hydration, true afterwards — and true on the first render
 *  of a client-only app or of anything mounted after hydration (a dialog opened later). */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

/** Does this media query match? `serverValue` (default false) while server rendering and hydrating. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener?.("change", onChange);
      return () => mq.removeEventListener?.("change", onChange);
    },
    () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query).matches : serverValue),
    () => serverValue,
  );
}

/** `useState` whose first value comes from the browser (localStorage, a cookie…): `read()` on the
 *  first render of a client-only app; `fallback` while hydrating server HTML, then `read()` right
 *  after hydration, before the browser paints. */
export function useBrowserState<T>(read: () => T, fallback: T): [T, Dispatch<SetStateAction<T>>] {
  const hydrated = useHydrated();
  const [value, setValue] = useState<T>(() => (hydrated ? read() : fallback));
  const hydrating = useRef(!hydrated);
  useLayoutEffect(() => { // never runs on the server; before paint in the browser
    if (!hydrating.current) return;
    hydrating.current = false;
    setValue(read());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, setValue];
}
