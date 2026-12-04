"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode, type Ref, type HTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { useBrowserState, useHydrated, useMediaQuery } from "../../lib/hydration";

export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export type ThemeContextValue = {
  /** What was chosen: "light", "dark" or "system". */
  theme: Theme;
  /** What is showing: "light" or "dark". */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const DARK_QUERY = "(prefers-color-scheme: dark)";
const isTheme = (v: unknown): v is Theme => v === "light" || v === "dark" || v === "system";
const hasDom = () => typeof window !== "undefined" && typeof document !== "undefined";

function systemTheme(): ResolvedTheme {
  if (!hasDom() || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/** Follow the operating system's light/dark setting ("light" while server rendering and hydrating). */
function useSystemTheme(): ResolvedTheme {
  return useMediaQuery(DARK_QUERY) ? "dark" : "light";
}

function readStorage(key: string | undefined): Theme | null {
  if (!key || !hasDom()) return null;
  try {
    const v = window.localStorage.getItem(key);
    return isTheme(v) ? v : null;
  } catch {
    return null; // storage blocked (private mode, sandboxed frame)
  }
}

function writeStorage(key: string | undefined, theme: Theme) {
  if (!key || !hasDom()) return;
  try { window.localStorage.setItem(key, theme); } catch { /* storage blocked: the choice lasts this visit */ }
}

export type ThemeProviderProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  ref?: Ref<HTMLDivElement>;
  /** The theme, controlled. */
  theme?: Theme;
  /** The theme when uncontrolled and nothing is stored. Default "system". */
  defaultTheme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  /** Remember the choice in localStorage under this key. Off when not given. */
  storageKey?: string;
  /** "global" (default) sets `data-theme` on `<html>`; "local" renders a `<div data-theme>` around the children. */
  scope?: "global" | "local";
  children?: ReactNode;
};

/**
 * Optional. Holds the light / dark / system choice, remembers it, follows the OS when
 * "system", and puts `data-theme` on `<html>` (or on its own wrapper with `scope="local"`).
 * Read and change it anywhere below with `useTheme()`.
 */
export function ThemeProvider({ theme, defaultTheme = "system", onThemeChange, storageKey, scope = "global", className, children, ref, ...rest }: ThemeProviderProps) {
  /* The server sees neither storage nor the OS setting: it renders `defaultTheme` (and "light" for
     "system"); right after hydration the real choice takes over. The page itself never flashes when
     the inline <head> script (see the docs: Installation › Next.js) has already set data-theme. */
  const [own, setOwn] = useBrowserState<Theme>(() => readStorage(storageKey) ?? defaultTheme, defaultTheme);
  const hydrated = useHydrated();
  const current = theme ?? own;
  const sys = useSystemTheme();
  const resolvedTheme: ResolvedTheme = current === "system" ? sys : current;

  const setTheme = useCallback((next: Theme) => {
    if (theme === undefined) setOwn(next);
    writeStorage(storageKey, next);
    onThemeChange?.(next);
  }, [theme, storageKey, onThemeChange]);

  // Another tab changed the stored choice.
  useEffect(() => {
    if (!storageKey || !hasDom() || theme !== undefined) return;
    const on = (e: StorageEvent) => { if (e.key === storageKey && isTheme(e.newValue)) setOwn(e.newValue); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [storageKey, theme]);

  // Not while hydrating: the server's guess would overwrite what the <head> script set.
  useEffect(() => {
    if (scope !== "global" || !hasDom() || !hydrated) return;
    document.documentElement.dataset.theme = resolvedTheme;
    docStore.sync(current);
  }, [scope, resolvedTheme, current, hydrated]);

  /* The page has one theme: when another global provider or a provider-less
     useTheme() changes it, an uncontrolled global provider follows. */
  useEffect(() => {
    if (scope !== "global" || theme !== undefined || !hasDom()) return;
    return docStore.subscribe(() => {
      const next = docStore.get();
      setOwn((prev) => (prev === next || (next === "system" && prev === "system") ? prev : next));
    });
  }, [scope, theme]);

  const value = useMemo(() => ({ theme: current, resolvedTheme, setTheme }), [current, resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={value}>
      {scope === "local" ? (
        <div ref={ref} data-theme={resolvedTheme} className={cn("tx-theme-scope", className)} {...rest}>{children}</div>
      ) : children}
    </ThemeContext.Provider>
  );
}

/* Without a provider, useTheme works straight on <html data-theme>. The choice
   ("system" included) lives here so every hook sees the same one. */
const docStore = (() => {
  let choice: Theme | null = null;
  const listeners = new Set<() => void>();
  let mq: MediaQueryList | null = null;
  const onSystem = () => { if (choice === "system") apply(); };

  const fromDom = (): Theme => {
    const t = hasDom() ? document.documentElement.dataset.theme : undefined;
    return t === "light" || t === "dark" ? t : "system";
  };
  const apply = () => {
    if (!hasDom() || !choice) return;
    document.documentElement.dataset.theme = choice === "system" ? systemTheme() : choice;
    listeners.forEach((l) => l());
  };
  return {
    /** The attribute wins over a remembered choice: someone else may have set it since. */
    get(): Theme {
      const dom = fromDom();
      if (dom === "system") return choice ?? "system";
      if (choice === "system" && dom === systemTheme()) return "system";
      return dom;
    },
    set(next: Theme) {
      choice = next;
      if (hasDom() && typeof window.matchMedia === "function" && !mq) {
        mq = window.matchMedia(DARK_QUERY);
        mq.addEventListener?.("change", onSystem);
      }
      apply();
    },
    /** A provider changed the page theme: keep hooks outside it in step. */
    sync(next: Theme) { choice = next; listeners.forEach((l) => l()); },
    subscribe(l: () => void) {
      listeners.add(l);
      // Someone else (an inline script, your own code) may set data-theme directly.
      let mo: MutationObserver | null = null;
      if (hasDom() && typeof MutationObserver !== "undefined") {
        mo = new MutationObserver(l);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      }
      return () => { listeners.delete(l); mo?.disconnect(); };
    },
  };
})();

const resolvedFromDom = (): ResolvedTheme => {
  if (!hasDom()) return "light";
  const t = document.documentElement.dataset.theme;
  return t === "dark" ? "dark" : t === "light" ? "light" : systemTheme();
};

/**
 * The theme and a way to change it: `const { theme, resolvedTheme, setTheme } = useTheme()`.
 * Inside a ThemeProvider it uses the provider; without one it reads and writes
 * `data-theme` on `<html>` directly.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const theme = useSyncExternalStore(docStore.subscribe, docStore.get, () => "system" as Theme);
  const resolvedTheme = useSyncExternalStore(docStore.subscribe, resolvedFromDom, () => "light" as ResolvedTheme);
  if (ctx) return ctx;
  return { theme, resolvedTheme, setTheme: docStore.set };
}
