"use client";

import { Fragment, type HTMLAttributes, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useHydrated } from "../../lib/hydration";

const ALIASES: Record<string, { text: string; name?: string }> = {
  cmd: { text: "⌘", name: "Command" }, command: { text: "⌘", name: "Command" }, meta: { text: "⌘", name: "Command" },
  option: { text: "⌥", name: "Option" }, opt: { text: "⌥", name: "Option" },
  ctrl: { text: "Ctrl" }, control: { text: "Ctrl" }, alt: { text: "Alt" }, shift: { text: "Shift" },
  enter: { text: "Enter" }, return: { text: "Enter" }, esc: { text: "Esc" }, escape: { text: "Esc" },
  tab: { text: "Tab" }, space: { text: "Space" }, backspace: { text: "Backspace" }, delete: { text: "Delete" }, del: { text: "Delete" },
  up: { text: "↑", name: "Up arrow" }, down: { text: "↓", name: "Down arrow" }, left: { text: "←", name: "Left arrow" }, right: { text: "→", name: "Right arrow" },
};

const isApple = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);

/** "ctrl" → "Ctrl", "cmd" → "⌘", "mod" → ⌘ on Apple devices and Ctrl elsewhere, "k" → "K"; anything else is shown as written. */
function keyCap(key: string, apple: boolean): { text: string; name?: string } {
  const k = key.trim();
  if (k.toLowerCase() === "mod") return apple ? { text: "⌘", name: "Command" } : { text: "Ctrl" };
  const alias = ALIASES[k.toLowerCase()];
  if (alias) return alias;
  return { text: k.length === 1 ? k.toUpperCase() : k };
}

export type KbdProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
  /** A shortcut to spell out: `"ctrl+k"` or `["Ctrl", "Shift", "P"]`. `"mod"` shows ⌘ on a Mac and Ctrl elsewhere. Renders one cap per key. Without it, the children are one cap. */
  keys?: string | string[];
  /** Shown between caps when `keys` is given. Default "+". */
  separator?: string;
  /** "sm" 20px, "md" 24px (default). */
  size?: "sm" | "md";
};

/**
 * A key cap: `<Kbd>Esc</Kbd>`, or a whole shortcut with `keys`: `<Kbd keys="ctrl+k" />` → Ctrl + K.
 */
export function Kbd({ keys, separator = "+", size = "md", className, children, ref, ...rest }: KbdProps) {
  // The server can't see the platform: "mod" reads Ctrl there and while hydrating, then ⌘ on Apple devices.
  const apple = useHydrated() && isApple();
  if (keys == null) {
    return <kbd ref={ref} className={cn("tx-kbd", className)} data-size={size} {...rest}>{children}</kbd>;
  }
  const list = (Array.isArray(keys) ? keys : keys.split(/\s*\+\s*(?=.)/)).filter((k) => k.trim() !== "");
  return (
    <kbd ref={ref} className={cn("tx-kbd-combo", className)} data-size={size} {...rest}>
      {list.map((k, i) => {
        const cap = keyCap(k, apple);
        return (
          <Fragment key={i}>
            {i > 0 ? <span className="tx-kbd-sep" aria-hidden="true">{separator}</span> : null}
            <kbd className="tx-kbd" data-size={size} title={cap.name} aria-label={cap.name}>{cap.text}</kbd>
          </Fragment>
        );
      })}
    </kbd>
  );
}
