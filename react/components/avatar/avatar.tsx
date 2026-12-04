"use client";

import { createContext, isValidElement, useContext, useState, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { childArray } from "../../lib/slot";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
export type AvatarTone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";

const GROUP_TONES: AvatarTone[] = ["accent", "info", "success", "warning", "danger", "neutral"];

/** "Northwind Supply Co." → "NS", "maria" → "M". Letters and digits only. */
export function initials(name: string | undefined | null): string {
  if (!name) return "";
  const words = name.trim().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  return words.slice(0, 2).map((w) => [...w][0]!.toUpperCase()).join("");
}

/** The same name always gets the same tone. */
export function avatarTone(name: string | undefined | null): AvatarTone {
  let h = 0;
  for (const ch of name ?? "") h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return GROUP_TONES[h % GROUP_TONES.length]!;
}

type GroupCtx = { size?: AvatarSize; shape?: "circle" | "square" };
const AvatarGroupContext = createContext<GroupCtx | null>(null);

export type AvatarProps = HTMLAttributes<HTMLSpanElement> & {
  ref?: Ref<HTMLSpanElement>;
  /** Image URL. If it is missing or fails to load, the initials show. */
  src?: string;
  /** Who or what this is. Gives the initials, the tone and the accessible name. */
  name?: string;
  /** Accessible name when it should differ from `name`. */
  alt?: string;
  /** xs 24, sm 32, md 40 (default), lg 48, xl 64. */
  size?: AvatarSize;
  /** "circle" (default) for people, "square" for companies and products. */
  shape?: "circle" | "square";
  /** Force the initials' tone. Default: picked from the name. */
  tone?: AvatarTone;
  /** Shown instead of initials when there is no name (an icon, say). */
  fallback?: ReactNode;
};

/** A person or company picture, falling back to initials on a tone picked from the name. */
export function Avatar({ src, name, alt, size, shape, tone, fallback, className, ref, ...rest }: AvatarProps) {
  const group = useContext(AvatarGroupContext);
  const [failed, setFailed] = useState<string | null>(null);
  const showImg = !!src && failed !== src;
  const label = alt ?? name;
  return (
    <span
      ref={ref}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={rest.title ?? name}
      className={cn("tx-avatar", className)}
      data-size={size ?? group?.size ?? "md"}
      data-shape={shape ?? group?.shape ?? "circle"}
      data-tone={tone ?? avatarTone(name)}
      data-state={showImg ? "image" : "fallback"}
      {...rest}
    >
      <span className="tx-avatar-fallback" aria-hidden="true">{initials(name) || fallback}</span>
      {showImg ? <img className="tx-avatar-img" src={src} alt="" onError={() => setFailed(src)} /> : null}
    </span>
  );
}

export type AvatarGroupProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** Show at most this many; the rest become a "+N" chip. */
  max?: number;
  /** Size for every avatar in the group. */
  size?: AvatarSize;
  shape?: "circle" | "square";
  /** Label of the "+N" chip for screen readers. Default "N more". */
  moreLabel?: (count: number) => string;
};

/** A row of overlapping avatars — a team, the approvers of a document. */
export function AvatarGroup({ max, size = "md", shape = "circle", moreLabel = (n) => `${n} more`, className, children, ref, ...rest }: AvatarGroupProps) {
  const items = childArray(children).filter(isValidElement);
  const shown = max != null && items.length > max ? items.slice(0, Math.max(0, max)) : items;
  const extra = items.length - shown.length;
  return (
    <AvatarGroupContext.Provider value={{ size, shape }}>
      <div ref={ref} role="group" className={cn("tx-avatar-group", className)} data-size={size} {...rest}>
        {shown}
        {extra > 0 ? (
          <span className="tx-avatar tx-avatar-more" role="img" aria-label={moreLabel(extra)} title={moreLabel(extra)} data-size={size} data-shape={shape} data-tone="neutral" data-state="fallback">
            <span className="tx-avatar-fallback" aria-hidden="true">+{extra}</span>
          </span>
        ) : null}
      </div>
    </AvatarGroupContext.Provider>
  );
}
