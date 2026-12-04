"use client";

import { useId, type CSSProperties, type Ref, type SVGProps } from "react";
import { cn } from "../../lib/cn";
import { useAlive, type IconStyle } from "../../lib/alive-context";
import { GLYPHS, type IconName } from "./glyphs";

export type { IconName };

/** Every glyph name in the set, sorted. */
export const ICON_NAMES = Object.keys(GLYPHS).sort() as IconName[];

export const isIconName = (name: string): name is IconName => Object.hasOwn(GLYPHS, name);

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children" | "dangerouslySetInnerHTML" | "ref" | "name"> & {
  ref?: Ref<SVGSVGElement>;
  /** Pixels or any CSS length. Default 16. The glyph is 1em square, so it also follows `font-size`. */
  size?: number | string;
  /** Stroke weight. Default 1.75, or 2 at 16px and below where 1.75 looks grey. */
  strokeWidth?: number;
  /** "outline", "duotone" (the body tinted) or "solid" (the body filled, details cut out). Default: the AliveProvider's `icons` setting, else duotone. */
  variant?: IconStyle;
  /** Same as `variant="duotone"`. */
  duotone?: boolean;
  /** Never play the hover motion. */
  still?: boolean;
  /** Play the glyph's motion on a loop instead of once on hover. */
  loop?: boolean;
  /** An accessible name. Without one the icon is decorative and hidden from screen readers. */
  title?: string;
};

type GlyphProps = IconProps & { name: IconName };

/* Solid, from the same glyph: the body shapes (`tx-icon-tone`) are painted red,
   every detail green and screened on top; the filter keeps red XOR green and
   fills it with the icon's colour — so a detail over the body is cut out of it,
   and a detail outside the body stays a line. Animations keep working. */
const solidFilter = (id: string) =>
  `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36" color-interpolation-filters="sRGB">` +
  `<feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 1 -1" result="a"/>` +
  `<feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 1 -1" result="b"/>` +
  `<feComposite in="a" in2="b" operator="xor" result="x"/><feFlood flood-color="currentColor"/><feComposite in2="x" operator="in"/></filter></defs>`;

function Glyph({ name, size = 16, strokeWidth, variant, duotone, still, loop, title, className, style, ref, ...rest }: GlyphProps) {
  const alive = useAlive();
  const look: IconStyle = variant ?? (duotone ? "duotone" : alive.icons);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const markup = look === "solid" ? `${solidFilter(`txs${uid}`)}<g class="tx-icon-solid" filter="url(#txs${uid})">${GLYPHS[name]}</g>` : GLYPHS[name];
  const px = typeof size === "number" ? size : undefined;
  const stroke = strokeWidth ?? (px !== undefined && px <= 16 ? 2 : undefined);
  return (
    <svg
      ref={ref}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      data-icon={name}
      data-variant={look}
      {...rest}
      className={cn("tx-icon", look === "duotone" && "tx-icon-duo", loop && "tx-icon-loop", still && "tx-icon-still", className)}
      style={{ fontSize: size, ...(stroke !== undefined ? ({ "--tx-icon-stroke": stroke } as CSSProperties) : null), ...style }}
      /* The glyph table is static markup compiled into the bundle; nothing user-supplied reaches it. */
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

/**
 * A glyph by name — for names that arrive as data (a menu config, a status row).
 * In code, prefer the named components: `<CheckIcon />`.
 */
export function Icon({ name, ...props }: IconProps & { name: IconName }) {
  return <Glyph name={name} {...props} />;
}

/** Make a named component for one glyph. */
export function createIcon(name: IconName) {
  const Named = (props: IconProps) => <Glyph name={name} {...props} />;
  Named.displayName = `${name.replace(/(^|-)(\w)/g, (_m: string, _d: string, c: string) => c.toUpperCase())}Icon`;
  return Named;
}
