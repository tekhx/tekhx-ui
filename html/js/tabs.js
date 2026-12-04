/* Tabs: views of one record or page, one at a time.
 *
 *   .tx-tabs > [role=tablist] > [role=tab][data-value] + [role=tabpanel] (inactive ones hidden)
 *
 * Arrow keys follow data-orientation (horizontal: ←/→, vertical: ↑/↓), Home/End jump to the ends;
 * data-activation="manual" moves focus only (Enter/Space selects) — for panels that load data.
 * tx:change on .tx-tabs with { value }. */
import { emit, register } from "./core.js";

/* ── Tabs ── */
/** A tab's panel: by aria-controls, else the panel labelled by the tab (the kit names a panel by its tab). */
const panelOf = (t) => {
  const id = t.getAttribute("aria-controls");
  return (id && document.getElementById(id)) || (t.id ? document.querySelector(`[role="tabpanel"][aria-labelledby~="${CSS.escape(t.id)}"]`) : null);
};

export function selectTab(root, value, { focus = false } = {}) {
  const tabs = Array.from(root.querySelectorAll('[role="tab"]')).filter((t) => t.closest(".tx-tabs") === root);
  const tab = tabs.find((t) => t.dataset.value === value);
  if (!tab || tab.disabled) return;
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    t.setAttribute("data-state", on ? "active" : "inactive");
    const panel = panelOf(t);
    if (panel) {
      panel.hidden = !on;
      panel.setAttribute("data-state", on ? "active" : "inactive");
    }
  }
  if (focus) tab.focus();
  emit(root, "change", { value });
}

register("tabs", ".tx-tabs", (root) => {
  const list = Array.from(root.querySelectorAll('[role="tablist"]')).find((l) => l.closest(".tx-tabs") === root);
  if (!list) return;
  const orientation = root.dataset.orientation ?? "horizontal";
  const manual = root.dataset.activation === "manual";
  const loop = list.dataset.loop !== "false";
  /* Every panel is in the page, so each tab may point at its own. */
  for (const t of list.querySelectorAll('[role="tab"]')) { const p = panelOf(t); if (p?.id && !t.hasAttribute("aria-controls")) t.setAttribute("aria-controls", p.id); }
  list.addEventListener("click", (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (!tab || !list.contains(tab) || tab.disabled) return;
    selectTab(root, tab.dataset.value);
  });
  list.addEventListener("keydown", (e) => {
    const tabs = Array.from(list.querySelectorAll('[role="tab"]:not([disabled])'));
    const at = tabs.indexOf(document.activeElement);
    if (at < 0) return;
    if (manual && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); selectTab(root, tabs[at].dataset.value); return; }
    const prev = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
    const next = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
    let to = -1;
    if (e.key === next) to = at + 1 < tabs.length ? at + 1 : loop ? 0 : at;
    else if (e.key === prev) to = at > 0 ? at - 1 : loop ? tabs.length - 1 : at;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = tabs.length - 1;
    else return;
    e.preventDefault();
    const tab = tabs[to];
    tab.focus();
    tab.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (!manual) selectTab(root, tab.dataset.value);
  });
});

export const tabs = { select: selectTab };
