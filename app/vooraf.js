/* Runs first, before anything is drawn: refuse to be framed by another site, and set the theme without a flash. */
(function () {
  if (window.top !== window.self) { document.documentElement.style.display = "none"; try { window.top.location.replace(window.self.location.href); } catch (e) {} throw new Error("framed"); }
})();
try { document.documentElement.dataset.theme = localStorage.getItem("thema") || "light"; if (localStorage.getItem("pin")) document.documentElement.classList.add("app-locked"); } catch (e) { document.documentElement.dataset.theme = "light"; }
