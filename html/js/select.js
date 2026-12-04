/* Select: pick one value from a list, with search — the kit's face, never a raw <select> on screen.
 *
 *   <div class="tx-input tx-select" data-size="md" data-tx-select>
 *     <button type="button" role="combobox" class="tx-select-trigger" aria-haspopup="listbox" aria-expanded="false">
 *       <span class="tx-select-value">Net 30</span></button>
 *     <span class="tx-select-chevron" aria-hidden="true">…</span>
 *     <select name="terms" hidden><option value="net-15">Net 15</option><option value="net-30" selected>Net 30</option></select>
 *   </div>
 *
 * The hidden native <select> holds the options (a server template writes plain <option>s, <optgroup>s for
 * groups, data-description for a second line) and the form value: it submits with the form and fires `change`.
 * No option marked `selected` = empty (the placeholder shows). The list searches when there are more than 7
 * options (data-searchable="" forces it on, "false" off); data-clearable adds a ×.
 * Keyboard as in React: ↓ / Enter / Space open, arrows, PageUp/Down, Home/End, type-to-find, Enter picks,
 * Escape closes, Tab closes and moves on, Delete clears (clearable). */
import { emit, esc, follow, layerRoot, pushLayer, register, uid, closeAnimated } from "./core.js";

const CROSS = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"></path></svg>';
const CHECK = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4 4"></path></svg>';

const strip = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isPrintable = (e) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

/** Mark the first hit of every search word in `label`, ignoring case and accents. */
function highlight(label, words) {
  if (!words.length) return esc(label);
  const chars = Array.from(label);
  const map = [];
  let norm = "";
  chars.forEach((c, i) => { const n = strip(c); norm += n; for (let k = 0; k < n.length; k++) map.push(i); });
  const hit = new Array(chars.length).fill(false);
  for (const w of words) { const at = norm.indexOf(w); if (at < 0) continue; for (let k = at; k < at + w.length; k++) hit[map[k]] = true; }
  let out = "", run = "", inHit = hit[0] ?? false;
  const flush = () => { if (run) out += inHit ? `<mark class="tx-select-match">${esc(run)}</mark>` : esc(run); run = ""; };
  chars.forEach((c, i) => { if (hit[i] !== inHit) { flush(); inHit = hit[i]; } run += c; });
  flush();
  return out;
}

const instances = new WeakMap();

/** Bring a select box to life (the auto-init does this for [data-tx-select]). Returns its controller. */
export function enhanceSelect(box) {
  if (instances.has(box)) return instances.get(box);
  const native = box.querySelector("select");
  const trigger = box.querySelector(".tx-select-trigger");
  if (!native || !trigger) return null;
  /* A native single select always picks something; the kit's starts empty unless an option says `selected`. */
  if (!native.querySelector("option[selected]") && !native.multiple && !box.hasAttribute("data-keep-first")) native.selectedIndex = -1;
  const baseId = uid("tx-select");
  const listboxId = `${baseId}-list`;
  const labelId = trigger.id ? document.querySelector(`label[for="${trigger.id}"]`)?.id : undefined;
  const placeholder = box.dataset.placeholderText ?? trigger.dataset.placeholder ?? "Select…";
  const searchPlaceholder = box.dataset.searchPlaceholder ?? "Search…";
  const emptyMessage = box.dataset.emptyMessage ?? "No matches";
  const clearable = box.hasAttribute("data-clearable");
  const size = box.dataset.size ?? "md";

  let open = false, query = "", active = -1, panel = null, search = null, list = null, stopFollow = null, leave = null;
  let initial = { kind: "selected" };
  let lastPointer = null;
  const typed = { text: "", at: 0 };

  const options = () => Array.from(native.options).map((o, index) => ({
    value: o.value, label: o.textContent.trim(), description: o.dataset.description, disabled: o.disabled,
    group: o.parentElement?.tagName === "OPTGROUP" ? o.parentElement.label : undefined, index,
  }));
  const current = () => (native.selectedIndex < 0 ? null : native.value);
  const searchable = () => (box.dataset.searchable === "false" ? false : box.dataset.searchable === "" || box.dataset.searchable === "true" ? true : native.options.length > 7);
  const disabled = () => native.disabled || box.hasAttribute("data-disabled") || trigger.disabled;

  /** Grouped, filtered, in display order. */
  const sections = () => {
    const words = strip(query).split(/\s+/).filter(Boolean);
    const out = [];
    const byGroup = new Map();
    for (const o of options()) {
      if (words.length && !words.every((w) => strip(`${o.label} ${o.description ?? ""}`).includes(w))) continue;
      let l = byGroup.get(o.group);
      if (!l) { l = []; byGroup.set(o.group, l); out.push({ group: o.group, items: l }); }
      l.push(o);
    }
    return { out, words };
  };
  let flat = [];
  const optionId = (o) => `${baseId}-o${o.index}`;
  const firstEnabled = (from = 0, step = 1) => { for (let i = from; i >= 0 && i < flat.length; i += step) if (!flat[i].disabled) return i; return -1; };

  /* The face: the label, or the placeholder; the clear button while there is a value. */
  function paint() {
    const v = current();
    const sel = options().find((o) => o.value === v && native.selectedIndex >= 0);
    const empty = v == null || v === "";
    trigger.querySelector(".tx-select-value").textContent = empty ? placeholder : sel ? sel.label : v;
    if (empty) box.setAttribute("data-placeholder", ""); else box.removeAttribute("data-placeholder");
    box.toggleAttribute("data-disabled", disabled());
    trigger.disabled = disabled();
    let clear = box.querySelector(".tx-select-clear");
    if (clearable && !empty && !disabled()) {
      if (!clear) {
        clear = document.createElement("button");
        clear.type = "button";
        clear.tabIndex = -1;
        clear.className = "tx-select-clear";
        clear.setAttribute("aria-label", "Clear selection");
        clear.innerHTML = CROSS;
        clear.addEventListener("click", () => { setValue(null); trigger.focus({ preventScroll: true }); });
        trigger.after(clear);
      }
    } else clear?.remove();
  }

  function setValue(v, { silent = false } = {}) {
    const before = current();
    if (v == null) native.selectedIndex = -1; else native.value = v;
    paint();
    if (!silent && before !== current()) {
      native.dispatchEvent(new Event("input", { bubbles: true }));
      native.dispatchEvent(new Event("change", { bubbles: true }));
      emit(box, "change", { value: current() });
    }
  }

  function renderList() {
    const { out, words } = sections();
    flat = out.flatMap((s) => s.items);
    const v = current();
    let h = "";
    out.forEach((s, si) => {
      const rows = s.items.map((o) => {
        const i = flat.indexOf(o);
        const sel = o.value === v && native.selectedIndex >= 0;
        return `<div id="${optionId(o)}" role="option" aria-selected="${sel}"${o.disabled ? ' aria-disabled="true"' : ""} class="tx-select-option"${i === active ? ' data-active=""' : ""}${sel ? ' data-selected=""' : ""}${o.disabled ? ' data-disabled=""' : ""} data-i="${i}"><span class="tx-select-option-text"><span class="tx-select-option-label">${highlight(o.label, words)}</span>${o.description ? `<span class="tx-select-option-description">${esc(o.description)}</span>` : ""}</span><span class="tx-select-check" aria-hidden="true">${sel ? CHECK : ""}</span></div>`;
      }).join("");
      if (s.group == null) { h += rows; return; }
      const gid = `${baseId}-g${si}`;
      h += `<div role="group" aria-labelledby="${gid}" class="tx-select-group"><div id="${gid}" role="presentation" class="tx-select-group-label">${esc(s.group)}</div>${rows}</div>`;
    });
    list.innerHTML = h;
    list.hidden = flat.length === 0;
    let empty = panel.querySelector(".tx-select-empty");
    if (!flat.length && !empty) { empty = document.createElement("div"); empty.className = "tx-select-empty"; empty.setAttribute("role", "status"); empty.textContent = emptyMessage; panel.appendChild(empty); }
    else if (flat.length && empty) empty.remove();
  }

  function setActive(i) {
    active = i;
    for (const el of list.querySelectorAll("[data-active]")) el.removeAttribute("data-active");
    const o = flat[i];
    const el = o ? document.getElementById(optionId(o)) : null;
    el?.setAttribute("data-active", "");
    el?.scrollIntoView?.({ block: "nearest" });
    const ad = o ? optionId(o) : null;
    if (search) { if (ad) search.setAttribute("aria-activedescendant", ad); else search.removeAttribute("aria-activedescendant"); }
    else if (ad) trigger.setAttribute("aria-activedescendant", ad); else trigger.removeAttribute("aria-activedescendant");
  }

  function placeActive() {
    let i = -1;
    if (initial.kind === "last") i = firstEnabled(flat.length - 1, -1);
    else if (initial.kind === "selected") i = flat.findIndex((o) => o.value === current() && native.selectedIndex >= 0);
    else if (initial.kind === "value") i = flat.findIndex((o) => o.value === initial.value);
    if (i < 0) i = firstEnabled();
    setActive(i);
    initial = { kind: "first" };
  }

  function openList(how, q = "") {
    if (disabled() || open) return;
    open = true;
    initial = how;
    query = q;
    box.setAttribute("data-state", "open");
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-controls", listboxId);
    panel = document.createElement("div");
    panel.className = "tx-select-content";
    panel.setAttribute("data-state", "open");
    panel.setAttribute("data-align", "center");
    panel.setAttribute("data-size", size);
    panel.style.visibility = "hidden";
    const isSearch = searchable();
    const labelledBy = labelId ?? trigger.getAttribute("aria-labelledby");
    const ariaLabel = trigger.getAttribute("aria-label");
    panel.innerHTML = `${isSearch ? `<div class="tx-select-search">${SEARCH}<input class="tx-select-search-input" role="combobox" aria-expanded="true" aria-controls="${listboxId}" aria-autocomplete="list"${labelId ? ` aria-labelledby="${labelId}"` : ` aria-label="${esc(ariaLabel ?? searchPlaceholder)}"`} placeholder="${esc(searchPlaceholder)}" autocomplete="off" autocorrect="off" spellcheck="false"></div>` : ""}<div role="listbox" id="${listboxId}" class="tx-select-list"${labelledBy ? ` aria-labelledby="${labelledBy}"` : ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""} tabindex="-1"></div>`;
    list = panel.querySelector(".tx-select-list");
    search = panel.querySelector(".tx-select-search-input");
    if (search) {
      search.value = q;
      search.addEventListener("input", () => { query = search.value; renderList(); initial = { kind: "first" }; placeActive(); });
      search.addEventListener("keydown", (e) => onNavKey(e, "search"));
    }
    list.addEventListener("pointermove", (e) => { const el = e.target.closest(".tx-select-option"); if (el && !el.hasAttribute("data-disabled") && Number(el.dataset.i) !== active) setActive(Number(el.dataset.i)); });
    list.addEventListener("pointerdown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => { const el = e.target.closest(".tx-select-option"); if (el) choose(flat[Number(el.dataset.i)]); });
    layerRoot(box).appendChild(panel);
    renderList();
    placeActive();
    stopFollow = follow(box, panel, { side: "bottom", align: "start", sideOffset: 4 }, (pos) => {
      panel.style.top = `${pos.top}px`;
      panel.style.left = `${pos.left}px`;
      panel.style.width = `${pos.anchorWidth}px`;
      panel.style.setProperty("--tx-select-room", `${pos.maxHeight}px`);
      panel.setAttribute("data-side", pos.side);
      if (panel.style.visibility) { panel.style.visibility = ""; search?.focus({ preventScroll: true }); }
      const o = flat[active]; if (o) document.getElementById(optionId(o))?.scrollIntoView?.({ block: "nearest" });
    });
    leave = pushLayer({ inside: () => [box, panel], onDismiss: (reason) => close(reason === "escape") });
    window.addEventListener("keydown", onTab, true);
    emit(box, "open", {});
  }

  function close(focusTrigger) {
    if (!open) return;
    open = false;
    leave?.();
    stopFollow?.();
    window.removeEventListener("keydown", onTab, true);
    box.setAttribute("data-state", "closed");
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-controls");
    trigger.removeAttribute("aria-activedescendant");
    const p = panel;
    panel = list = search = null;
    query = "";
    active = -1;
    closeAnimated(p, () => p.remove());
    if (focusTrigger) trigger.focus({ preventScroll: true });
  }

  /* Tab from the list: focus goes back to the trigger first, so the browser moves on from where you expect. */
  function onTab(e) {
    if (e.key !== "Tab") return;
    if (panel?.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    close(false);
  }

  function choose(o) {
    if (!o || o.disabled) return;
    setValue(o.value);
    close(true);
  }

  function move(step) {
    if (!flat.length) return;
    if (active < 0) { setActive(step > 0 ? firstEnabled() : firstEnabled(flat.length - 1, -1)); return; }
    let i = active, last = active;
    for (let n = Math.abs(step); n > 0; n--) { const next = firstEnabled(i + Math.sign(step), Math.sign(step)); if (next < 0) break; i = last = next; }
    setActive(last);
  }

  function typeahead(char, from, start) {
    const now = Date.now();
    typed.text = now - typed.at < 500 ? typed.text + char.toLowerCase() : char.toLowerCase();
    typed.at = now;
    const same = typed.text.split("").every((c) => c === typed.text[0]);
    const needle = same ? typed.text[0] : typed.text;
    const begin = same || typed.text.length === 1 ? start + 1 : start;
    for (let k = 0; k < from.length; k++) { const o = from[(begin + k + from.length) % from.length]; if (!o.disabled && strip(o.label).startsWith(needle)) return o; }
    return undefined;
  }

  function onNavKey(e, from) {
    const k = e.key;
    if (!open) {
      if (from !== "trigger") return;
      const v = current();
      if (k === "ArrowDown" || k === "Enter" || k === " ") { e.preventDefault(); openList({ kind: "selected" }); }
      else if (k === "ArrowUp") { e.preventDefault(); openList(v != null ? { kind: "selected" } : { kind: "last" }); }
      else if (k === "Home") { e.preventDefault(); openList({ kind: "first" }); }
      else if (k === "End") { e.preventDefault(); openList({ kind: "last" }); }
      else if ((k === "Delete" || k === "Backspace") && clearable && v != null) { e.preventDefault(); setValue(null); }
      else if (isPrintable(e) && k !== " ") {
        e.preventDefault();
        if (searchable()) openList({ kind: "first" }, k);
        else {
          const all = options();
          const hit = typeahead(k, all, all.findIndex((o) => o.value === v));
          openList(hit ? { kind: "value", value: hit.value } : { kind: "selected" });
        }
      }
      return;
    }
    switch (k) {
      case "ArrowDown": e.preventDefault(); if (e.altKey) return; move(1); return;
      case "ArrowUp": e.preventDefault(); if (e.altKey) { choose(flat[active]); return; } move(-1); return;
      case "PageDown": e.preventDefault(); move(10); return;
      case "PageUp": e.preventDefault(); move(-10); return;
      case "Home": e.preventDefault(); setActive(firstEnabled()); return;
      case "End": e.preventDefault(); setActive(firstEnabled(flat.length - 1, -1)); return;
      case "Enter": e.preventDefault(); choose(flat[active]); return;
    }
    if (from === "trigger") {
      if (k === " " && Date.now() - typed.at >= 500) { e.preventDefault(); choose(flat[active]); return; }
      if (isPrintable(e)) { e.preventDefault(); const hit = typeahead(k, flat, active); if (hit) setActive(flat.indexOf(hit)); }
    }
  }

  trigger.addEventListener("keydown", (e) => { if (!e.defaultPrevented) onNavKey(e, "trigger"); });
  box.addEventListener("pointerdown", (e) => {
    if (disabled() || e.button !== 0 || e.target.closest(".tx-select-clear")) return;
    lastPointer = e.pointerType || "mouse";
    if (lastPointer !== "mouse") return; // touch and pen open on click, so a scroll does not open it
    e.preventDefault();
    trigger.focus({ preventScroll: true });
    if (open) close(false); else openList({ kind: "selected" });
  });
  box.addEventListener("click", (e) => {
    if (disabled() || e.target.closest(".tx-select-clear")) return;
    const p = lastPointer;
    lastPointer = null;
    if (p === "mouse") return;
    trigger.focus({ preventScroll: true });
    /* Keyboard "click" (Enter/Space on the button) is handled on keydown; a label's forwarded click only focuses. */
    if (p === "touch" || p === "pen") { if (open) close(false); else openList({ kind: "selected" }); }
  });
  /* Your own code changed the native select: show it. */
  native.addEventListener("change", (e) => { if (e.isTrusted !== false) paint(); });

  paint();
  const api = { get value() { return current(); }, set value(v) { setValue(v, { silent: true }); }, setValue, open: () => openList({ kind: "selected" }), close: () => close(false), refresh: paint, element: box };
  instances.set(box, api);
  return api;
}

register("select", ".tx-select[data-tx-select]", (box) => { enhanceSelect(box); });

export const select = { enhance: enhanceSelect, get: (box) => instances.get(box) ?? null };
