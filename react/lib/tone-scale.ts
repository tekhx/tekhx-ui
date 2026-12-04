/* The colour engine behind brand colours: from ONE picked hex, every token a
   tone needs, for the light theme and the dark theme separately.

   It works in OKLCH (perceptual lightness, chroma, hue), keeps the picked hue,
   and moves only lightness (and chroma, when the gamut forces it) — so a brand
   colour stays recognisably itself while the kit's readability rules hold:

   - `-text`   ≥ 4.5:1 on every surface it sits on (surface, page, bands, its own -subtle);
   - solid     ≥ 4.5:1 with its `-fg`, which is white or the kit's near-black ink, chosen
               automatically (light prefers white and darkens a little to earn it; dark
               lifts the tone toward the light and puts ink on it, like the stylesheet);
   - `-subtle` a quiet tint of the same hue that keeps `-text` readable on it;
   - the focus ring comes from the accent, and stays ≥ 3:1 on the surface.

   Zero dependencies. The maths is Björn Ottosson's OKLab. */

export type ToneName = "accent" | "info" | "success" | "warning" | "danger";
/** The page background, one per theme: every neutral (cards, bands, borders, muted text) follows it. */
export type SurfaceKey = "bgLight" | "bgDark";
/** Anything the appearance settings can colour. */
export type ColorKey = ToneName | SurfaceKey;
/** Brand colours as hex ("#2f5e69"): the five tones and the two backgrounds. One left out keeps the stylesheet's own. */
export type ToneColors = Partial<Record<ColorKey, string>>;
export type ToneMode = "light" | "dark";

export const TONE_NAMES: readonly ToneName[] = ["accent", "info", "success", "warning", "danger"];
export const SURFACE_KEYS: readonly SurfaceKey[] = ["bgLight", "bgDark"];
/** The stylesheet's own page backgrounds. */
export const SURFACE_DEFAULTS: Readonly<Record<SurfaceKey, string>> = { bgLight: "#f5f0e8", bgDark: "#0a1a1e" };

/** The stylesheet's own solid tones (light theme), for showing "the default". */
export const TONE_DEFAULTS: Readonly<Record<ToneName, string>> = {
  accent: "#2f5e69",
  info: "#3e5f87",
  success: "#3c7150",
  warning: "#966418",
  danger: "#a2442f",
};

/** What text must read on, per theme. The first is the main surface (cards), used for the ring. */
export type ToneSurfaces = Record<ToneMode, string[]>;
export const TONE_SURFACES: ToneSurfaces = {
  light: ["#ffffff", "#f5f0e8", "#faf7f2", "#fbf8f3"],          // surface, page, surface-2, paper
  dark: ["#12292f", "#0a1a1e", "#0f2328", "#163038", "#1a353c"], // surface, page, surface-2, overlay, surface-3
};
/** The near-black ink set on a light fill, per theme (the stylesheet's own). */
const INK: Record<ToneMode, string> = { light: "#10191b", dark: "#0a1a1e" };
const WHITE = "#ffffff";

export type ToneScale = {
  /** The fill: buttons, solid badges, progress. */
  solid: string;
  /** The fill under the pointer. */
  hover: string;
  /** Text and icons on the fill — white or ink, ≥ 4.5:1. */
  fg: string;
  /** The tone as text on the surface — ≥ 4.5:1. */
  text: string;
  /** A quiet opaque tint: soft badges, selected rows, alerts. */
  subtle: string;
  /** A tinted edge. */
  border: string;
  /** The focus outline (used for the accent). */
  ring: string;
  /** The soft glow around a focused field (used for the accent). */
  ringSoft: string;
};

/* ── Colour maths ─────────────────────────────────────────────────────────── */

type Rgb = [number, number, number];
type Lch = { L: number; C: number; h: number };

/** "#abc", "abc", "#aabbcc" or "aabbcc" → "#aabbcc"; anything else → null. */
export function normalizeHex(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(v)) return `#${v[0]}${v[0]}${v[1]}${v[1]}${v[2]}${v[2]}`;
  if (/^[0-9a-f]{6}$/.test(v)) return `#${v}`;
  return null;
}

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const toHex = (rgb: Rgb) => "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const delin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklch(rgb: Rgb): Lch {
  const [r, g, b] = rgb.map(lin) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  return { L, C, h: C < 1e-4 ? 0 : (Math.atan2(B, A) * 180) / Math.PI };
}

function oklchToRgbRaw(L: number, C: number, h: number): Rgb {
  const A = C * Math.cos((h * Math.PI) / 180), B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    delin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    delin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    delin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}
const inGamut = (rgb: Rgb) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** OKLCH → hex, keeping L and h and giving up only as much chroma as sRGB needs. */
function lchHex(L: number, C: number, h: number): string {
  L = Math.min(1, Math.max(0, L));
  let rgb = oklchToRgbRaw(L, C, h);
  if (!inGamut(rgb)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToRgbRaw(L, mid, h))) lo = mid; else hi = mid;
    }
    rgb = oklchToRgbRaw(L, lo, h);
  }
  return toHex(rgb);
}

/** WCAG relative luminance of a hex colour. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(normalizeHex(hex) ?? "#000000").map(lin) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two hex colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const minContrast = (hex: string, against: string[]) => Math.min(...against.map((b) => contrastRatio(hex, b)));

/* Lightness searches. `ok` must hold at one end of the range; contrast is
   (near-)monotone in L, so a bisection finds the edge, then a short walk
   past it settles any rounding wobble from the gamut mapping. */
const AIM = 4.6;     // search target: a hair above AA so rounding never lands below
const AA = 4.5;
function highestL(lo: number, hi: number, ok: (L: number) => boolean) {
  if (ok(hi)) return hi;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return lo;
}
function lowestL(lo: number, hi: number, ok: (L: number) => boolean) {
  if (ok(lo)) return lo;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
  return hi;
}

/* ── The scale ────────────────────────────────────────────────────────────── */

/**
 * Every token one tone needs in one theme, from one picked colour.
 * Returns null when `hex` is not a colour.
 */
export function toneScale(hex: string, mode: ToneMode, surfaces: Partial<ToneSurfaces> = {}): ToneScale | null {
  const picked = normalizeHex(hex);
  if (!picked) return null;
  const grounds = surfaces[mode] ?? TONE_SURFACES[mode];
  const ink = INK[mode];
  const { L: L0, C, h } = rgbToOklch(toRgb(picked));
  const at = (L: number, c = C) => lchHex(L, c, h);

  // The fill and the text on it.
  let L: number, fg: string;
  if (mode === "light") {
    L = Math.min(L0, 0.9);                       // a near-white fill would vanish on paper
    const passW = (l: number) => contrastRatio(at(l), WHITE) >= AIM;
    if (contrastRatio(at(L), WHITE) >= AA) fg = WHITE;
    else {
      const Lw = highestL(0, L, passW);
      if (L - Lw <= 0.1) { L = Lw; fg = WHITE; } // a little darker earns white text
      else {                                      // a light colour (yellow, lime): ink on it
        fg = ink;
        if (contrastRatio(at(L), ink) < AA) L = lowestL(L, 1, (l) => contrastRatio(at(l), ink) >= AIM);
      }
    }
  } else {
    L = Math.min(0.86, Math.max(0.62, L0));       // dark surfaces: lift, never a dim fill
    fg = ink;
    if (contrastRatio(at(L), ink) < AA) L = lowestL(L, 1, (l) => contrastRatio(at(l), ink) >= AIM);
  }
  let solid = L === L0 ? picked : at(L);
  for (let i = 0; i < 40 && contrastRatio(solid, fg) < AA; i++) { L += fg === WHITE ? -0.005 : 0.005; solid = at(L); }

  // Hover: a step further from the fg when the light theme allows, lighter in the dark.
  const darker = at(L - 0.05), lighter = at(L + 0.05);
  const hover = mode === "light" && contrastRatio(darker, fg) >= AA ? darker : contrastRatio(lighter, fg) >= AA ? lighter : solid;

  // The quiet tint, then the text that must read on it and on every surface.
  const subtle = mode === "light" ? at(0.94, Math.min(C * 0.3, 0.028)) : at(0.32, Math.min(C * 0.5, 0.05));
  const against = [...grounds, subtle];
  const tC = mode === "light" ? C : Math.min(C, 0.12);   // dark text: calmer, so it never glares
  const readable = (l: number) => minContrast(at(l, tC), against) >= AIM;
  let tL = mode === "light" ? highestL(0, Math.min(L0, 0.55), readable) : lowestL(Math.min(0.95, Math.max(L0, 0.8)), 1, readable);
  let text = at(tL, tC);
  for (let i = 0; i < 60 && minContrast(text, against) < AA; i++) { tL += mode === "light" ? -0.005 : 0.005; text = at(tL, tC); }

  const border = mode === "light" ? at(0.8, Math.min(C * 0.45, 0.06)) : at(0.45, Math.min(C * 0.6, 0.07));
  const ring = mode === "light" && contrastRatio(solid, grounds[0] ?? WHITE) >= 3 ? solid : text;
  const [r, g, b] = toRgb(ring).map((c) => Math.round(c * 255));
  const ringSoft = `rgb(${r} ${g} ${b} / ${mode === "light" ? 0.22 : 0.28})`;

  return { solid, hover, fg, text, subtle, border, ring, ringSoft };
}

/** The CSS custom properties one tone sets in one theme. */
export function toneVars(tone: ToneName, hex: string, mode: ToneMode, surfaces?: Partial<ToneSurfaces>): Record<string, string> {
  const s = toneScale(hex, mode, surfaces);
  if (!s) return {};
  if (tone === "accent") {
    return {
      "--tx-accent": s.solid, "--tx-accent-hover": s.hover, "--tx-accent-fg": s.fg, "--tx-accent-text": s.text,
      "--tx-accent-subtle": s.subtle, "--tx-accent-border": s.border, "--tx-ring": s.ring, "--tx-ring-soft": s.ringSoft,
    };
  }
  return { [`--tx-${tone}`]: s.solid, [`--tx-${tone}-fg`]: s.fg, [`--tx-${tone}-text`]: s.text, [`--tx-${tone}-subtle`]: s.subtle };
}

/** Only the tones that are real colours, normalised. Safe on anything read from storage. */
export function cleanToneColors(value: unknown): ToneColors {
  const out: ToneColors = {};
  if (!value || typeof value !== "object") return out;
  for (const t of [...TONE_NAMES, ...SURFACE_KEYS]) {
    const hex = normalizeHex((value as Record<string, unknown>)[t] as string);
    if (hex) out[t] = hex;
  }
  return out;
}

/* ── Surfaces: the neutral set, from one page background ──────────────────── */

const FG: Record<ToneMode, string> = { light: "#10191b", dark: "#eef5f4" };
/** Every neutral token one theme needs, from its page background. The background keeps its hue;
 *  its lightness is held in a band where body text stays ≥ 7:1 and hints ≥ 4.5:1 on every surface. */
export function surfaceVars(hex: string, mode: ToneMode): { vars: Record<string, string>; grounds: string[] } | null {
  const picked = normalizeHex(hex);
  if (!picked) return null;
  const { L: L0, C: C0, h } = rgbToOklch(toRgb(picked));
  const C = Math.min(C0, mode === "light" ? 0.05 : 0.06);       // a background stays calm
  const at = (L: number, c = C) => lchHex(L, c, h);
  const light = mode === "light";
  const L = light ? Math.min(0.99, Math.max(0.9, L0)) : Math.min(0.3, Math.max(0.12, L0));
  const step = (d: number, c = C) => at(light ? L + d : L + d, c);
  const bg = L === L0 && C === C0 ? picked : at(L);
  const surface = light ? step(0.035, C * 0.25) : step(0.05);
  const surface2 = light ? step(0.015, C * 0.6) : step(0.025);
  const surface3 = light ? step(-0.022) : step(0.08);
  const overlay = light ? surface : step(0.07);
  const control = light ? surface : step(0.02);
  const controlHover = light ? step(0.025, C * 0.4) : surface;
  const hairline = light ? step(-0.045, C * 1.1) : step(0.06);
  const border = light ? step(-0.09, C * 1.2) : step(0.11);
  const borderStrong = light ? step(-0.16, C * 1.2) : step(0.17);
  const grounds = [surface, bg, surface2, overlay, surface3];
  // Muted greys carry the background's hue, dark enough (or light enough) to read on every ground.
  const greyC = Math.min(C * 0.8, 0.03);
  const grey = (target: number, start: number) => {
    const ok = (l: number) => minContrast(at(l, greyC), grounds) >= target;
    const l = light ? highestL(0, start, ok) : lowestL(start, 1, ok);
    return at(l, greyC);
  };
  const muted = grey(7, light ? 0.45 : 0.82);
  const subtle = grey(4.6, light ? 0.58 : 0.7);
  const disabled = at(light ? Math.max(0.68, L - 0.24) : Math.min(0.5, L + 0.25), greyC);
  return {
    grounds,
    vars: {
      "--tx-bg": bg, "--tx-surface": surface, "--tx-surface-2": surface2, "--tx-surface-3": surface3,
      "--tx-overlay": overlay, "--tx-control": control, "--tx-control-hover": controlHover,
      "--tx-fg": FG[mode], "--tx-fg-muted": muted, "--tx-fg-subtle": subtle, "--tx-fg-disabled": disabled,
      "--tx-border": border, "--tx-border-strong": borderStrong, "--tx-hairline": hairline, "--tx-chart-grid": hairline,
    },
  };
}

const block = (selector: string, vars: Record<string, string>) =>
  `${selector} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;

/**
 * The stylesheet for a set of brand colours: light values on `:root` and on any
 * `[data-theme="light"]`, dark values on `[data-theme="dark"]` — the same
 * selectors as the kit's tokens, so theme switching and nested themes keep
 * working. Pass `scope` (an attribute value) to limit it to the element
 * carrying `data-tx-colors="<scope>"`. Empty string when there is nothing to set.
 * Server-render it into a <style> tag to paint the brand before scripts load.
 */
export function brandColorCss(colors: ToneColors, options: { scope?: string; surfaces?: Partial<ToneSurfaces> } = {}): string {
  const clean = cleanToneColors(colors);
  const tones = TONE_NAMES.filter((t) => clean[t]);
  if (!tones.length && !clean.bgLight && !clean.bgDark) return "";
  const vars = (mode: ToneMode) => {
    // A new background brings its own surfaces, and every tone is re-read against them so its text stays readable.
    const bg = clean[mode === "light" ? "bgLight" : "bgDark"];
    const surf = bg ? surfaceVars(bg, mode) : null;
    const grounds = surf ? { ...options.surfaces, [mode]: surf.grounds } : options.surfaces;
    const pickedTones = surf ? TONE_NAMES : tones;
    return Object.assign({}, surf?.vars ?? {}, ...pickedTones.map((t) => toneVars(t, clean[t] ?? TONE_DEFAULTS[t], mode, grounds))) as Record<string, string>;
  };
  if (options.scope) {
    const s = `[data-tx-colors="${options.scope.replace(/["\\]/g, "")}"]`;
    return block(`${s}, ${s} [data-theme="light"]`, vars("light")) + "\n" +
      block(`[data-theme="dark"] ${s}, ${s}[data-theme="dark"], ${s} [data-theme="dark"]`, vars("dark"));
  }
  return block(`:root, [data-theme="light"]`, vars("light")) + "\n" + block(`[data-theme="dark"]`, vars("dark"));
}
