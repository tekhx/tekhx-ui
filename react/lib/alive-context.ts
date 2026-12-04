"use client";

import { createContext, useContext } from "react";
import type { SoundName } from "./sound";
import type { ColorKey, ToneColors } from "./tone-scale";

/* The alive settings, shared by every component that reads them (Icon reads
   `icons`, Reveal and CountUp read the motion). The provider that sets them is
   AliveProvider; without it the kit is flat, still-ish and silent. */

export type Look = "3d" | "flat";
export type MotionLevel = "alive" | "subtle" | "off";
export type IconStyle = "outline" | "duotone" | "solid";
/** Groups of sounds that can be silenced on their own. */
export type SoundCategory = "hover" | "press" | "choice" | "surface" | "notify" | "icon";
/** Motion effects that can be switched off on their own. */
export type MotionEffect = "lean" | "glint" | "entrance" | "count";
/** Every effect `effectsOff` can name: the motion effects, and "transparency" — the frosted
 *  chrome (sidebar, top bar, menus, popovers, tooltips, dialogs), opaque when it is off. */
export type AliveEffect = MotionEffect | "transparency";

export type AliveSettings = {
  /** "3d": raised keys, lit cards, wells for fields. "flat": the plain look. Default "3d". */
  look: Look;
  /** "alive": springs, cards that lean to the pointer, 3D entrances. "subtle": quiet fades. "off": nothing moves. Default "alive". */
  motion: MotionLevel;
  /** Sound effects on or off. Default true. */
  sound: boolean;
  /** The sound pack: "soft", "glass", "mech", "arcade", or the name of your own. */
  pack: string;
  /** Master volume, 0–1. Default 0.85. */
  volume: number;
  /** How icons are drawn. Default "duotone" (owner, 2026-12-03): the body softly tinted. */
  icons: IconStyle;
  /** Icons play their motion (and sound) when their button or link is hovered. Default true. */
  iconMotion: boolean;
  /** Sound groups that stay silent while sound is on: "hover", "press", "choice" (switches, checks,
   *  tabs, options), "surface" (dialogs, drawers, menus), "notify" (toasts), "icon" (icon voices). Default none. */
  soundOff: SoundCategory[];
  /** Effects switched off: the motion effects "lean" (cards lean and catch the light), "glint"
   *  (light across solid buttons), "entrance" (menus and dialogs spring open), "count" (numbers count
   *  up) — these apply while motion is on — and "transparency" (frosted chrome becomes opaque;
   *  also automatic when the viewer's system asks for reduced transparency). Default none. */
  effectsOff: AliveEffect[];
  /** Brand colours: one hex per tone ("accent" is the primary; "info", "success", "warning", "danger").
   *  Every token of that tone is derived from it for light and dark, readable by construction.
   *  A tone left out keeps the stylesheet's own. Default none. */
  colors: ToneColors;
  /** Show vertical scrollbars. Off by default: pages and panels still scroll (wheel, touch, keys)
   *  but without the bar. Horizontal bars always show — sideways scrolling is hard without them. */
  showScrollbars: boolean;
};

export const ALIVE_DEFAULTS: AliveSettings = { look: "3d", motion: "alive", sound: true, pack: "soft", volume: 0.85, icons: "duotone", iconMotion: true, soundOff: [], effectsOff: [], colors: {}, showScrollbars: false };

export type AliveValue = AliveSettings & {
  /** What actually runs: "off" when the system asks for reduced motion. */
  effectiveMotion: MotionLevel;
  /** Change one or more settings; remembered under `storageKey`. */
  set: (patch: Partial<AliveSettings>) => void;
  /** Set one brand colour (hex), or `null` to give that tone back to the provider's / stylesheet's own. */
  setColor: (key: ColorKey, hex: string | null) => void;
  /** Play a sound from the current pack (nothing when sound is off). */
  play: (name: SoundName) => void;
  /** Back to the provider's defaults, forgetting the viewer's choices (colours included). */
  reset: () => void;
  /** The provider's own settings, before the viewer's choices — what "reset" returns to. */
  defaults: AliveSettings;
};


export const AliveContext = createContext<AliveValue | null>(null);

/* Without a provider: the kit is flat-safe and silent, icons outline. */
const STILL_SETTINGS: AliveSettings = { look: "flat", motion: "subtle", sound: false, pack: "soft", volume: 0.85, icons: "duotone", iconMotion: true, soundOff: [], effectsOff: [], colors: {}, showScrollbars: true };
const STILL: AliveValue = { ...STILL_SETTINGS, effectiveMotion: "subtle", set: () => {}, setColor: () => {}, play: () => {}, reset: () => {}, defaults: STILL_SETTINGS };

/** The look, motion, sound and icon settings, and a way to change them. Works without a provider (flat, silent). */
export function useAlive(): AliveValue {
  return useContext(AliveContext) ?? STILL;
}

