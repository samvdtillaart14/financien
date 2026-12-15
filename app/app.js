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
    status("#app-t212-status", `Laatste stand: ${new Date(box.at).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" })}.`);
    return new Date(box.at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function toonKoppelStatus() {
    const doc = koppelDoc();
    status("#app-t212-status", !doc ? "Nog niet gekoppeld." : doc.laatst ? `Laatste stand: ${new Date(doc.laatst).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" })}.` : "Gekoppeld, nog geen stand ontvangen.");
  }
  async function toonKoppelcode(nieuw) {
    try {
      if (!syncAan()) throw new Error("Zet eerst sync aan (GitHub-token en sync-wachtwoord) en synchroniseer één keer.");
      if (!ls.get("gist_id")) await sync();
      let doc = koppelDoc();
      if (!doc || nieuw) doc = await maakKoppeling();
      const veld = $("#app-t212-veld"); veld.value = koppelcode(doc); veld.hidden = false;
      $("#app-t212-kopie").hidden = false; $("#app-t212-nieuw").hidden = false;
      status("#app-t212-status", nieuw ? "Nieuwe code gemaakt. Zet hem in GitHub als T212_KOPPELCODE." : "Zet deze code in GitHub als T212_KOPPELCODE.");
      APP.syncSoon();
    } catch (e) { status("#app-t212-status", (e && e.message) || String(e), true); }
  }
  document.querySelectorAll("#app-t212-code").forEach((b) => b.addEventListener("click", () => toonKoppelcode(false)));
  document.querySelectorAll("#app-t212-nieuw").forEach((b) => b.addEventListener("click", () => { if (confirm("Nieuwe koppelcode maken? De GitHub-taak werkt dan pas weer als je de nieuwe code bij T212_KOPPELCODE zet.")) toonKoppelcode(true); }));
  document.querySelectorAll("#app-t212-kopie").forEach((b) => b.addEventListener("click", async () => {
    const v = $("#app-t212-veld").value;
    try { await navigator.clipboard.writeText(v); status("#app-t212-status", "Gekopieerd."); } catch (e) { $("#app-t212-veld").select(); status("#app-t212-status", "Kopiëren lukte niet; de code is geselecteerd."); }
  }));

  // ---------- Rabobank via Enable Banking (GitHub task "Rabobank" in sync-taken) ----------
  // The task only gets the same public key as Trading 212; the transactions it leaves in the Gist can only be read here.
  const RABO = { data: "rabobank.enc.json", status: "rabobank-status.json", koppel: "rabobank-koppel.enc.json" };
  const RABO_DOC = "data/users/me/fin/sleutels/rabobank";
  const EIGENAAR = /\.github\.io$/.test(location.hostname) ? location.hostname.split(".")[0] : "samvdtillaart14";
  const TAKEN = EIGENAAR + "/sync-taken";
  const raboDoc = () => { const r = STORE.get(RABO_DOC); return r && !r.deleted ? r.data : {}; };
  const kort = (t) => new Date(t).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  async function startTaak(inputs, taak = "rabobank.yml") {
    if (!ls.get("gh_token")) throw new Error("Vul eerst je GitHub-token in.");
    const r = await fetch(`https://api.github.com/repos/${TAKEN}/actions/workflows/${taak}/dispatches`, {
      method: "POST", cache: "no-store",
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + ls.get("gh_token"), "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs })
    });
    if (r.status === 401) throw new Error("GitHub-token ongeldig of verlopen.");
    if (r.status === 403 || r.status === 404) throw new Error("Je GitHub-token mag de taak niet starten. Geef het toegang tot sync-taken met Actions: Read and write.");
    if (!r.ok) throw new Error("GitHub antwoordde " + r.status + " bij het starten van de taak.");
  }
  let raboLaatst = null; // last status file seen
  function toonRabo(st) {
    if (st) raboLaatst = st;
    st = raboLaatst;
    const el = $("#app-rabo-status"); if (!el) return;
    if (!st) { status("#app-rabo-status", "Niet gekoppeld."); return; }
    const dagen = st.geldig_tot ? Math.floor((new Date(st.geldig_tot) - Date.now()) / 864e5) : null;
    const geldig = dagen == null ? "" : dagen < 0 ? " · koppeling verlopen" : ` · geldig nog ${dagen} d`;
    if (st.status === "ok") status("#app-rabo-status", `✓ ${kort(st.laatst || st.at)}${geldig}`, dagen != null && dagen < 14);
    else if (st.status === "koppelen") status("#app-rabo-status", Date.now() - st.at > 10 * 60e3 ? "Koppelen niet afgerond. Tik op Nu ophalen, of op Koppelen als dat niet werkt." : "Wacht op bevestiging in de Rabo-app…", Date.now() - st.at > 10 * 60e3);
    else if (st.status === "wacht") status("#app-rabo-status", `⏳ ${st.melding}${geldig}`);
    else status("#app-rabo-status", st.melding || "Niet gekoppeld.", st.status !== "los");
  }
  async function leesRaboStatus(g) { try { return await leesGist(g, RABO.status); } catch (e) { return null; } }
  // Takes over the transactions from the task's latest drop (if newer than the last one taken over).
  async function neemRaboOver(g) {
    toonRabo(await leesRaboStatus(g));
    if (!g.files || !g.files[RABO.data]) return null;
    const doc = koppelDoc(); if (!doc) return null;
    const box = await leesGist(g, RABO.data);
    if (!box || !(box.at > (raboDoc().laatst || 0))) return null;
    const d = await ontsleutelT212(box, doc);
    if (!d || d.soort !== "rabobank" || !Array.isArray(d.tx)) throw new Error("Onbekend formaat van de Rabobank-gegevens.");
    const tekst = (v, n) => String(v == null ? "" : v).slice(0, n);
    // Older drops gave every booking a balance of 0 when the bank sent none: ignore those
    const geenSaldo = d.tx.length > 1 && d.tx.every((t) => t.s === 0);
    const tx = d.tx.filter((t) => t && /^\d{4}-\d{2}-\d{2}$/.test(t.d) && typeof t.b === "number" && isFinite(t.b)).map((t) => {
      const o = { d: t.d, b: Math.round(t.b * 100) / 100, n: tekst(t.n, 80), o: tekst(t.o, 160), a: tekst(t.a, 40).toUpperCase(), src: "api" };
      if (t.v) o.v = tekst(t.v, 40);
      if (t.t) o.t = tekst(t.t, 40).toUpperCase();
      if (typeof t.s === "number" && isFinite(t.s) && !geenSaldo) o.s = Math.round(t.s * 100) / 100;
      if (t.c) o.c = tekst(t.c, 4).toLowerCase();
      return o;
    });
    if (!window.FINIMPORT) throw new Error("Het dashboard is nog niet geladen.");
    const r = tx.length ? await FINIMPORT.voegToe(tx) : { added: 0 };
    await STORE.write(RABO_DOC, { laatst: box.at, rekeningen: JSON.stringify((d.rekeningen || []).map((k) => ({ iban: tekst(k.iban, 40), naam: tekst(k.naam, 60), saldo: typeof k.saldo === "number" ? k.saldo : null, datum: tekst(k.saldo_datum, 10) }))) });
    return r.added;
  }
  async function wachtOp(test, sec) {
    for (let t = 0; t < sec; t += 5) {
      await new Promise((ok) => setTimeout(ok, 5000));
      try { const g = await vindGist(); const v = g && (await test(g)); if (v) return v; } catch (e) {}
    }
    return null;
  }
  async function raboKoppelen() {
    try {
      if (!syncAan()) throw new Error("Zet eerst sync aan.");
      if (!koppelDoc()) throw new Error("Maak eerst de koppelcode bij Trading 212 en zet die in GitHub (T212_KOPPELCODE).");
      const state = "rabo-" + b64u(crypto.getRandomValues(new Uint8Array(18)));
      ls.set("rabo_state", state);
      status("#app-rabo-status", "Koppeling voorbereiden…");
      await startTaak({ actie: "koppelen", state });
      const url = await wachtOp(async (g) => {
        const box = await leesGist(g, RABO.koppel); if (!box) return null;
        const k = await ontsleutelT212(box, koppelDoc());
        return k && k.state === state && /^https:\/\//.test(k.url) ? k.url : null;
      }, 150);
      if (!url) throw new Error("De taak gaf geen koppellink. Kijk in GitHub bij sync-taken → Actions → Rabobank.");
      location.href = url;
    } catch (e) { status("#app-rabo-status", (e && e.message) || String(e), true); }
  }
  async function raboAfronden(code) {
    const t0 = Date.now();
    try {
      status("#app-rabo-status", "Koppeling afronden en ophalen… (± 1 min)");
      await startTaak({ actie: "afronden", code });
      const st = await wachtOp(async (g) => { const s = await leesRaboStatus(g); return s && s.at > t0 && s.status !== "koppelen" ? s : null; }, 180);
      if (!st) throw new Error("Nog geen antwoord van de taak. Kijk zo nog eens.");
      toonRabo(st);
      ls.set("rabo_state", "");
      sync();
    } catch (e) { status("#app-rabo-status", (e && e.message) || String(e), true); }
  }
  async function raboNu(stil) {
    const t0 = Date.now();
    try {
      if (!stil) status("#app-rabo-status", "Ophalen… (± 1 min)");
      ls.set("rabo_auto", String(t0));
      await startTaak({ actie: "ophalen" });
      const st = await wachtOp(async (g) => { const s = await leesRaboStatus(g); return s && s.at > t0 ? s : null; }, 180);
      if (st) { toonRabo(st); sync(); } else if (!stil) status("#app-rabo-status", "Nog geen antwoord van de taak. Kijk zo nog eens.", true);
    } catch (e) { if (!stil) status("#app-rabo-status", (e && e.message) || String(e), true); }
  }
  // On start: fetch again if the last fetch is more than 6 hours old (banks allow about 4 a day without you present)
  function raboAutomatisch() {
    const st = raboLaatst;
    if (!st || !["ok", "wacht", "koppelen"].includes(st.status) || (st.geldig_tot && new Date(st.geldig_tot) < new Date())) return;
    const zes = 6 * 3600e3;
    if (Date.now() - (st.laatst || 0) < zes || Date.now() - (Number(ls.get("rabo_auto")) || 0) < zes) return;
    raboNu(true);
  }
  // Pull to refresh: start both GitHub tasks now and take over their results as soon as they are in the Gist.
  // Trading 212 at most every 2 minutes; Rabobank at most once an hour (the bank allows about 4 fetches a day).
  async function haalAllesOp() {
    if (!syncAan() || !navigator.onLine) return;
    const t0 = Date.now(), wacht = [];
    if (koppelDoc() && t0 - (Number(ls.get("t212_trek")) || 0) > 120e3) {
      ls.set("t212_trek", String(t0));
      try { await startTaak({}, "bijwerken.yml"); wacht.push(async (g) => { const b = await leesGist(g, T212_FILE); return b && b.at > t0; }); } catch (e) {}
    }
    const st = raboLaatst;
    if (st && ["ok", "wacht", "koppelen"].includes(st.status) && !(st.geldig_tot && new Date(st.geldig_tot) < new Date()) && t0 - (Number(ls.get("rabo_auto")) || 0) > 3600e3) {
      ls.set("rabo_auto", String(t0));
      try { await startTaak({ actie: "ophalen" }); wacht.push(async (g) => { const s = await leesRaboStatus(g); return s && s.at > t0; }); } catch (e) {}
    }
    if (!wacht.length) return;
    const klaar = new Set();
    wachtOp(async (g) => { for (let i = 0; i < wacht.length; i++) if (!klaar.has(i) && (await wacht[i](g))) { klaar.add(i); sync(); } return klaar.size === wacht.length; }, 180);
  }

  // Return from the Rabobank: ...?code=...&state=rabo-...
  function terugVanBank() {
    const q = new URLSearchParams(location.search);
    const state = q.get("state") || "";
    if (!state.startsWith("rabo-")) return;
    history.replaceState(null, "", location.pathname);
    const code = q.get("code"), fout = q.get("error_description") || q.get("error");
    const meld = (t, bad) => { const go = () => { status("#app-rabo-status", t, bad); window.MENU && MENU.open("rabobank"); }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); };
    if (fout || !code) return meld("Koppelen afgebroken" + (fout ? ": " + fout : "."), true);
    if (!syncAan()) {
      // Landed in a browser without your settings (iPhone: Safari instead of the app): hand the code over by hand
      const go = () => { const v = $("#app-rabo-code"); if (v) { v.value = code; $("#app-rabo-code-rij").hidden = false; } };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
      return meld("Kopieer deze code en plak hem in de app op je beginscherm: Menu → Meer instellingen → Rabobank → Code.");
    }
    const eigen = ls.get("rabo_state");
    if (eigen !== state) return meld("Deze link hoort niet bij een koppeling die je op dit toestel bent gestart.", true);
    const go = () => raboAfronden(code);
    if (window.STORE && STORE.ready) go(); else document.addEventListener("app-ready", go, { once: true });
    meld("Koppeling afronden…");
  }
  document.querySelectorAll("#app-rabo-koppel").forEach((b) => b.addEventListener("click", raboKoppelen));
  document.querySelectorAll("#app-rabo-nu").forEach((b) => b.addEventListener("click", () => raboNu(false)));
  document.querySelectorAll("#app-rabo-plak").forEach((b) => b.addEventListener("click", () => { const r = $("#app-rabo-code-rij"); r.hidden = !r.hidden; }));
  document.querySelectorAll("#app-rabo-afronden").forEach((b) => b.addEventListener("click", () => {
    const v = ($("#app-rabo-code").value || "").trim();
    if (!v) return status("#app-rabo-status", "Plak eerst de code.", true);
    if (!syncAan()) return status("#app-rabo-status", "Plak de code in de app op je beginscherm, niet hier.", true);
    $("#app-rabo-code").value = ""; $("#app-rabo-code-rij").hidden = true;
    raboAfronden(v);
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
      status("#app-pw-status", "Gewijzigd. Vul het nieuwe wachtwoord ook op je andere toestel in.");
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
      let t212 = null, rabo = null;
      try { if (g) t212 = await neemT212Over(g); } catch (e) { status("#app-t212-status", "Trading 212-stand niet ingelezen: " + ((e && e.message) || e), true); }
      try { if (g) rabo = await neemRaboOver(g); } catch (e) { status("#app-rabo-status", "Rabobank niet ingelezen: " + ((e && e.message) || e), true); }
      const lokaal = Object.fromEntries(STORE.all());
      const nieuwer = Object.entries(lokaal).some(([p, r]) => !remote[p] || (r.at || 0) > (remote[p].at || 0));
      if (nieuwer || !g) await schrijfGist(g, lokaal, pass);
      ls.set("sync_at", String(Date.now()));
      status("#app-sync-status", `Gesynchroniseerd om ${new Date().toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}` + (binnen ? ` · ${binnen} onderdelen bijgewerkt van je andere toestel` : "") + (t212 ? ` · Trading 212-stand van ${t212} ingelezen` : "") + (rabo ? ` · ${rabo} Rabobank-transacties` : ""));
    } catch (e) {
      status("#app-sync-status", "Sync mislukt: " + ((e && e.message) || e), true);
    } finally {
      bezig = false;
      if (opnieuw) { opnieuw = false; setTimeout(sync, 500); }
    }
  }
  function zetSyncStatus() {
    const t = ls.get("sync_at");
    status("#app-sync-status", syncAan() ? (t ? "Laatst gesynchroniseerd: " + new Date(+t).toLocaleString("nl-NL") : "Sync staat aan.") : "Sync staat uit.");
  }
  window.APP = { syncSoon() { if (!syncAan()) return; clearTimeout(timer); timer = setTimeout(sync, 2500); }, sync };

  // ---------- settings form ----------
  function vulForm() {
    const f = $("#app-form"); if (!f) return;
    $("#app-av").value = ls.get("av_key");
    f.querySelector("#app-gh").value = ls.get("gh_token");
    f.querySelector("#app-pass").value = ls.get("sync_pass");
    zetSyncStatus();
  }
  document.querySelectorAll("#app-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const oudPass = ls.get("sync_pass");
    ls.set("gh_token", f.querySelector("#app-gh").value.trim());
    const pass = f.querySelector("#app-pass").value;
    if (pass && pass.length < 10) { status("#app-form-status", "Kies een sync-wachtwoord van minstens 10 tekens.", true); return; }
    ls.set("sync_pass", pass);
    if (pass !== oudPass) ls.set("gist_id", "");
    status("#app-form-status", "Opgeslagen op dit toestel.");
    sync();
  }));
  document.querySelectorAll("#app-av").forEach((i) => i.addEventListener("change", () => { ls.set("av_key", i.value.trim()); if (ls.get("av_key")) KOERS.fetch(true); }));
  document.querySelectorAll("#app-sync-nu").forEach((b) => b.addEventListener("click", sync));
  document.querySelectorAll("#app-koers-nu").forEach((b) => b.addEventListener("click", () => KOERS.fetch(true)));
  // Version shown in the menu comes from sw.js (VERSION = "YYYY-MM-DD HH:MM"), so it always matches the loaded app
  async function toonVersie() {
    const el = $("#app-versie-tekst"); if (!el) return;
    try {
      const v = ((await (await fetch("sw.js", { cache: "no-store" })).text()).match(/VERSION = "([^"]+)"/) || [])[1];
      const m = v && v.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
      el.textContent = "Versie " + (m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).toLocaleString("nl-NL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : v || "onbekend");
    } catch (e) { el.textContent = "Versie onbekend"; }
  }
  toonVersie();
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
    menu.addEventListener("cancel", (ev) => { ev.preventDefault(); if (huidig) toonPagina(null); else dicht(); });
    // Pages: the menu is a short list; each item opens its own page with a back arrow.
    // Items that are set up once (sync, banks, widget, back-up) sit under "Meer instellingen", folded away.
    const ICO = {
      upload: "M12 16V4M7 9l5-5 5 5M4 20h16", card: "M3 6h18v12H3zM3 10h18", lock: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
      sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
      refresh: "M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5", cloud: "M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z", key: "M14 10a4 4 0 1 0-1.2 2.8L21 21M17 17l2-2",
      trend: "M3 17l6-6 4 4 8-8M15 7h6v6", bank: "M3 21h18M5 10v8M9 10v8M15 10v8M19 10v8M12 3l9 5H3z", phone: "M7 2h10v20H7zM11 18h2", save: "M5 3h11l3 3v15H5zM8 3v6h8M8 21v-7h8v7",
      meer: "M5 12h.01M12 12h.01M19 12h.01", terug: "M15 18l-6-6 6-6", pijl: "M9 18l6-6-6-6"
    };
    const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[n] || ICO.meer}"/></svg>`;
    const nav = $("#app-nav"), paginas = [...menu.querySelectorAll(".app-pagina")], kop = menu.querySelector(".app-drawer-kop b");
    let huidig = null, meerOpen = false;
    const rij = (pg) => { const b = document.createElement("button"); b.type = "button"; b.className = "app-nav-rij"; b.innerHTML = svg(pg.dataset.icoon) + '<span></span>' + svg("pijl"); b.querySelector("span").textContent = pg.dataset.titel; b.addEventListener("click", () => toonPagina(pg.id.slice(3))); return b; };
    function bouwNav() {
      nav.replaceChildren(...paginas.filter((p) => p.dataset.groep === "hoofd").map(rij));
      const m = document.createElement("button"); m.type = "button"; m.className = "app-nav-rij app-nav-meer"; m.setAttribute("aria-expanded", String(meerOpen));
      m.innerHTML = svg("meer") + "<span>Meer instellingen</span>" + svg("pijl");
      m.addEventListener("click", () => { meerOpen = !meerOpen; bouwNav(); });
      nav.append(m);
      if (meerOpen) nav.append(...paginas.filter((p) => p.dataset.groep === "meer").map(rij));
    }
    function toonPagina(id) {
      huidig = id;
      const pg = id && $("#pg-" + id);
      for (const p of paginas) p.hidden = p !== pg;
      nav.hidden = !!pg;
      kop.replaceChildren();
      if (pg) {
        const t = document.createElement("button"); t.type = "button"; t.className = "app-nav-terug"; t.setAttribute("aria-label", "Terug"); t.innerHTML = svg("terug");
        t.addEventListener("click", () => toonPagina(null));
        kop.append(t, document.createTextNode(pg.dataset.titel));
        if (pg.dataset.groep === "meer") meerOpen = true;
      } else { kop.textContent = "Menu"; bouwNav(); }
      menu.querySelector(".app-drawer-body").scrollTop = 0;
    }
    menu.addEventListener("close", () => toonPagina(null));
    toonPagina(null);
    window.MENU = { open(id) { const go = () => { if (!menu.open) open(); toonPagina(id || null); }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); } };
    // after picking a file, close the menu so the result is visible
    document.querySelectorAll("#csv-input").forEach((i) => i.addEventListener("change", () => setTimeout(dicht, 300)));
  }

  // ---------- tabs: start a newly opened tab at the top ----------
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "instant" })));

  // ---------- theme ----------
  function zetThema(t) {
    document.documentElement.dataset.theme = t;
    const donker = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", t === "blauw" ? "#1B3596" : donker ? "#1d1c1a" : "#faf9f5"));
  }
  document.querySelectorAll("#app-thema").forEach((sel) => {
    sel.value = ls.get("thema") || "blauw";
    sel.addEventListener("change", () => { ls.set("thema", sel.value); zetThema(sel.value); });
  });
  zetThema(ls.get("thema") || "blauw");
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => zetThema(ls.get("thema") || "blauw"));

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
    status("#app-backup-status", versl ? "Versleutelde back-up gemaakt." : "Back-up NIET versleuteld: stel eerst een sync-wachtwoord in.", !versl);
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
  // ---------- pull down at the top of the page to refresh ----------
  (function trekOmTeVernieuwen() {
    const DREMPEL = 70, MAX = 110;
    const ind = document.createElement("div");
    ind.className = "app-ptr"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
    document.body.append(ind);
    let sy = 0, sx = 0, actief = false, richting = null, afstand = 0, bezigMetVernieuwen = false;
    const zet = (d, klaar) => {
      ind.style.transform = `translate(-50%, ${Math.min(d, MAX) - 48}px) rotate(${d * 3}deg)`;
      ind.style.opacity = String(Math.min(d / DREMPEL, 1));
      ind.classList.toggle("app-ptr-klaar", !!klaar);
    };
    const terug = () => { ind.classList.add("app-ptr-terug"); zet(0); setTimeout(() => ind.classList.remove("app-ptr-terug", "app-ptr-draait"), 250); };
    document.addEventListener("touchstart", (e) => {
      actief = false;
      if (bezigMetVernieuwen || e.touches.length !== 1 || window.scrollY > 0) return;
      if (e.target.closest("input, textarea, select, dialog, .app-drawer, #app-lock") || document.querySelector("dialog[open]") || document.documentElement.classList.contains("app-locked")) return;
      sy = e.touches[0].clientY; sx = e.touches[0].clientX; actief = true; richting = null; afstand = 0;
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (!actief) return;
      const dy = e.touches[0].clientY - sy, dx = e.touches[0].clientX - sx;
      if (!richting) { if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return; richting = dy > 0 && dy > Math.abs(dx) * 1.3 ? "omlaag" : "anders"; }
      if (richting !== "omlaag" || window.scrollY > 0) { if (afstand) { afstand = 0; terug(); } return; }
      afstand = Math.max(0, dy * 0.5);
      ind.classList.remove("app-ptr-terug");
      zet(afstand, afstand >= DREMPEL);
    }, { passive: true });
    document.addEventListener("touchend", async () => {
      if (!actief) return; actief = false;
      if (richting !== "omlaag" || afstand < DREMPEL) { if (afstand) terug(); afstand = 0; return; }
      afstand = 0; bezigMetVernieuwen = true;
      ind.classList.add("app-ptr-draait"); zet(DREMPEL, true);
      try {
        await Promise.all([sync().then(haalAllesOp), new Promise((ok) => setTimeout(ok, 600))]);
        if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
      } finally { bezigMetVernieuwen = false; terug(); }
    }, { passive: true });
  })();

  // ---------- Claude widget: pair it (the link from the widget carries only its PUBLIC key) ----------
  // widget-koppeling.json in the Gist holds the widget's public keys, the widget's own Gist and hashes of your
  // accounts. The Rabobank task encrypts the balance and the last 5 expenses for each key; only the widget can read it.
  const hash16 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s))))).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
  const WCODE = /([A-Za-z0-9_-]{43})(?:&gist=|\.)([0-9a-f]{20,40})/;   // full link or short code "<key>.<gist>"
  async function widgetKoppelen(pubW, gistW) {
    const meld = (tekst, bad) => { status("#app-update", tekst, bad); status("#app-widget-status", tekst, bad); };
    try {
      if (!syncAan()) throw new Error("Zet eerst sync aan in het menu, en koppel de widget daarna opnieuw.");
      const rek = window.FINIMPORT && FINIMPORT.widgetRekeningen();
      if (!rek) throw new Error("Je gegevens zijn nog niet geladen. Probeer het zo nog eens.");
      const g = await vindGist(); if (!g) throw new Error("Geen Gist gevonden. Synchroniseer eerst één keer.");
      const oud = (await leesGist(g, "widget-koppeling.json").catch(() => null)) || {};
      const pubs = [...(Array.isArray(oud.pubs) ? oud.pubs : []).filter((p) => p !== pubW), pubW].slice(-4);
      const k = { v: 1, at: Date.now(), gist: gistW, pubs, betaal: rek.betaal ? await hash16(rek.betaal) : "", eigen: await Promise.all(rek.eigen.map(hash16)) };
      await gh("/gists/" + g.id, { method: "PATCH", body: JSON.stringify({ files: { "widget-koppeling.json": { content: JSON.stringify(k) } } }) });
      try { await startTaak({ actie: "ophalen" }); ls.set("rabo_auto", String(Date.now())); } catch (e) {}
      meld("Widget gekoppeld. Over ± 1 minuut staan je saldo en uitgaven in de widget.");
    } catch (e) { meld("Widget niet gekoppeld: " + ((e && e.message) || e), true); }
  }
  const naDom = (go) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go());
  function widgetLink() {
    const m = (location.hash.startsWith("#widget=") ? location.hash : window.__widgetLink || "").match(/^#widget=([A-Za-z0-9_-]{43})&gist=([0-9a-f]{20,40})$/);
    window.__widgetLink = "";
    if (!m) return;
    history.replaceState(null, "", location.pathname);
    if (!syncAan()) {
      // iPhone opens the widget's link in Safari, not in the app on your Home Screen: hand the code over by hand
      return naDom(() => {
        $("#app-widget-code").value = m[1] + "." + m[2];
        $("#app-widget-kopie").hidden = false; $("#app-widget-plak").hidden = true; $("#app-widget-ok").hidden = true;
        status("#app-widget-status", "Kopieer deze code. Open de app op je beginscherm: Menu → Meer instellingen → Claude-widget → Plakken → Koppelen.");
        window.MENU && MENU.open("widget");
        setTimeout(() => $("#app-widget-rij").scrollIntoView({ block: "center" }), 50);
      });
    }
    const go = () => widgetKoppelen(m[1], m[2]);
    // wait until the dashboard has its data
    const wacht = () => (window.FINIMPORT && FINIMPORT.widgetRekeningen() ? go() : setTimeout(wacht, 500));
    if (window.STORE && STORE.ready) wacht(); else document.addEventListener("app-ready", wacht, { once: true });
  }
  document.querySelectorAll("#app-widget-kopie").forEach((b) => b.addEventListener("click", async () => {
    const v = $("#app-widget-code");
    try { await navigator.clipboard.writeText(v.value); } catch (e) { v.select(); document.execCommand("copy"); }
    status("#app-widget-status", "Gekopieerd. Open nu de app op je beginscherm: Menu → Meer instellingen → Claude-widget → Plakken → Koppelen.");
  }));
  document.querySelectorAll("#app-widget-plak").forEach((b) => b.addEventListener("click", async () => {
    try { $("#app-widget-code").value = (await navigator.clipboard.readText()).trim(); }
    catch (e) { status("#app-widget-status", "Plakken lukt niet: houd het veld ingedrukt en kies Plak.", true); }
  }));
  document.querySelectorAll("#app-widget-ok").forEach((b) => b.addEventListener("click", () => {
    const m = ($("#app-widget-code").value || "").match(WCODE);
    if (!m) return status("#app-widget-status", "Geen geldige widgetcode. Tik in de widget op Koppel en kopieer de code.", true);
    if (!syncAan()) return status("#app-widget-status", "Plak de code in de app op je beginscherm, niet hier.", true);
    $("#app-widget-code").value = "";
    status("#app-widget-status", "Koppelen…");
    widgetKoppelen(m[1], m[2]);
  }));
  widgetLink();
  window.addEventListener("hashchange", widgetLink);   // the app was already open

  terugVanBank();
  const start = () => { vulForm(); toonKoppelStatus(); toonRabo(); sync().then(raboAutomatisch); };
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
