/* Tooltip: a short label on hover and keyboard focus — for icon buttons and truncated text.
 *
 *   <button class="tx-button tx-icon-button" aria-label="Print" data-tx-tooltip="Print invoice">…</button>
 *   data-tx-tooltip-side="bottom" (top by default), data-tx-tooltip-kbd="Esc" adds a key hint.
 *
 * As in React: shows after 500ms of hover (at once when moving from one tooltip to the next), at once on keyboard
 * focus (never when a dialog or menu moved focus), hides on Escape, blur, a press or the pointer leaving (after a
 * short grace so it can travel onto the bubble). Never on touch. Never over an open menu's trigger. */
import { esc, follow, focusFromNavigation, layerRoot, register, uid, watchNavigationKeys, closeAnimated } from "./core.js";

let openCount = 0;
let lastClosedAt = 0;
const WARM_MS = 300;
const isWarm = () => openCount > 0 || Date.now() - lastClosedAt < WARM_MS;

register("tooltip", "[data-tx-tooltip]", (trigger) => {
  watchNavigationKeys();
  let bubble = null;
  let stop = null;
  let timer = 0;
  let pointerDown = false;
  const id = uid("tx-tooltip");
  const delay = Number(trigger.dataset.txTooltipDelay ?? 500);

  const clear = () => { clearTimeout(timer); timer = 0; };
  const hide = () => {
    clear();
    if (!bubble) return;
    const b = bubble;
    bubble = null;
    stop?.();
    openCount--;
    lastClosedAt = Date.now();
    document.removeEventListener("keydown", onEsc, true);
    const ids = (trigger.getAttribute("aria-describedby") ?? "").split(" ").filter((x) => x && x !== id);
    if (ids.length) trigger.setAttribute("aria-describedby", ids.join(" ")); else trigger.removeAttribute("aria-describedby");
    trigger.setAttribute("data-state", trigger.getAttribute("data-state") === "open" && trigger.hasAttribute("aria-haspopup") ? "open" : "closed");
    closeAnimated(b, () => b.remove());
  };
  const onEsc = (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    hide();
  };
  const show = () => {
    clear();
    const text = trigger.dataset.txTooltip;
    if (!text || bubble || !trigger.isConnected) return;
    if (trigger.hasAttribute("aria-haspopup") && trigger.getAttribute("aria-expanded") === "true") return;
    const side = trigger.dataset.txTooltipSide ?? "top";
    const kbd = trigger.dataset.txTooltipKbd;
    bubble = document.createElement("div");
    bubble.id = id;
    bubble.setAttribute("role", "tooltip");
    bubble.setAttribute("data-state", "open");
    bubble.setAttribute("data-side", side);
    bubble.setAttribute("data-align", "center");
    bubble.className = "tx-tooltip";
    bubble.style.opacity = "0";
    bubble.innerHTML = `${esc(text)}${kbd ? `<kbd class="tx-tooltip-kbd">${esc(kbd)}</kbd>` : ""}<span class="tx-tooltip-arrow" aria-hidden="true"></span>`;
    bubble.addEventListener("pointerenter", clear);
    bubble.addEventListener("pointerleave", hideSoon);
    layerRoot(trigger).appendChild(bubble);
    openCount++;
    const arrow = bubble.querySelector(".tx-tooltip-arrow");
    const b = bubble;
    stop = follow(trigger, bubble, { side, align: "center", sideOffset: 6 }, (pos) => {
      b.style.top = `${pos.top}px`;
      b.style.left = `${pos.left}px`;
      b.style.opacity = "";
      b.setAttribute("data-side", pos.side);
      const r = trigger.getBoundingClientRect();
      const vertical = pos.side === "top" || pos.side === "bottom";
      if (vertical) { arrow.style.left = `${Math.max(8, r.left + r.width / 2 - pos.left)}px`; arrow.style.top = ""; }
      else { arrow.style.top = `${Math.max(8, r.top + r.height / 2 - pos.top)}px`; arrow.style.left = ""; }
    });
    trigger.setAttribute("aria-describedby", [trigger.getAttribute("aria-describedby"), id].filter(Boolean).join(" "));
    if (!trigger.hasAttribute("aria-haspopup")) trigger.setAttribute("data-state", "open");
    document.addEventListener("keydown", onEsc, true);
  };
  const showSoon = (instant) => {
    clear();
    if (instant || delay <= 0 || isWarm()) show();
    else timer = setTimeout(show, delay);
  };
  const hideSoon = () => { clear(); timer = setTimeout(hide, 100); };

  trigger.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") showSoon(false); });
  trigger.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") hideSoon(); });
  trigger.addEventListener("pointerdown", () => { pointerDown = true; hide(); });
  trigger.addEventListener("focus", () => {
    if (pointerDown) { pointerDown = false; return; }
    if (focusFromNavigation()) showSoon(true);
  });
  trigger.addEventListener("blur", () => { pointerDown = false; hide(); });
  /* A trigger removed from the page takes its bubble with it. */
  trigger.addEventListener("tx:hide-tooltip", hide);
});

/** Hide any tooltip `trigger` shows (e.g. before its text changes). */
export const hideTooltip = (trigger) => trigger.dispatchEvent(new CustomEvent("tx:hide-tooltip"));
