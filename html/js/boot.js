/* Tekhx UI (HTML) — boot. Paste inline in <head>, before the stylesheets (a classic script, ~1 KB):
   the page paints in the remembered theme and the app shell in its right layout from the first frame. */
(function () {
  var d = document.documentElement;
  try {
    var t = localStorage.getItem(d.getAttribute("data-tx-theme-key") || "tx-theme");
    var dark = t === "dark" || ((!t || t === "system") && matchMedia("(prefers-color-scheme: dark)").matches);
    d.setAttribute("data-theme", dark ? "dark" : "light");
  } catch (e) { d.setAttribute("data-theme", "light"); }
  /* The shell's layout (drawer on phones, icon rail on a tablet, collapsed as remembered) is set the moment
     its element is parsed, before the first paint; shell.js takes over once it loads. */
  if (typeof MutationObserver === "undefined") return;
  function prime(s) {
    if (s.__txPrimed) return;
    s.__txPrimed = true;
    var mb = +(s.getAttribute("data-mobile-breakpoint") || 1024), rb = +(s.getAttribute("data-rail-breakpoint") || 1200);
    var w = window.innerWidth, mobile = w < mb, rail = !mobile && rb > mb && w < rb, collapsed = false;
    try { var k = s.getAttribute("data-storage-key"); collapsed = k ? localStorage.getItem(k) === "collapsed" : s.hasAttribute("data-default-collapsed"); } catch (e) { /* */ }
    if (mobile) s.setAttribute("data-mobile", ""); else s.removeAttribute("data-mobile");
    if (rail) s.setAttribute("data-rail", ""); else s.removeAttribute("data-rail");
    if (!mobile && (rail || collapsed)) s.setAttribute("data-collapsed", ""); else s.removeAttribute("data-collapsed");
    if (mobile) { var a = s.querySelector(".tx-sidebar"); if (a) a.setAttribute("inert", ""); }
  }
  var mo = new MutationObserver(function () { var s = document.querySelector(".tx-shell"); if (s) prime(s); });
  mo.observe(d, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () { var s = document.querySelector(".tx-shell"); if (s) prime(s); mo.disconnect(); });
})();
