"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { useComposedRefs } from "../../lib/compose-refs";
import { useControllableState } from "../../lib/useControllableState";
import { Portal } from "../../lib/portal";
import { useDismiss } from "../../lib/dismiss";
import { usePresence } from "../../lib/presence";
import { usePosition } from "../../lib/position";
import { useField, useFieldControl } from "../field/field";

export type SelectOption = {
  value: string;
  label: string;
  /** A second, smaller line under the label. Searched too. */
  description?: string;
  disabled?: boolean;
  /** Options with the same `group` are listed together under that heading. */
  group?: string;
};

export type SelectProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "defaultValue" | "onChange" | "children" | "type"> & {
  /** Goes to the trigger button — what react-hook-form's `Controller` passes as `field.ref`. */
  ref?: Ref<HTMLButtonElement>;
  options: SelectOption[];
  /** The selected value (controlled). `null` selects nothing. */
  value?: string | null;
  /** The value selected at first (uncontrolled). */
  defaultValue?: string | null;
  /** Called with the new value, or `null` when cleared. */
  onValueChange?: (value: string | null) => void;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Open the list as soon as it mounts, with focus on the trigger — for an editor that appears on demand. */
  defaultOpen?: boolean;
  /** Shown while nothing is selected. Default "Select…". */
  placeholder?: string;
  /** A search box at the top of the list. Default: on when there are more than 7 options. */
  searchable?: boolean;
  /** Placeholder of the search box. Default "Search…". */
  searchPlaceholder?: string;
  /** Show a × that clears the value (Delete or Backspace on the trigger does the same). */
  clearable?: boolean;
  /** Red border and `aria-invalid`. Set automatically inside a Field with an error. */
  invalid?: boolean;
  /** Default "md" (36px) — the same face as Input. */
  size?: "sm" | "md" | "lg";
  /** Sets `aria-required`. (The value is checked by your form's validation, as for any composite field.) */
  required?: boolean;
  /** Renders a hidden input with this name, so a native form submits the value. */
  name?: string;
  /** Shown when no option matches the search. Default "No matches". */
  emptyMessage?: ReactNode;
  /** Custom content for each option row in the list. The trigger still shows `label`. */
  renderOption?: (option: SelectOption, state: { selected: boolean; active: boolean }) => ReactNode;
};

type Entry = { option: SelectOption; index: number };
type Initial = { kind: "selected" } | { kind: "first" } | { kind: "last" } | { kind: "value"; value: string };

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isPrintable = (e: KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

/** Mark the first hit of every search word in `label`, ignoring case and accents. */
function highlight(label: string, words: string[]): ReactNode {
  if (!words.length) return label;
  const chars = Array.from(label);
  const map: number[] = []; // normalized position → original char index
  let norm = "";
  chars.forEach((c, i) => { const n = strip(c); norm += n; for (let k = 0; k < n.length; k++) map.push(i); });
  const hit = new Array<boolean>(chars.length).fill(false);
  for (const w of words) {
    const at = norm.indexOf(w);
    if (at < 0) continue;
    for (let k = at; k < at + w.length; k++) hit[map[k]!] = true;
  }
  const out: ReactNode[] = [];
  let run = "", inHit = hit[0] ?? false;
  const flush = () => { if (run) out.push(inHit ? <mark key={out.length} className="tx-select-match">{run}</mark> : run); run = ""; };
  chars.forEach((c, i) => { if (hit[i] !== inHit) { flush(); inHit = hit[i]!; } run += c; });
  flush();
  return out;
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
);
const Check = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const Search = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
);

/**
 * Pick one value from a list, with search. The trigger has the same face as
 * Input, so forms stay parallel. Composite: `value` + `onValueChange(value)` or
 * `defaultValue`; use react-hook-form's `Controller`. Pass `name` to submit with a
 * native form. `className` styles the visible box; `ref` and the rest go to the trigger button.
 *
 *   <Field label="Customer">
 *     <Select options={customers} value={id} onValueChange={setId} clearable />
 *   </Field>
 */
export function Select({
  options, value, defaultValue = null, onValueChange, onOpenChange, defaultOpen = false, placeholder = "Select…", searchable, searchPlaceholder = "Search…",
  clearable = false, invalid, size = "md", name, emptyMessage = "No matches", renderOption, disabled, required,
  className, style, onKeyDown, ref, ...rest
}: SelectProps) {
  const field = useFieldControl({ ...rest, disabled, required, invalid });
  const [current, setCurrent] = useControllableState<string | null>({ value, defaultValue, onChange: onValueChange });
  const [open, setOpenState] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const isSearchable = searchable ?? options.length > 7;

  const auto = useId();
  const baseId = `tx-select-${auto.replace(/:/g, "")}`;
  const listboxId = `${baseId}-list`;
  const labelId = useField()?.labelId;

  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const setTriggerRef = useComposedRefs(ref, trigger);
  const presence = usePresence(open);
  const setPanelRef = useComposedRefs(panel, presence.ref);
  const pos = usePosition(box, panel, presence.mounted, { matchWidth: true, sideOffset: 4 });

  const initial = useRef<Initial>({ kind: "selected" });
  const lastPointer = useRef<string | null>(null);
  const typed = useRef({ text: "", at: 0 });

  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const openRef = useRef(open);
  openRef.current = open;
  const setOpen = (next: boolean) => {
    if (openRef.current === next) return;
    openRef.current = next;
    setOpenState(next);
    onOpenChangeRef.current?.(next);
  };

  // What the list shows, in display order: grouped options together under their heading.
  const words = useMemo(() => strip(query).split(/\s+/).filter(Boolean), [query]);
  const sections = useMemo(() => {
    const out: Array<{ group: string | undefined; items: Entry[] }> = [];
    const byGroup = new Map<string | undefined, Entry[]>();
    options.forEach((option, index) => {
      if (words.length) {
        const hay = strip(`${option.label} ${option.description ?? ""}`);
        if (!words.every((w) => hay.includes(w))) return;
      }
      let list = byGroup.get(option.group);
      if (!list) { list = []; byGroup.set(option.group, list); out.push({ group: option.group, items: list }); }
      list.push({ option, index });
    });
    return out;
  }, [options, words]);
  const flat = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const selected = options.find((o) => o.value === current);
  const optionId = (e: Entry) => `${baseId}-o${e.index}`;
  const activeEntry = open ? flat[active] : undefined;

  const firstEnabled = (from = 0, step = 1): number => {
    for (let i = from; i >= 0 && i < flat.length; i += step) if (!flat[i]!.option.disabled) return i;
    return -1;
  };

  // Place the active option when the list opens or the search changes.
  useLayoutEffect(() => {
    if (!open) return;
    const how = initial.current;
    let i = -1;
    if (how.kind === "last") i = firstEnabled(flat.length - 1, -1);
    else if (how.kind === "selected") i = flat.findIndex((e) => e.option.value === current);
    else if (how.kind === "value") i = flat.findIndex((e) => e.option.value === how.value);
    if (i < 0) i = firstEnabled();
    setActive(i);
    initial.current = { kind: "first" };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  // Opened on mount: the trigger holds focus (a searchable list moves it to its box once placed).
  useEffect(() => { if (defaultOpen) trigger.current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the active option in sight.
  useEffect(() => {
    if (!open || !activeEntry) return;
    document.getElementById(optionId(activeEntry))?.scrollIntoView?.({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active, activeEntry]);

  // The search box takes focus once the list is placed (it is visibility:hidden, so unfocusable, until then).
  const placed = pos != null;
  useLayoutEffect(() => {
    if (open && isSearchable && placed) search.current?.focus({ preventScroll: true });
  }, [open, isSearchable, placed]);

  // Tab from the list: close and hand focus back to the trigger first, so the browser
  // moves on from where the user expects (this runs before a Dialog's focus trap).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Tab") return;
      if (panel.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
      setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useDismiss({
    enabled: open,
    inside: [box, panel],
    onDismiss: (reason) => close(reason === "escape"),
  });

  function openList(how: Initial, q = "") {
    if (field.disabled) return;
    initial.current = how;
    setQuery(q);
    setOpen(true);
  }
  function close(focusTrigger: boolean) {
    setOpen(false);
    if (focusTrigger) trigger.current?.focus({ preventScroll: true });
  }
  function choose(e: Entry | undefined) {
    if (!e || e.option.disabled) return;
    setCurrent(e.option.value);
    close(true);
  }
  function move(step: number) {
    if (!flat.length) return;
    if (active < 0) { setActive(step > 0 ? firstEnabled() : firstEnabled(flat.length - 1, -1)); return; }
    let i = active, last = active;
    for (let n = Math.abs(step); n > 0; n--) {
      const next = firstEnabled(i + Math.sign(step), Math.sign(step));
      if (next < 0) break;
      i = last = next;
    }
    setActive(last);
  }
  /** Type-to-find: the next option starting with what was typed in the last half second. */
  function typeahead(char: string, from: Entry[], start: number): Entry | undefined {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < 500 ? t.text + char.toLowerCase() : char.toLowerCase();
    t.at = now;
    const same = t.text.split("").every((c) => c === t.text[0]);
    const needle = same ? t.text[0]! : t.text;
    const begin = same || t.text.length === 1 ? start + 1 : start;
    for (let k = 0; k < from.length; k++) {
      const e = from[(begin + k + from.length) % from.length]!;
      if (!e.option.disabled && strip(e.option.label).startsWith(needle)) return e;
    }
    return undefined;
  }

  function onNavKey(e: KeyboardEvent<HTMLElement>, from: "trigger" | "search") {
    const k = e.key;
    if (!open) {
      if (from !== "trigger") return;
      if (k === "ArrowDown" || k === "Enter" || k === " ") { e.preventDefault(); openList({ kind: "selected" }); }
      else if (k === "ArrowUp") { e.preventDefault(); openList(current != null ? { kind: "selected" } : { kind: "last" }); }
      else if (k === "Home") { e.preventDefault(); openList({ kind: "first" }); }
      else if (k === "End") { e.preventDefault(); openList({ kind: "last" }); }
      else if ((k === "Delete" || k === "Backspace") && clearable && current != null) { e.preventDefault(); setCurrent(null); }
      else if (isPrintable(e) && k !== " ") {
        e.preventDefault();
        if (isSearchable) openList({ kind: "first" }, k);
        else {
          const all = options.map((option, index) => ({ option, index }));
          const hit = typeahead(k, all, options.findIndex((o) => o.value === current));
          openList(hit ? { kind: "value", value: hit.option.value } : { kind: "selected" });
        }
      }
      return;
    }
    switch (k) {
      case "ArrowDown": e.preventDefault(); if (e.altKey) return; move(1); return;
      case "ArrowUp": e.preventDefault(); if (e.altKey) { choose(activeEntry); return; } move(-1); return;
      case "PageDown": e.preventDefault(); move(10); return;
      case "PageUp": e.preventDefault(); move(-10); return;
      case "Home": e.preventDefault(); setActive(firstEnabled()); return;
      case "End": e.preventDefault(); setActive(firstEnabled(flat.length - 1, -1)); return;
      case "Enter": e.preventDefault(); choose(activeEntry); return;
    }
    if (from === "trigger") {
      if (k === " " && Date.now() - typed.current.at >= 500) { e.preventDefault(); choose(activeEntry); return; }
      if (isPrintable(e)) {
        e.preventDefault();
        const hit = typeahead(k, flat, active);
        if (hit) setActive(flat.indexOf(hit));
      }
    }
  }

  const empty = current == null || current === "";
  const showClear = clearable && !empty && !field.disabled;

  return (
    <>
    <div
      ref={box}
      className={cn("tx-input tx-select", className)}
      style={style}
      data-size={size}
      data-state={open ? "open" : "closed"}
      data-placeholder={empty ? "" : undefined}
      data-invalid={field.invalid ? "" : undefined}
      data-disabled={field.disabled ? "" : undefined}
      onPointerDown={(e) => {
        if (field.disabled || e.button !== 0 || (e.target as Element).closest(".tx-select-clear")) return;
        lastPointer.current = e.pointerType || "mouse";
        if (lastPointer.current !== "mouse") return; // touch and pen open on click, so a scroll does not open it
        e.preventDefault();
        trigger.current?.focus({ preventScroll: true });
        if (open) close(false); else openList({ kind: "selected" });
      }}
      onClick={(e) => {
        if (field.disabled || (e.target as Element).closest(".tx-select-clear")) return;
        const p = lastPointer.current;
        lastPointer.current = null;
        if (p === "mouse") return;
        trigger.current?.focus({ preventScroll: true });
        // A click forwarded from a <label> only focuses, as on a native select.
        if (p === "touch" || p === "pen") { if (open) close(false); else openList({ kind: "selected" }); }
      }}
    >
      <button
        ref={setTriggerRef}
        type="button"
        role="combobox"
        {...rest}
        id={field.id}
        disabled={field.disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && !isSearchable && activeEntry ? optionId(activeEntry) : undefined}
        aria-required={field.required || undefined}
        aria-invalid={field["aria-invalid"]}
        aria-describedby={field["aria-describedby"]}
        className="tx-select-trigger"
        onKeyDown={(e) => { onKeyDown?.(e); if (!e.defaultPrevented) onNavKey(e, "trigger"); }}
      >
        <span className="tx-select-value">{empty ? placeholder : selected ? selected.label : current}</span>
      </button>
      {showClear ? (
        <button
          type="button"
          tabIndex={-1}
          className="tx-select-clear"
          aria-label="Clear selection"
          onClick={() => { setCurrent(null); trigger.current?.focus({ preventScroll: true }); }}
        >
          <Cross />
        </button>
      ) : null}
      <span className="tx-select-chevron" aria-hidden="true"><Chevron /></span>
      {name ? <input type="hidden" name={name} value={current ?? ""} /> : null}
    </div>

      {presence.mounted ? (
        <Portal>
          <div
            ref={setPanelRef}
            className="tx-select-content"
            data-state={presence.state}
            data-side={pos?.side}
            data-align="center"
            data-size={size}
            style={{
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              width: pos?.anchorWidth,
              visibility: pos ? undefined : "hidden",
              "--tx-select-room": pos ? `${pos.maxHeight}px` : undefined,
            } as CSSProperties}
          >
            {isSearchable ? (
              <div className="tx-select-search">
                <Search />
                <input
                  ref={search}
                  className="tx-select-search-input"
                  role="combobox"
                  aria-expanded={open}
                  aria-controls={listboxId}
                  aria-autocomplete="list"
                  aria-activedescendant={activeEntry ? optionId(activeEntry) : undefined}
                  aria-labelledby={labelId}
                  aria-label={labelId ? undefined : rest["aria-label"] ?? searchPlaceholder}
                  value={query}
                  placeholder={searchPlaceholder}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => onNavKey(e, "search")}
                />
              </div>
            ) : null}
            <div
              role="listbox"
              id={listboxId}
              className="tx-select-list"
              aria-labelledby={labelId ?? rest["aria-labelledby"]}
              aria-label={labelId || rest["aria-labelledby"] ? undefined : rest["aria-label"]}
              tabIndex={-1}
              hidden={flat.length === 0}
            >
              {sections.map((s, si) => {
                const rows = s.items.map((entry) => {
                  const i = flat.indexOf(entry);
                  const o = entry.option;
                  const isSel = o.value === current;
                  const isActive = i === active;
                  return (
                    <div
                      key={entry.index}
                      id={optionId(entry)}
                      role="option"
                      aria-selected={isSel}
                      aria-disabled={o.disabled || undefined}
                      className="tx-select-option"
                      data-active={isActive ? "" : undefined}
                      data-selected={isSel ? "" : undefined}
                      data-disabled={o.disabled ? "" : undefined}
                      onPointerMove={() => { if (!o.disabled && !isActive) setActive(i); }}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => choose(entry)}
                    >
                      {renderOption ? renderOption(o, { selected: isSel, active: isActive }) : (
                        <span className="tx-select-option-text">
                          <span className="tx-select-option-label">{highlight(o.label, words)}</span>
                          {o.description ? <span className="tx-select-option-description">{o.description}</span> : null}
                        </span>
                      )}
                      <span className="tx-select-check" aria-hidden="true">{isSel ? <Check /> : null}</span>
                    </div>
                  );
                });
                if (s.group == null) return rows;
                const gid = `${baseId}-g${si}`;
                return (
                  <div key={`g-${s.group}`} role="group" aria-labelledby={gid} className="tx-select-group">
                    <div id={gid} role="presentation" className="tx-select-group-label">{s.group}</div>
                    {rows}
                  </div>
                );
              })}
            </div>
            {flat.length === 0 ? <div className="tx-select-empty" role="status">{emptyMessage}</div> : null}
          </div>
        </Portal>
      ) : null}
    </>
  );
}
