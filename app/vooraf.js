/* Runs first, before anything is drawn: refuse to be framed by another site, and set the theme without a flash. */
(function () {
  if (window.top !== window.self) { document.documentElement.style.display = "none"; try { window.top.location.replace(window.self.location.href); } catch (e) {} throw new Error("framed"); }
})();
try { if (localStorage.getItem("thema_v") !== "2") { localStorage.setItem("thema", "blauw"); localStorage.setItem("thema_v", "2"); } document.documentElement.dataset.theme = localStorage.getItem("thema") || "blauw"; if (localStorage.getItem("pin")) document.documentElement.classList.add("app-locked"); } catch (e) { document.documentElement.dataset.theme = "blauw"; }
// A pairing link from the Claude widget (#widget=...): keep it before the dashboard sets its own #tab
window.__widgetLink = /^#widget=/.test(location.hash) ? location.hash : "";
