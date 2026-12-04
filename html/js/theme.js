/* Light / dark, remembered, following the OS when "system" — data-theme on <html>, as the React ThemeProvider.
 *
 *   <button data-tx-theme-toggle aria-label="Switch theme">…sun/moon icon…</button>   flips light ↔ dark
 *   <div class="tx-button-group" role="group" aria-label="Theme">
 *     <button class="tx-button" data-tx-theme-set="light">Light</button> … "dark" … "system"
 *   </div>
 *
 * The choice lives in localStorage under "tx-theme" (<html data-tx-theme-key="…"> to change it). Put
 * tekhx-boot.js inline in <head> so the page paints in the right theme from the first frame (no flash).
 * Event: tx:theme on <html> with { theme, resolved }. */
import { ICONS } from "./templates.js";
import { emit, register } from "./core.js";

const root = () => document.documentElement;
const key = () => root().dataset.txThemeKey || "tx-theme";
const isTheme = (v) => v === "light" || v === "dark" || v === "system";
const systemDark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

function read() {
  try { const v = localStorage.getItem(key()); return isTheme(v) ? v : "system"; } catch { return "system"; }
}
let choice = null;
export const getTheme = () => choice ?? read();
export const resolvedTheme = () => { const t = getTheme(); return t === "system" ? (systemDark() ? "dark" : "light") : t; };

function paint() {
  const resolved = resolvedTheme();
  root().dataset.theme = resolved;
  const t = getTheme();
  for (const b of document.querySelectorAll("[data-tx-theme-set]")) {
    const on = b.dataset.txThemeSet === t;
    b.setAttribute("aria-pressed", String(on));
    if (b.classList.contains("tx-button")) { b.dataset.variant = on ? "soft" : "outline"; b.dataset.tone = on ? "accent" : "neutral"; }
  }
  for (const b of document.querySelectorAll("[data-tx-theme-toggle]")) {
    const label = resolved === "dark" ? "Switch to light theme" : "Switch to dark theme";
    b.setAttribute("aria-label", label);
    if (b.hasAttribute("data-tx-tooltip")) b.setAttribute("data-tx-tooltip", label);
    const icon = b.querySelector("svg[data-icon]");
    if (icon && (icon.dataset.icon === "sun" || icon.dataset.icon === "moon")) {
      const want = resolved === "dark" ? "sun" : "moon";
      if (icon.dataset.icon !== want) icon.outerHTML = ICONS[`${want}:16`];
    }
  }
}

/** "light" | "dark" | "system": shown at once, remembered, announced. */
export function setTheme(next) {
  if (!isTheme(next)) return;
  choice = next;
  try { localStorage.setItem(key(), next); } catch { /* storage blocked: the choice lasts this visit */ }
  paint();
  emit(root(), "theme", { theme: next, resolved: resolvedTheme() });
}

register("theme", "[data-tx-theme-set], [data-tx-theme-toggle]", (el) => {
  el.addEventListener("click", () => {
    if (el.hasAttribute("data-tx-theme-toggle")) setTheme(resolvedTheme() === "dark" ? "light" : "dark");
    else setTheme(el.dataset.txThemeSet);
  });
  paint();
});

if (typeof window !== "undefined") {
  if (typeof matchMedia === "function") matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (getTheme() === "system") paint(); });
  window.addEventListener("storage", (e) => { if (e.key === key() && isTheme(e.newValue)) { choice = e.newValue; paint(); } });
}

export const theme = { get: getTheme, resolved: resolvedTheme, set: setTheme };
