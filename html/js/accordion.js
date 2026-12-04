/* Accordion: sections that open one at a time (or several) — FAQs, settings groups, a long form's optional parts.
 *
 *   .tx-accordion[data-type="single"|"multiple"] > .tx-accordion-item[data-value] > heading > .tx-accordion-trigger
 *     + .tx-accordion-content (inert while shut)
 *
 * data-collapsible="false" keeps one open. Arrow keys move between headers, Home/End jump to the ends.
 * tx:change on .tx-accordion with { value: [open items] }. */
import { emit, register } from "./core.js";

/* ── Accordion ── */
function setItem(item, open) {
  item.setAttribute("data-state", open ? "open" : "closed");
  const trigger = item.querySelector(".tx-accordion-trigger");
  const content = item.querySelector(".tx-accordion-content");
  trigger?.setAttribute("aria-expanded", String(open));
  trigger?.setAttribute("data-state", open ? "open" : "closed");
  if (content) { content.inert = !open; if (!open) content.setAttribute("inert", ""); else content.removeAttribute("inert"); content.setAttribute("data-state", open ? "open" : "closed"); }
}

register("accordion", ".tx-accordion", (root) => {
  const own = (el) => el.closest(".tx-accordion") === root;
  const items = () => Array.from(root.querySelectorAll(".tx-accordion-item")).filter(own);
  const multiple = root.dataset.type === "multiple";
  const collapsible = root.dataset.collapsible !== "false";
  root.addEventListener("click", (e) => {
    const trigger = e.target.closest(".tx-accordion-trigger");
    if (!trigger || !own(trigger) || trigger.disabled) return;
    const item = trigger.closest(".tx-accordion-item");
    const isOpen = item.getAttribute("data-state") === "open";
    if (!multiple) {
      if (isOpen && !collapsible) return;
      for (const other of items()) if (other !== item) setItem(other, false);
    }
    setItem(item, !isOpen);
    const value = items().filter((i) => i.getAttribute("data-state") === "open").map((i) => i.dataset.value ?? "");
    emit(root, "change", { value });
  });
  root.addEventListener("keydown", (e) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const target = e.target;
    if (!target.matches?.(".tx-accordion-trigger") || !own(target)) return;
    const triggers = Array.from(root.querySelectorAll(".tx-accordion-trigger:not([disabled])")).filter(own);
    const at = triggers.indexOf(target);
    const to = e.key === "Home" ? 0 : e.key === "End" ? triggers.length - 1 : e.key === "ArrowDown" ? (at + 1) % triggers.length : (at - 1 + triggers.length) % triggers.length;
    e.preventDefault();
    triggers[to]?.focus();
  });
});

