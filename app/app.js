/* App settings, backup and encrypted sync through a secret GitHub Gist. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const GIST_FILE = "huishoudfinancien.enc.json";
  const ls = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } },
    set: (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  };
  const status = (sel, txt, bad) => { const el = $(sel); if (el) { el.textContent = txt; el.classList.toggle("app-bad", !!bad); } };

  // ---------- crypto ----------
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function sleutel(pass, salt) {
    const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function pipe(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream("gzip"))).arrayBuffer()); }
  async function versleutel(obj, pass) {
    let bytes = enc.encode(JSON.stringify(obj)), gz = false;
    if (typeof CompressionStream === "function") { bytes = await pipe(bytes, CompressionStream); gz = true; }
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sleutel(pass, salt), bytes);
    return { app: "huishoudfinancien", v: 1, gz, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function ontsleutel(box, pass) {
    let bytes;
    try { bytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, await sleutel(pass, unb64(box.salt)), unb64(box.ct))); }
    catch (e) { throw new Error("Verkeerd sync-wachtwoord: de gegevens in je Gist zijn met een ander wachtwoord versleuteld. Heb je het op je andere toestel gewijzigd? Vul dan hier het nieuwe wachtwoord in."); }
    if (box.gz) {
      if (typeof DecompressionStream !== "function") throw new Error("Deze browser kan de sync niet uitpakken. Werk je browser bij.");
      bytes = await pipe(bytes, DecompressionStream);
    }
    return JSON.parse(dec.decode(bytes));
  }

  // ---------- GitHub Gist ----------
  async function gh(path, opts = {}) {
    const r = await fetch("https://api.github.com" + path, {
      cache: "no-store",
      ...opts,
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + ls.get("gh_token"), "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? { "Content-Type": "application/json" } : {}) }
    });
    if (r.status === 401) throw new Error("GitHub-token ongeldig of verlopen.");
    if (r.status === 403 || r.status === 404) throw new Error("GitHub weigert de toegang (" + r.status + "). Heeft je token het recht Gists: lezen en schrijven?");
    if (!r.ok) throw new Error("GitHub antwoordde " + r.status);
    return r.status === 204 ? null : r.json();
  }
  async function vindGist() {
    const id = ls.get("gist_id");
    if (id) { try { return await gh("/gists/" + id); } catch (e) { if (!/404/.test(e.message)) throw e; ls.set("gist_id", ""); } }
    for (let page = 1; page <= 5; page++) {
      const lijst = await gh(`/gists?per_page=100&page=${page}`);
      const hit = lijst.find((g) => g.files && g.files[GIST_FILE]);
      if (hit) { ls.set("gist_id", hit.id); return gh("/gists/" + hit.id); }
      if (lijst.length < 100) break;
    }
    return null;
  }
  async function leesGist(g, naam = GIST_FILE) {
    const f = g.files[naam];
    if (!f) return null;
    const txt = f.truncated ? await (await fetch(f.raw_url, { cache: "no-store" })).text() : f.content;
    return JSON.parse(txt);
  }

  async function schrijfGist(g, docs, pass) {
    const box = await versleutel({ docs, at: Date.now() }, pass);
    // Only our own file is sent; other files in the Gist (such as the Trading 212 drop) stay as they are.
    const body = JSON.stringify({ description: "Huishoudfinanciën (versleuteld)", files: { [GIST_FILE]: { content: JSON.stringify(box) } }, ...(g ? {} : { public: false }) });
    const res = g ? await gh("/gists/" + g.id, { method: "PATCH", body }) : await gh("/gists", { method: "POST", body });
    ls.set("gist_id", res.id);
    return res;
  }

  // ---------- Trading 212 drop from the hourly GitHub task (private repo sync-taken) ----------
  // The app keeps an RSA key pair inside the encrypted, synced data. The GitHub task only gets the public half
  // (the "koppelcode"), so it can leave a snapshot in the Gist but can never read anything else.
  const T212_FILE = "t212.enc.json";
  const T212_DOC = "data/users/me/fin/sleutels/t212";
  const b64u = (buf) => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const koppelDoc = () => { const r = STORE.get(T212_DOC); return r && !r.deleted ? r.data : null; };
  async function maakKoppeling() {
    const kp = await crypto.subtle.generateKey({ name: "RSA-OAEP", modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["encrypt", "decrypt"]);
    const priv = await crypto.subtle.exportKey("jwk", kp.privateKey), pub = await crypto.subtle.exportKey("jwk", kp.publicKey);
    const doc = { priv: JSON.stringify(priv), n: pub.n, e: pub.e, sinds: new Date().toISOString(), laatst: 0 };
    await STORE.write(T212_DOC, doc);
    return doc;
  }
  function koppelcode(doc) {
    const g = ls.get("gist_id"); if (!g) throw new Error("Zet eerst sync aan en synchroniseer één keer.");
    return "FT212." + b64u(enc.encode(JSON.stringify({ v: 1, g, n: doc.n, e: doc.e })));
  }
  const concat = (...as) => { const out = new Uint8Array(as.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of as) { out.set(a, o); o += a.length; } return out; };
  async function ontsleutelT212(box, doc) {
    if (!box || box.v !== 1 || box.alg !== "RSA-OAEP-256+A256CBC-HS256") throw new Error("Onbekend formaat van de Trading 212-stand.");
    const priv = await crypto.subtle.importKey("jwk", JSON.parse(doc.priv), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
    let keys;
    try { keys = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, priv, unb64(box.k))); }
    catch (e) { throw new Error("De stand is gemaakt met een oude koppelcode. Zet de nieuwe koppelcode in GitHub (sync-taken, geheim T212_KOPPELCODE)."); }
    const iv = unb64(box.iv), ct = unb64(box.ct);
    const mk = await crypto.subtle.importKey("raw", keys.slice(32, 64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("HMAC", mk, unb64(box.mac), concat(iv, ct)))) throw new Error("De Trading 212-stand is beschadigd of aangepast.");
    const ek = await crypto.subtle.importKey("raw", keys.slice(0, 32), { name: "AES-CBC" }, false, ["decrypt"]);
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-CBC", iv }, ek, ct)));
  }
  // Reads the script's latest snapshot (if newer than the last one taken over) into Vermogen. Returns its date or null.
  async function neemT212Over(g) {
    if (!g.files || !g.files[T212_FILE]) return null;
    const doc = koppelDoc(); if (!doc) return null;
    const box = await leesGist(g, T212_FILE);
    if (!box || !(box.at > (doc.laatst || 0))) return null;
    const s = await ontsleutelT212(box, doc);
    const getal = (v) => (typeof v === "number" && isFinite(v) ? Math.round(v * 100) / 100 : 0);
    const posities = (s.posities || []).map((p) => ({ naam: String(p.naam || "").slice(0, 80), pie: p.pie ? String(p.pie).slice(0, 40) : undefined, waarde: getal(p.waarde), winst: getal(p.winst) }));
    const rec = {
      datum: String(s.datum || "").slice(0, 10), tijd: String(s.tijd || "").slice(0, 5), bron: "api",
      beleggingen: getal(s.beleggingen), spaargeld: getal(s.spaargeld),
      posities: JSON.stringify(posities),
      account: JSON.stringify({ waarde: getal(s.account && s.account.waarde), rendement: getal(s.account && s.account.rendement), rendement_pct: getal(s.account && s.account.rendement_pct), netto_stortingen: getal(s.account && s.account.netto_stortingen) })
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.datum)) throw new Error("De Trading 212-stand heeft geen geldige datum.");
    await STORE.write("data/users/me/fin/vermogen/api-" + rec.datum, rec);
    await STORE.write(T212_DOC, { ...doc, laatst: box.at });
    status("#app-t212-status", `Laatste automatische stand: ${new Date(box.at).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" })}.`);
    return new Date(box.at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function toonKoppelStatus() {
    const doc = koppelDoc();
    status("#app-t212-status", !doc ? "Nog niet gekoppeld." : doc.laatst ? `Gekoppeld. Laatste automatische stand: ${new Date(doc.laatst).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" })}.` : "Gekoppeld, nog geen stand van GitHub ontvangen. Start de taak met Nu bijwerken, of wacht tot het volgende hele uur.");
  }
  async function toonKoppelcode(nieuw) {
    try {
      if (!syncAan()) throw new Error("Zet eerst sync aan (GitHub-token en sync-wachtwoord) en synchroniseer één keer.");
      if (!ls.get("gist_id")) await sync();
      let doc = koppelDoc();
      if (!doc || nieuw) doc = await maakKoppeling();
      const veld = $("#app-t212-veld"); veld.value = koppelcode(doc); veld.hidden = false;
      $("#app-t212-kopie").hidden = false; $("#app-t212-nieuw").hidden = false;
      status("#app-t212-status", nieuw ? "Nieuwe koppelcode gemaakt. Zet hem in GitHub bij sync-taken als geheim T212_KOPPELCODE; de oude werkt niet meer." : "Zet deze code in GitHub bij sync-taken → Settings → Secrets and variables → Actions als geheim T212_KOPPELCODE. De code is geen geheim: niemand kan er je gegevens mee lezen.");
      APP.syncSoon();
    } catch (e) { status("#app-t212-status", (e && e.message) || String(e), true); }
  }
  document.querySelectorAll("#app-t212-code").forEach((b) => b.addEventListener("click", () => toonKoppelcode(false)));
  document.querySelectorAll("#app-t212-nieuw").forEach((b) => b.addEventListener("click", () => { if (confirm("Nieuwe koppelcode maken? De GitHub-taak werkt dan pas weer als je de nieuwe code bij T212_KOPPELCODE zet.")) toonKoppelcode(true); }));
  document.querySelectorAll("#app-t212-kopie").forEach((b) => b.addEventListener("click", async () => {
    const v = $("#app-t212-veld").value;
    try { await navigator.clipboard.writeText(v); status("#app-t212-status", "Gekopieerd."); } catch (e) { $("#app-t212-veld").select(); status("#app-t212-status", "Kopiëren lukte niet; de code is geselecteerd."); }
  }));

  // ---------- change the sync password ----------
  document.querySelectorAll("#app-pw-form").forEach((f) => f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const oud = f.querySelector("#app-pw-oud").value, nieuw = f.querySelector("#app-pw-nieuw").value, nieuw2 = f.querySelector("#app-pw-nieuw2").value;
    const fout = (t) => status("#app-pw-status", t, true);
    if (!ls.get("gh_token")) return fout("Vul eerst je GitHub-token in en sla op.");
    if (ls.get("sync_pass") && oud !== ls.get("sync_pass")) return fout("Het huidige wachtwoord klopt niet met wat op dit toestel is opgeslagen.");
    if (nieuw.length < 10) return fout("Kies een nieuw wachtwoord van minstens 10 tekens.");
    if (nieuw !== nieuw2) return fout("De twee nieuwe wachtwoorden zijn niet gelijk.");
    if (nieuw === oud) return fout("Het nieuwe wachtwoord is hetzelfde als het huidige.");
    if (!navigator.onLine) return fout("Geen internet. Probeer het straks opnieuw.");
    if (bezig) return fout("Er loopt net een synchronisatie. Probeer het over een paar seconden opnieuw.");
    bezig = true; status("#app-pw-status", "Bezig: gegevens ophalen en opnieuw versleutelen…");
    try {
      const g = await vindGist();
      if (g) { const box = await leesGist(g); if (box) await STORE.mergeIn((await ontsleutel(box, oud)).docs || {}); }
      await schrijfGist(g, Object.fromEntries(STORE.all()), nieuw);
      ls.set("sync_pass", nieuw); ls.set("sync_at", String(Date.now()));
      const p = $("#app-pass"); if (p) p.value = nieuw;
      f.reset();
      status("#app-pw-status", "Gewijzigd. Vul op je andere toestel bij Sync-wachtwoord het nieuwe wachtwoord in en tik op Opslaan.");
      status("#app-sync-status", "Gesynchroniseerd met het nieuwe wachtwoord.");
    } catch (e) {
      fout("Niet gewijzigd: " + ((e && e.message) || e) + " Je oude wachtwoord blijft gelden.");
    } finally { bezig = false; }
  }));

  // ---------- sync ----------
  let bezig = false, opnieuw = false, timer = null;
  const syncAan = () => !!(ls.get("gh_token") && ls.get("sync_pass"));
  async function sync() {
    if (!syncAan()) { zetSyncStatus(); return; }
    if (!navigator.onLine) { status("#app-sync-status", "Offline: synchroniseert zodra je weer internet hebt."); return; }
    if (bezig) { opnieuw = true; return; }
    bezig = true; status("#app-sync-status", "Synchroniseren…");
    try {
      const pass = ls.get("sync_pass");
      const g = await vindGist();
      let remote = {};
      if (g) { const box = await leesGist(g); if (box) remote = (await ontsleutel(box, pass)).docs || {}; }
      const binnen = await STORE.mergeIn(remote);
      let t212 = null;
      try { if (g) t212 = await neemT212Over(g); } catch (e) { status("#app-t212-status", "Trading 212-stand niet ingelezen: " + ((e && e.message) || e), true); }
      const lokaal = Object.fromEntries(STORE.all());
      const nieuwer = Object.entries(lokaal).some(([p, r]) => !remote[p] || (r.at || 0) > (remote[p].at || 0));
      if (nieuwer || !g) await schrijfGist(g, lokaal, pass);
      ls.set("sync_at", String(Date.now()));
      status("#app-sync-status", `Gesynchroniseerd om ${new Date().toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}` + (binnen ? ` · ${binnen} onderdelen bijgewerkt van je andere toestel` : "") + (t212 ? ` · Trading 212-stand van ${t212} ingelezen` : ""));
    } catch (e) {
      status("#app-sync-status", "Sync mislukt: " + ((e && e.message) || e), true);
    } finally {
      bezig = false;
      if (opnieuw) { opnieuw = false; setTimeout(sync, 500); }
    }
  }
  function zetSyncStatus() {
    const t = ls.get("sync_at");
    status("#app-sync-status", syncAan() ? (t ? "Laatst gesynchroniseerd: " + new Date(+t).toLocaleString("nl-NL") : "Sync staat aan.") : "Sync staat uit: vul een GitHub-token en sync-wachtwoord in.");
  }
  window.APP = { syncSoon() { if (!syncAan()) return; clearTimeout(timer); timer = setTimeout(sync, 2500); }, sync };

  // ---------- settings form ----------
  function vulForm() {
    const f = $("#app-form"); if (!f) return;
    f.querySelector("#app-av").value = ls.get("av_key");
    f.querySelector("#app-gh").value = ls.get("gh_token");
    f.querySelector("#app-pass").value = ls.get("sync_pass");
    zetSyncStatus();
  }
  document.querySelectorAll("#app-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const oudPass = ls.get("sync_pass");
    ls.set("av_key", f.querySelector("#app-av").value.trim());
    ls.set("gh_token", f.querySelector("#app-gh").value.trim());
    const pass = f.querySelector("#app-pass").value;
    if (pass && pass.length < 10) { status("#app-form-status", "Kies een sync-wachtwoord van minstens 10 tekens.", true); return; }
    ls.set("sync_pass", pass);
    if (pass !== oudPass) ls.set("gist_id", "");
    status("#app-form-status", "Opgeslagen op dit toestel.");
    if (ls.get("av_key")) KOERS.fetch(true);
    sync();
  }));
  document.querySelectorAll("#app-sync-nu").forEach((b) => b.addEventListener("click", sync));
  document.querySelectorAll("#app-koers-nu").forEach((b) => b.addEventListener("click", () => KOERS.fetch(true)));
  document.querySelectorAll("#app-bijwerken").forEach((b) => b.addEventListener("click", async () => {
    status("#app-versie-status", "Bijwerken…");
    try {
      if ("serviceWorker" in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) if (k.startsWith("financien-")) await caches.delete(k);
    } catch (e) {}
    location.reload();
  }));

  // ---------- side menu: upload + settings ----------
  const menu = $("#app-menu");
  if (menu) {
    const slot = $("#app-menu-upload"), upload = $("#afschrift-toevoegen");
    if (slot && upload) slot.append(upload);
    const knop = document.createElement("button");
    knop.type = "button"; knop.className = "app-menu-knop"; knop.id = "app-menu-open"; knop.setAttribute("aria-haspopup", "dialog"); knop.setAttribute("aria-label", "Menu en instellingen");
    knop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
    ($("#dash-root") || document.body).append(knop);
    const open = () => { try { menu.showModal(); } catch (e) { menu.setAttribute("open", ""); } };
    const dicht = () => { menu.classList.add("app-drawer-weg"); setTimeout(() => { menu.classList.remove("app-drawer-weg"); if (menu.open) menu.close(); }, 180); };
    knop.addEventListener("click", open);
    $("#app-menu-sluit") && $("#app-menu-sluit").addEventListener("click", dicht);
    menu.addEventListener("click", (ev) => { if (ev.target === menu) dicht(); });
    menu.addEventListener("cancel", (ev) => { ev.preventDefault(); dicht(); });
    // after picking a file, close the menu so the result is visible
    document.querySelectorAll("#csv-input").forEach((i) => i.addEventListener("change", () => setTimeout(dicht, 300)));
  }

  // ---------- tabs: start a newly opened tab at the top ----------
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "instant" })));

  // ---------- theme ----------
  function zetThema(t) {
    document.documentElement.dataset.theme = t;
    const donker = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", donker ? "#1d1c1a" : "#faf9f5"));
  }
  document.querySelectorAll("#app-thema").forEach((sel) => {
    sel.value = ls.get("thema") || "light";
    sel.addEventListener("change", () => { ls.set("thema", sel.value); zetThema(sel.value); });
  });
  zetThema(ls.get("thema") || "light");
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => zetThema(ls.get("thema") || "light"));

  // ---------- backup ----------
  // The backup is encrypted with the sync password whenever one is set; without one it stays readable (and says so).
  document.querySelectorAll("#app-export").forEach((b) => b.addEventListener("click", async () => {
    const inhoud = { app: "huishoudfinancien", v: 1, at: Date.now(), docs: Object.fromEntries(STORE.all()) };
    const pass = ls.get("sync_pass");
    let tekst, versl = false;
    try {
      if (pass) { tekst = JSON.stringify({ ...(await versleutel(inhoud, pass)), soort: "backup" }); versl = true; }
      else tekst = JSON.stringify(inhoud);
    } catch (e) { status("#app-backup-status", "Back-up niet gemaakt: " + ((e && e.message) || e), true); return; }
    const blob = new Blob([tekst], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `huishoudfinancien-backup-${new Date().toISOString().slice(0, 10)}${versl ? "-versleuteld" : ""}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status("#app-backup-status", versl ? "Versleutelde back-up gemaakt. Terugzetten kan alleen met je sync-wachtwoord." : "Back-up gemaakt, maar NIET versleuteld (er is geen sync-wachtwoord ingesteld). Bewaar hem op een veilige plek of stel eerst een sync-wachtwoord in.", !versl);
  }));
  document.querySelectorAll("#app-import").forEach((inp) => inp.addEventListener("change", async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try {
      let j = JSON.parse(await f.text());
      if (j && j.app === "huishoudfinancien" && j.ct && j.salt) {
        let pass = ls.get("sync_pass"), open = null;
        if (pass) { try { open = await ontsleutel(j, pass); } catch (e) {} }
        if (!open) { pass = prompt("Deze back-up is versleuteld. Vul het sync-wachtwoord in waarmee hij is gemaakt:") || ""; if (!pass) throw new Error("Geen wachtwoord ingevuld."); open = await ontsleutel(j, pass); }
        j = open;
      }
      if (!j || j.app !== "huishoudfinancien" || !j.docs) throw new Error("Dit is geen back-up van deze app.");
      const n = await STORE.mergeIn(j.docs);
      status("#app-backup-status", `Back-up ingelezen: ${n} onderdelen toegevoegd of bijgewerkt.`);
      APP.syncSoon();
    } catch (e) { status("#app-backup-status", "Niet ingelezen: " + ((e && e.message) || e), true); }
    inp.value = "";
  }));

  // ---------- lifecycle ----------
  const start = () => { vulForm(); toonKoppelStatus(); sync(); };
  if (window.STORE && STORE.ready) start(); else document.addEventListener("app-ready", start, { once: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
  window.addEventListener("online", sync);
  window.addEventListener("focus", () => sync());
  setInterval(() => { if (document.visibilityState === "visible") sync(); }, 60e3);

  if ("serviceWorker" in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let herladen = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !herladen) { herladen = true; location.reload(); } });
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").then((reg) => {
        reg.addEventListener("updatefound", () => { if (hadController) status("#app-update", "Nieuwe versie wordt geladen…"); });
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }
})();
