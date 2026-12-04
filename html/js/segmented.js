/* SegmentedControl: a row of mutually exclusive choices with a pill that slides to the chosen one.
 *
 *   .tx-segmented (role=radiogroup) > .tx-segmented-item[data-value] (role=radio)
 *
 * One tab stop; arrow keys move and choose, Home/End jump to the ends, disabled segments are skipped.
 * tx:change on .tx-segmented with { value }. */
import { emit, register, reducedMotion } from "./core.js";

/* ── Segmented control ── */
export function selectSegment(root, value, { focus = false } = {}) {
  const items = Array.from(root.querySelectorAll(".tx-segmented-item"));
  const pick = items.find((b) => b.dataset.value === value);
  if (!pick || pick.disabled) return;
  for (const b of items) {
    const on = b === pick;
    b.setAttribute("aria-checked", String(on));
    b.setAttribute("data-state", on ? "on" : "off");
    b.tabIndex = on ? 0 : -1;
  }
  root._txMeasure?.();
  if (focus) pick.focus();
  emit(root, "change", { value });
}

register("segmented", ".tx-segmented", (root) => {
  const items = () => Array.from(root.querySelectorAll(".tx-segmented-item"));
  /* The pill under the chosen segment: measured before paint, slides only after the first placement. */
  let pill = root.querySelector(".tx-segmented-pill");
  const measure = () => {
    const on = items().find((b) => b.getAttribute("aria-checked") === "true");
    if (!on) { pill?.remove(); pill = null; root.removeAttribute("data-pill"); return; }
    if (!pill) {
      pill = document.createElement("span");
      pill.className = "tx-segmented-pill";
      pill.setAttribute("aria-hidden", "true");
      root.prepend(pill);
      if (!reducedMotion()) requestAnimationFrame(() => requestAnimationFrame(() => pill?.setAttribute("data-animate", "")));
      else pill.setAttribute("data-animate", "");
    }
    root.style.setProperty("--_pill-x", `${on.offsetLeft}px`);
    root.style.setProperty("--_pill-w", `${on.offsetWidth}px`);
    root.setAttribute("data-pill", "");
  };
  root._txMeasure = measure;
  measure();
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    for (const b of items()) ro.observe(b);
  }
  /* Fonts arriving change the widths. */
  document.fonts?.ready?.then(measure).catch(() => {});
  const enabled = (b) => b && !b.disabled && !root.hasAttribute("data-disabled");
  root.addEventListener("click", (e) => {
    const b = e.target.closest(".tx-segmented-item");
    if (b && enabled(b)) selectSegment(root, b.dataset.value);
  });
  root.addEventListener("keydown", (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    const n = list.length;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (enabled(list[j])) { next = j; break; } } }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { for (let k = 1; k <= n; k++) { const j = (i - k + n) % n; if (enabled(list[j])) { next = j; break; } } }
    else if (e.key === "Home") next = list.findIndex(enabled);
    else if (e.key === "End") { for (let j = n - 1; j >= 0; j--) if (enabled(list[j])) { next = j; break; } }
    if (next < 0) return;
    e.preventDefault();
    selectSegment(root, list[next].dataset.value, { focus: true });
  });
});

export const segmented = { select: selectSegment };
