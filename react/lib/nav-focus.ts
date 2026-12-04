"use client";

import { useEffect } from "react";

/* Focus opens a hover overlay (Tooltip, HoverCard) only when the person moved it with the keyboard
   (Tab, arrows) — not when a dialog or menu opening moved it for them, which would put an overlay in
   the way of Escape. One listener pair for the whole page, shared by every overlay, installed by the
   first overlay that mounts (never at import: the module also loads on the server). */
let lastNavKey = 0;
let listening = false;
const NAV_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);

function listen() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  // Any other key (Enter opening a dialog) or a press means the next focus move is not navigation.
  document.addEventListener("keydown", (e) => { lastNavKey = NAV_KEYS.has(e.key) ? Date.now() : 0; }, true);
  document.addEventListener("pointerdown", () => { lastNavKey = 0; }, true);
}

/** Start watching navigation keys (once per page). Call it in every overlay that uses `focusFromNavigation`. */
export function useNavigationKeys(): void {
  useEffect(listen, []);
}

/** True when the focus that just happened came from a navigation key pressed in the last 800ms. */
export const focusFromNavigation = () => Date.now() - lastNavKey < 800;
