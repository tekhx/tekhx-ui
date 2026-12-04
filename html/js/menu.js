/* Dropdown menu: row actions, "More", a view switcher — with submenus, check and radio items.
 *
 *   <button aria-haspopup="menu" aria-expanded="false" aria-controls="row-menu">…</button>
 *   <div class="tx-menu" id="row-menu" role="menu" hidden>
 *     <div role="menuitem" class="tx-menu-item" data-action="edit">…</div> …
 *   </div>
 *
 * Keyboard as in React: Enter, Space or ArrowDown open on the first item, ArrowUp on the last; arrows, Home/End
 * and typeahead move; Enter/Space choose; ArrowRight/Left open and close a submenu; Escape closes one level; Tab
 * closes all. Choosing an item fires `tx:select` on it (detail: { value, checked }) — call preventDefault() to
 * keep the menu open. A link item (<a role="menuitem" href>) just follows its link. */
import { ICONS } from "./templates.js";
import { closeAnimated, controlled, emit, float, follow, pushLayer, register, unfloat } from "./core.js";

const ITEM = '[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]';
const openMenus = new Map(); // menu element → { close }

/** Enabled items of one menu panel, in order (not a submenu's). */
const itemsOf = (menu) => Array.from(menu.querySelectorAll(ITEM)).filter((el) => !el.hasAttribute("data-disabled") && el.closest('[role="menu"]') === menu);

function openPanel(trigger, menu, { focus = "menu", sub = false, root = null }) {
  if (openMenus.has(menu)) return;
  float(menu, trigger);
  menu.removeAttribute("hidden");
  menu.setAttribute("data-state", "open");
  menu.style.opacity = "0";
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("data-state", "open");
  if (menu.id) trigger.setAttribute("aria-controls", menu.id);
  const stop = follow(trigger, menu, {
    side: menu.dataset.side ?? (sub ? "right" : "bottom"),
    align: menu.dataset.align ?? "start",
    sideOffset: Number(menu.dataset.offset ?? (sub ? 2 : 4)),
  }, (pos) => {
    menu.style.top = `${pos.top}px`;
    menu.style.left = `${pos.left}px`;
    menu.style.maxHeight = `${pos.maxHeight}px`;
    menu.style.opacity = "";
    menu.setAttribute("data-side", pos.side);
  });
  const tree = root ?? { trigger, menus: new Set() };
  tree.menus.add(menu);
  const typed = { text: "", at: 0 };
  let subTimer = 0;

  const closeSubs = () => { for (const s of menu.querySelectorAll('[role="menuitem"][aria-haspopup="menu"]')) { const sm = controlled(s, ".tx-menu"); if (sm && openMenus.has(sm)) openMenus.get(sm).close(false); } };
  const close = (returnFocus) => {
    if (!openMenus.has(menu)) return;
    closeSubs();
    openMenus.delete(menu);
    tree.menus.delete(menu);
    leave();
    stop();
    clearTimeout(subTimer);
    menu.removeEventListener("keydown", onKey);
    menu.removeEventListener("click", onClick);
    menu.removeEventListener("pointermove", onMove);
    menu.removeEventListener("pointerleave", onLeave);
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("data-state", "closed");
    closeAnimated(menu, () => {
      if (openMenus.has(menu)) return;
      menu.setAttribute("hidden", "");
      menu.style.top = menu.style.left = menu.style.maxHeight = "";
      unfloat(menu);
    });
    if (returnFocus) trigger.focus({ preventScroll: true });
  };
  const closeAll = (returnFocus) => {
    const top = tree.menus.size ? [...tree.menus][0] : menu;
    (openMenus.get(top)?.close ?? close)(false);
    if (returnFocus) tree.trigger.focus({ preventScroll: true });
  };

  const leave = pushLayer({
    inside: () => (sub ? [menu, trigger] : [...tree.menus, tree.trigger]),
    onDismiss: (reason, e) => {
      if (reason === "escape") { close(true); return; }
      /* A press in a parent menu closes this submenu only; anywhere else closes the whole menu. */
      const t = e?.target;
      if (sub && t && [...tree.menus].some((m) => m.contains(t))) close(false);
      else closeAll(false);
    },
  });

  const openSub = (item, focusWhere) => {
    const subMenu = controlled(item, ".tx-menu");
    if (!subMenu) return;
    for (const other of itemsOf(menu)) if (other !== item && other.getAttribute("aria-expanded") === "true") { const om = controlled(other, ".tx-menu"); if (om) openMenus.get(om)?.close(false); }
    if (openMenus.has(subMenu)) { if (focusWhere === "first") itemsOf(subMenu)[0]?.focus(); return; }
    openPanel(item, subMenu, { focus: focusWhere, sub: true, root: tree });
  };

  const select = (item) => {
    if (item.hasAttribute("data-disabled") || item.getAttribute("aria-disabled") === "true") return;
    if (item.getAttribute("aria-haspopup") === "menu") { openSub(item, "first"); return; }
    const role = item.getAttribute("role");
    let checked;
    if (role === "menuitemcheckbox") {
      checked = item.getAttribute("aria-checked") !== "true";
      item.setAttribute("aria-checked", String(checked));
      item.setAttribute("data-state", checked ? "checked" : "unchecked");
      const lead = item.querySelector(".tx-menu-lead");
      if (lead) lead.innerHTML = checked ? ICONS["check:16"] : "";
    } else if (role === "menuitemradio") {
      const group = item.closest('[role="group"]') ?? menu;
      for (const r of group.querySelectorAll('[role="menuitemradio"]')) {
        const on = r === item;
        r.setAttribute("aria-checked", String(on));
        r.setAttribute("data-state", on ? "checked" : "unchecked");
        const lead = r.querySelector(".tx-menu-lead");
        if (lead) lead.innerHTML = on ? '<span class="tx-menu-dot"></span>' : "";
      }
      checked = true;
    }
    const keep = !emit(item, "select", { value: item.dataset.value ?? item.dataset.action ?? item.textContent.trim(), checked });
    if (!keep) closeAll(true);
  };

  const onClick = (e) => {
    const item = e.target.closest(ITEM);
    if (!item || item.closest('[role="menu"]') !== menu) return;
    if (item.hasAttribute("data-disabled")) { e.preventDefault(); return; }
    select(item);
  };
  const onKey = (e) => {
    if (e.target.closest('[role="menu"]') !== menu) return;
    if (e.key === "Tab") { e.preventDefault(); closeAll(true); return; }
    const items = itemsOf(menu);
    const at = items.indexOf(document.activeElement);
    const go = (i) => { e.preventDefault(); items[i]?.focus({ preventScroll: false }); };
    const current = document.activeElement?.closest?.(ITEM);
    if ((e.key === "Enter" || e.key === " ") && current && menu.contains(current)) {
      e.preventDefault();
      if (current.tagName === "A") current.click(); else select(current);
      return;
    }
    if (e.key === "ArrowRight" && current?.getAttribute("aria-haspopup") === "menu") { e.preventDefault(); openSub(current, "first"); return; }
    if (e.key === "ArrowLeft" && sub) { e.preventDefault(); close(true); return; }
    if (!items.length) return;
    switch (e.key) {
      case "ArrowDown": return go(at < 0 ? 0 : (at + 1) % items.length);
      case "ArrowUp": return go(at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length);
      case "Home": case "PageUp": return go(0);
      case "End": case "PageDown": return go(items.length - 1);
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
      const now = Date.now();
      typed.text = now - typed.at > 500 ? e.key.toLowerCase() : typed.text + e.key.toLowerCase();
      typed.at = now;
      const label = (el) => (el.dataset.textValue ?? el.textContent ?? "").trim().toLowerCase();
      const same = typed.text.split("").every((c) => c === typed.text[0]);
      const prefix = same ? typed.text[0] : typed.text;
      const start = same || typed.text.length === 1 ? at + 1 : Math.max(at, 0);
      const hit = [...items.slice(start), ...items.slice(0, start)].find((el) => label(el).startsWith(prefix));
      if (hit) { e.preventDefault(); hit.focus(); }
    }
  };
  /* The pointer moves focus with it; resting on a submenu trigger opens it; moving to a neighbour closes it after a beat. */
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    const item = e.target.closest(ITEM);
    if (!item || item.closest('[role="menu"]') !== menu) return;
    if (item.hasAttribute("data-disabled")) { menu.focus({ preventScroll: true }); return; }
    if (document.activeElement !== item) item.focus({ preventScroll: true });
    clearTimeout(subTimer);
    if (item.getAttribute("aria-haspopup") === "menu") subTimer = setTimeout(() => openSub(item, "none"), 100);
    else subTimer = setTimeout(() => { for (const s of itemsOf(menu)) if (s.getAttribute("aria-expanded") === "true") { const sm = controlled(s, ".tx-menu"); if (sm && !sm.matches(":hover")) openMenus.get(sm)?.close(false); } }, 250);
  };
  const onLeave = () => {
    clearTimeout(subTimer);
    const a = document.activeElement;
    if (a && menu.contains(a) && a.getAttribute("aria-expanded") !== "true") menu.focus({ preventScroll: true });
  };
  menu.addEventListener("keydown", onKey);
  menu.addEventListener("click", onClick);
  menu.addEventListener("pointermove", onMove);
  menu.addEventListener("pointerleave", onLeave);
  openMenus.set(menu, { close });

  const items = itemsOf(menu);
  const target = focus === "first" ? items[0] : focus === "last" ? items[items.length - 1] : focus === "none" ? null : menu;
  if (focus !== "none") (target ?? menu).focus({ preventScroll: true });
}

/** Open a menu from its trigger. `focus`: "first" | "last" | "menu". */
export function openMenu(trigger, focus = "menu") {
  const menu = controlled(trigger, ".tx-menu");
  if (menu) openPanel(trigger, menu, { focus });
}
export function closeMenu(trigger, returnFocus = false) {
  const menu = controlled(trigger, ".tx-menu");
  if (menu) openMenus.get(menu)?.close(returnFocus);
}

register("menu", '[aria-haspopup="menu"]:not([role="menuitem"]):not([data-tx-own])', (trigger) => {
  const menu = controlled(trigger, ".tx-menu");
  if (!menu) return;
  trigger.addEventListener("click", (e) => {
    if (e.defaultPrevented) return;
    if (openMenus.has(menu)) { openMenus.get(menu).close(false); return; }
    openPanel(trigger, menu, { focus: e.detail === 0 ? "first" : "menu" });
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!openMenus.has(menu)) openPanel(trigger, menu, { focus: e.key === "ArrowDown" ? "first" : "last" });
  });
});

export const menu = { open: openMenu, close: closeMenu };
