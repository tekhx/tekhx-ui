"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "./hydration";

/** Render into `document.body` (or `container`). Renders nothing on the server and while
 *  hydrating server HTML (the server has no body to portal into, so the first client render
 *  must match), then mounts. Synchronous on the client otherwise, so an overlay opened later
 *  exists in the same commit and focus can move into it straight away. */
export function Portal({ children, container }: { children: ReactNode; container?: Element | null }) {
  const hydrated = useHydrated();
  if (!hydrated || typeof document === "undefined") return null;
  return createPortal(children, container ?? document.body);
}
