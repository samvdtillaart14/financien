/* Dashboard: calculations and drawing (was inline in index.html). */
(function () {
  const NL = d3.formatLocale({ decimal: ",", thousands: ".", grouping: [3], currency: ["€ ", ""] });
  const eur = NL.format("$,.0f");
  const eur2 = NL.format("$,.2f");
  const pct = NL.format(".1%");
  const tf = d3.timeFormatLocale({
    dateTime: "%A %e %B %Y %X", date: "%d-%m-%Y", time: "%H:%M:%S", periods: ["", ""],
    days: ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"],
    shortDays: ["zo", "ma", "di", "wo", "do", "vr", "za"],
    months: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
    shortMonths: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"]
  });
  const parseM = d3.utcParse("%Y-%m");
  const parseD = d3.utcParse("%Y-%m-%d");
  const mName = (k) => tf.utcFormat("%B")(parseM(k));
  const mLong = (k) => tf.utcFormat("%B %Y")(parseM(k));
  const mShort = (k) => tf.utcFormat("%b")(parseM(k));
  const mShortY = (k) => tf.utcFormat("%b ’%y")(parseM(k));
  const dShort = (k) => tf.utcFormat("%e %b")(parseD(k)).trim();
  const signed = (v, f = eur) => (v > 0 ? "+" : v < 0 ? "−" : "±") + f(Math.abs(v));
  const FIN = (window.FIN = window.FIN || { upload: null, save: null });

  document.querySelectorAll("[data-swatch]").forEach((s) => { s.style.background = dash.colors[+s.dataset.swatch]; });

  // ---- Icons and monograms (line icons for categories, tinted initials for counterparties) ----
  const ICON_PATHS = {"landmark": "M3 21h18M5 10v8M9 10v8M15 10v8M19 10v8M12 3l9 5H3z", "cash": "M2 6h20v12H2zM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM6 12h.01M18 12h.01", "ticket": "M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10", "heart": "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z", "gift": "M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7c-2-4-6-4-6-1.5S9 7 12 7zM12 7c2-4 6-4 6-1.5S15 7 12 7z", "home": "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z", "repeat": "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3", "wallet": "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M17 14h.01", "glass": "M8 2h8l-1 9a3 3 0 0 1-6 0zM12 14v6M8 22h8", "users": "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", "phone": "M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2", "briefcase": "M3 8h18v12H3zM8 8V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3M3 13h18", "dumbbell": "M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12", "plane": "M22 2L11 13M22 2l-7 20-4-9-9-4z", "key": "M14 10a4 4 0 1 0-3.2 3.9L4 21v-3h3v-3h3", "scissors": "M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8.5 7.5L20 18M8.5 16.5L20 6", "fork": "M7 2v9a2 2 0 0 0 2 2v9M11 2v7M3 2v7a4 4 0 0 0 4 4M18 2c-2 2-2 6 0 8v12", "dots": "M5 12h.01M12 12h.01M19 12h.01", "car": "M5 17v2M19 17v2M3 17h18v-4l-2-6H5l-2 6zM7 13h.01M17 13h.01", "bag": "M6 7h12l1 14H5zM9 7a3 3 0 0 1 6 0", "cart": "M3 4h2l2.4 11h11l2-8H6.2M9 20h.01M18 20h.01", "swap": "M7 7h13l-4-4M17 17H4l4 4", "bolt": "M13 2L4 14h7l-1 8 9-12h-7z", "book": "M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z", "shield": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "cpu": "M7 7h10v10H7zM10 2v3M14 2v3M10 19v3M14 19v3M2 10h3M2 14h3M19 10h3M19 14h3", "trend": "M3 17l6-6 4 4 8-8M15 7h6v6"};
  const CAT_ICON = {"Inkomen": "wallet", "Inkomen salaris": "briefcase", "Inkomen zakgeld": "gift", "Wonen": "home", "Kostgeld": "key", "Energie en water": "bolt", "Boodschappen": "cart", "Verzekeringen": "shield", "Zorg": "heart", "Kapper en verzorging": "scissors", "Telefoon en internet": "phone", "Abonnementen": "repeat", "Vervoer": "car", "Uit eten": "fork", "Uitgaan": "glass", "Sport": "dumbbell", "Vrije tijd": "ticket", "Vakantie en reizen": "plane", "Tikkie en betaalverzoeken": "users", "Winkelen": "bag", "Elektronica en hobby": "cpu", "Onderwijs": "book", "Belastingen": "landmark", "Contant geld": "cash", "Overig": "dots", "Sparen en beleggen": "trend", "Eigen rekening": "swap"};
  function icon(name) {
    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgEl.setAttribute("viewBox", "0 0 24 24"); svgEl.setAttribute("class", "fd-ico"); svgEl.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ICON_PATHS[name] || ICON_PATHS.dots); svgEl.append(path); return svgEl;
  }
  function catLabel(cat) { const s2 = document.createElement("span"); s2.className = "fd-cat"; s2.append(icon(CAT_ICON[cat] || "dots"), document.createTextNode(cat)); return s2; }
  function initialen(naam) {
    let n = String(naam || "").split(" · ")[0].replace(/\(.*?\)/g, " ");
    n = n.replace(/^(ccv|bck|sumup|zettle|sep|rap|goc|c&m|pay\.?nl|iz|nya|pin|ubr|ls)\b\*?\s*/i, "").replace(/\b(via|b\.?v\.?|n\.?v\.?|ltd|inc|gmbh|the|de|het|van|den|der)\b/gi, " ").replace(/[^A-Za-zÀ-ÿ0-9 ]+/g, " ").trim();
    const w = n.split(/\s+/).filter(Boolean);
    if (!w.length) return "?";
    return (w.length > 1 && !/^\d/.test(w[1]) ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
  }
  // Brand logos for subscriptions and investments (uploaded to this dashboard as small images)
  const LOGOS = [
    [/icloud/i, "logos/logo-icloud.png"],
    [/apple/i, "logos/logo-apple.png"],
    [/tesla/i, "logos/logo-tesla.png"],
    [/\bamd\b|advanced micro/i, "logos/logo-amd.svg"],
    [/palantir/i, "logos/logo-palantir.png"],
    [/crowdstrike/i, "logos/logo-crowdstrike.png"],
    [/sofi/i, "logos/logo-sofi.png"],
    [/asml/i, "logos/logo-asml.png"],
    [/vanguard/i, "logos/logo-vanguard.png"],
    [/invesco|eqqq/i, "logos/logo-invesco.png"],
    [/ishares/i, "logos/logo-ishares.png"],
    [/wisdomtree/i, "logos/logo-wisdomtree.png"],
    [/claude|anthropic/i, "logos/logo-claude.png"],
    [/disney/i, "logos/logo-disney.png"],
    [/odido/i, "logos/logo-odido.png"],
    [/50\+ ?mobiel|50plus/i, "logos/logo-50plus.png"],
    [/whoop/i, "logos/logo-whoop.png"],
    [/\bhbo\b/i, "logos/logo-hbo.svg"],
    [/playstation/i, "logos/logo-playstation.png"],
    [/lebara/i, "logos/logo-lebara.png"]
  ];
  function mono(naam) {
    const hit = LOGOS.find(([re]) => re.test(String(naam).split(" · ")[0]));
    if (hit) { const img = document.createElement("img"); img.className = "fd-logo"; img.src = hit[1]; img.alt = ""; img.width = 22; img.height = 22; img.loading = "lazy"; return img; }
    const m = document.createElement("span"); m.className = "fd-mono"; m.setAttribute("aria-hidden", "true");
    let h = 0; for (const ch of String(naam).split(" · ")[0].toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 360;
    m.style.setProperty("--h", String(h)); m.textContent = initialen(naam); return m;
  }
  function partyLabel(naam) { const s2 = document.createElement("span"); s2.className = "fd-party"; s2.append(mono(naam), document.createTextNode(naam)); return s2; }

  // ================= Calculations =================
  dash.calc("transacties", {
    title: "Transacties met categorie",
    description: "Alle ingelezen Rabobank-transacties, met een categorie op basis van tegenpartij en omschrijving, of jouw eigen aanpassing.",
    inputs: ["afschriften", "instellingen"],
    fn: (afschriften, instellingen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const cfg = (instellingen && instellingen[0]) || {};
      const regels = parse(cfg.regels) || {};
      const ibanRegels = parse(cfg.iban_regels) || [];
      const txRegels = parse(cfg.tx_regels) || [];
      const aliassen = parse(cfg.aliassen) || [];
      const all = [];
      for (const m of afschriften || []) for (const t of parse(m.tx) || []) all.push(t);
      const eigen = new Set(all.map((t) => t.a).filter(Boolean));
      const norm = (s) => (s || "").toLowerCase().replace(/\d+/g, " ").replace(/\b(b\.?v\.?|n\.?v\.?)(?=\s|$)/g, " ").replace(/[^a-zà-ÿ&+ ]+/g, " ").replace(/\s+/g, " ").trim();
      const R = [
        ["Contant geld", ["kosten geldautomaat"]],
        ["Uit eten", ["uber *eats", "uber eats"]],
        ["Vakantie en reizen", ["koersopslag", "cars on booking"]],
        ["Onderwijs", ["avans", "duo ", "hogeschool", "universiteit", "studielink", "collegegeld", "fontys", "tu/e", "tu eindhoven"]],
        ["Kapper en verzorging", ["kapper", "kapsalon", "barber", "hairmoments", "schoonheidssalon", "rituals", "drogist", "parfumerie", "holland barrett", "holland & barrett"]],
        ["Zorg", ["orthodont", "vision direct", "lenzen", "ggd", "infomedics", "geneesk", "opticien", "pearle", "specsavers", "hans anders", "zilveren kruis", "cz zorg", "cz groep", "vgz", "menzis", "dsw", "zorg en zekerheid", "apotheek", "tandarts", "fysio", "huisarts", "zorgverzeker"]],
        ["Wonen", ["hypotheek", " huur", "woningcorporatie", "woonstichting", "vve ", "vereniging van eigenaren", "woonbron", "ymere", "vestia", "havensteder", "portaal", "eigen haard"]],
        ["Energie en water", ["vattenfall", "eneco", "essent", "greenchoice", "budget energie", "energiedirect", "vandebron", "oxxio", "engie", "frank energie", "tibber", "vitens", "evides", "brabant water", "pwn", "dunea", "waternet", "wml", "oasen", "stedin", "liander", "enexis"]],
        ["Boodschappen", ["sligro", "makro", "bakkerij", "slagerij", "albert heijn", " ah ", "jumbo", "lidl", "aldi", " plus ", "dirk ", "dekamarkt", " coop", " spar ", "picnic", "vomar", "hoogvliet", "poiesz", "nettorama", "ekoplaza", "crisp", "flink"]],
        ["Telefoon en internet", ["kpn", "ziggo", "odido", "t-mobile", "vodafone", "simyo", "youfone", "tele2", "lebara", "delta fiber", "caiway", "budget mobiel", "hollandsnieuwe"]],
        ["Verzekeringen", ["verzeker", "centraal beheer", "interpolis", "fbto", "ohra", "nationale-nederlanden", "unive", "univé", "a.s.r", "aegon", "ditzo", "inshared", "allianz", "achmea"]],
        ["Abonnementen", ["whoop", "netflix", "spotify", "disney", "videoland", "hbo", "max.com", "viaplay", "apple.com", "itunes", "google play", "youtube", "microsoft", "xbox", "playstation", "nintendo", "adobe", "prime video", "amazon prime", "basic-fit", "basic fit", "sportcity", "anytime fitness", "patreon", "openai", "chatgpt", "anthropic", "dropbox", "icloud", "nrc", "volkskrant", "telegraaf", "dpg media", "storytel", "audible", "kindle"]],
        ["Vervoer", ["ns groep", "ns reizigers", "ov-chipkaart", "ovpay", "translink", "shell", " bp ", "esso", "tango", "tinq", "totalenergies", "total ", "tamoil", "argos", "texaco", "gulf", " avia", "q-park", "parkeer", "parkeren", "yellowbrick", "parkmobile", "easypark", "anwb", "rdw", "swapfiets", " uber ", " bolt", "greenwheels", " gvb", " ret ", " htm", "arriva", "connexxion", "qbuzz", "keolis", "kwik-fit", "garage", "autobedrijf"]],
        ["Sport", ["tennis", "toernooi", "sportverenig", "voetbal", "hockey", "padel", "playtomic", "lawn tenn", " ltc ", "golf", "rksv", "r k s v", "rkvv", "r k v v", "intersport", "asics", "xxl nutrition", "kantine", "tv de ", "t v de ", "t p v "]],
        ["Uitgaan", [" pub ", "tapperij", " bar ", "baromzet", "grand cafe", "proeflokaal", "kroeg", "club", "festival", "paaspop", "ticketswap", "ticketing", "ticketpoint", "eventbrite", "boxbal", "pinverh", "wintercafe", "wintercafé", "cafe ", "café "]],
        ["Uit eten", ["uber *eats", "lunchroom", "pizza", "sodexo", " food", "grill", "eetcafe", "cafetaria", "shoarma", "doner", "döner", "friet", "snack", "bakker", "ramen", "wok", "thuisbezorgd", "uber eats", "deliveroo", "mcdonald", "burger king", "kfc", "domino", "new york pizza", "starbucks", "restaurant", "eetcafé", "brasserie", "snackbar", "febo", "subway", "bistro", "restaria"]],
        ["Elektronica en hobby", ["coolblue", "alternate", "megekko", "azerty", "mediamarkt", "informatique", "paradigit", "steam", "epic games", "conrad", "kiwi electronics", "tweakers", "bax-shop", "thomann", "centralpoint"]],
        ["Winkelen", ["paypal", "bol.com", "bol com", "amazon", "zalando", "h&m", "hema", "action", "kruidvat", "etos", "ikea", "primark", "wehkamp", "blokker", "praxis", "gamma", "karwei", "hornbach", "decathlon", "aliexpress", "temu", "shein", "c&a", "zeeman", "xenos"]],
        ["Vakantie en reizen", ["booking.com", "airbnb", "transavia", "klm", "ryanair", "easyjet", "vueling", "corendon", " tui", "sunweb", "getyourguide", "holafly", "tix nl", "camping", "hostel", "hotel"]],
        ["Vrije tijd", ["bowling", "karting", "paintball", "pathe", "pathé", "kinepolis", "ticketmaster", "eventim", "museum", "efteling", "vue cinemas", "center parcs", "landal"]],
        ["Belastingen", ["belastingdienst", "gemeente", "waterschap", "cjib", "gbln", "bghu", "svhw", "belastingsamenwerking"]]
      ];
      const SPAREN = ["raisin", "coinbase", "coinmerce", "bitvavo", "spaarrekening", "rabo spaar", "degiro", "flatex", "meesman", "brand new day", "bux", "trading 212", "peaks", "rabo beleggen", "rabo zelf beleggen"];
      const rows = all.map((t) => {
        const naam = (t.n || "").trim();
        const sleutel = norm(naam) || norm((t.o || "").slice(0, 40)) || "onbekend";
        const txt = " " + (naam + " " + (t.o || "")).toLowerCase() + " ";
        const ibanHit = ibanRegels.find((r) => t.t && t.t.endsWith(r.eindigt) && (r.richting !== "bij" || t.b > 0) && (r.richting !== "af" || t.b < 0));
        const oms = (t.o || "").toLowerCase();
        const txHit = txRegels.find((r) => (r.partij || []).every((w) => sleutel.includes(w)) && (!r.datums || r.datums.includes(t.d)) && (r.bedrag == null || Math.abs(t.b - r.bedrag) < 0.005) && (!r.alleenNL || !((t.o || "").match(/, ([A-Z]{3}), /) || [0, "NLD"])[1].match(/^(?!NLD$)/)) && (!r.bevat || r.bevat.some((w) => oms.includes(w))) && (r.richting !== "bij" || t.b > 0) && (r.richting !== "af" || t.b < 0));
        let cat = (txHit && txHit.categorie) || (ibanHit && ibanHit.categorie) || regels[sleutel] || null;
        let bron = cat ? "jij" : "automatisch";
        if (!cat) {
          if ((t.t && eigen.has(t.t)) || t.c === "tb") cat = "Eigen rekening";
          else if (SPAREN.some((k) => txt.includes(k))) cat = "Sparen en beleggen";
          else if (t.c === "ga" || t.c === "gb") cat = "Contant geld";
          else if (txt.includes("tikkie") || txt.includes("betaalverzoek") || txt.includes("wiebetaaltwat")) cat = "Tikkie en betaalverzoeken";
          else if (t.b > 0) cat = "Inkomen";
          else {
            const hit = R.find(([, ks]) => ks.some((k) => txt.includes(k)));
            const land = (t.o || "").match(/, ([A-Z]{3}), /) || naam.match(/ (GRC|ESP|CZE|POL|DEU|AUT|BEL|FRA|ITA|PRT|MLT|HRV|BRA|LUX|GBR|USA)$/i);
            const buitenland = land && land[1].toUpperCase() !== "NLD";
            if (buitenland && !(hit && hit[0] === "Abonnementen")) cat = "Vakantie en reizen";
            else if (hit) cat = hit[0];
            else { cat = "Overig"; bron = "standaard"; }
          }
        }
        const soort = cat.startsWith("Inkomen") ? "inkomsten" : cat === "Eigen rekening" || cat === "Sparen en beleggen" ? "intern" : "uitgaven";
        return {
          key: t.a && t.v ? t.a + "|" + t.v : [t.d, t.b, naam, t.o].join("|"),
          datum: t.d, maand: (t.d || "").slice(0, 7), bedrag: t.b,
          tegenpartij: ((a) => (a ? a.label + " · " : ""))(aliassen.find((a) => (a.partij || []).every((w) => sleutel.includes(w)) && !(a.niet || []).some((w) => sleutel.includes(w)))) + ((txHit && txHit.naam) || naam || (t.o || "").slice(0, 40) || "Onbekend"),
          omschrijving: t.o || "", sleutel: txHit && txHit.naam ? norm(txHit.naam) : sleutel, categorie: cat, bron, soort, rekening: t.a || "", tegenrekening: t.t || ""
        };
      });
      return rows.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
    }
  });

  dash.calc("maanden", {
    title: "Inkomsten en uitgaven per maand",
    description: "Per maand: inkomsten, uitgaven (min terugbetalingen), saldo en spaarquote. Eigen rekening en sparen tellen niet mee.",
    inputs: ["transacties"],
    fn: (transacties) => {
      const r2 = (x) => Math.round(x * 100) / 100;
      const per = new Map();
      for (const t of transacties) {
        if (!t.maand || t.soort === "intern") continue;
        if (!per.has(t.maand)) per.set(t.maand, { maand: t.maand, inkomsten: 0, uitgaven: 0, werk: 0 });
        const o = per.get(t.maand);
        if (t.soort === "inkomsten") o.inkomsten += t.bedrag; else o.uitgaven -= t.bedrag;
        if (t.categorie === "Inkomen salaris") o.werk += t.bedrag;
      }
      return [...per.values()].sort((a, b) => (a.maand < b.maand ? -1 : 1)).map((o) => ({
        maand: o.maand, inkomsten: r2(o.inkomsten), werk: r2(o.werk), uitgaven: r2(o.uitgaven), saldo: r2(o.inkomsten - o.uitgaven),
        spaarquote: o.inkomsten > 0 ? Math.round(((o.inkomsten - o.uitgaven) / o.inkomsten) * 1000) / 1000 : null
      }));
    }
  });

  dash.calc("kpi", {
    title: "Kerncijfers gekozen periode",
    description: "Inkomsten, uitgaven, saldo en spaarquote over de gekozen periode (1, 3, 6 of 12 maanden, of alles), eindigend in de laatste volledige maand van je afschriften, en het verschil met de even lange periode ervoor.",
    inputs: ["maanden", "transacties"],
    fn: (maanden, transacties) => {
      if (!maanden || !maanden.length) return [];
      const r2 = (x) => Math.round(x * 100) / 100;
      const keuze = String(dash.params().kpi_periode || "1");
      const maxD = transacties.reduce((m, t) => (t.datum > m ? t.datum : m), "");
      const d = new Date(maxD + "T00:00:00Z");
      const laatsteDag = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      let i = maanden.findIndex((m) => m.maand === maxD.slice(0, 7));
      if (i < 0) i = maanden.length - 1;
      if (d.getUTCDate() < laatsteDag - 1 && i > 0) i -= 1;
      const eind = maanden[i].maand;
      const terug = (maand, n) => { const y = +maand.slice(0, 4), mo = +maand.slice(5, 7); return new Date(Date.UTC(y, mo - 1 - n, 1)).toISOString().slice(0, 7); };
      const n = keuze === "alles" ? null : Math.max(1, +keuze || 1);
      const van = n ? terug(eind, n - 1) : maanden[0].maand;
      const som = (a, b) => {
        const ms = maanden.filter((m) => m.maand >= a && m.maand <= b);
        const ink = ms.reduce((s, m) => s + m.inkomsten, 0), uit = ms.reduce((s, m) => s + m.uitgaven, 0), werk = ms.reduce((s, m) => s + m.werk, 0);
        return { ink: r2(ink), uit: r2(uit), saldo: r2(ink - uit), werk: r2(werk), quote: ink > 0 ? Math.round(((ink - uit) / ink) * 1000) / 1000 : null, aantal: ms.length };
      };
      const nu = som(van, eind);
      const pv = n ? terug(van, n) : null, pt = n ? terug(van, 1) : null;
      const vo = n && pv >= maanden[0].maand ? som(pv, pt) : null;
      const verschil = (a, b) => (vo ? r2(a - b) : null);
      return [{
        periode: keuze, van, maand: eind, vorige_van: vo ? pv : null, vorige: vo ? pt : null, t_m: maxD,
        maanden: n || Math.round((Date.parse(eind + "-01") - Date.parse(van + "-01")) / (864e5 * 30.44)) + 1,
        inkomsten: nu.ink, werk: nu.werk, uitgaven: nu.uit, saldo: nu.saldo, spaarquote: nu.quote,
        d_inkomsten: vo && verschil(nu.ink, vo.ink), d_uitgaven: vo && verschil(nu.uit, vo.uit), d_saldo: vo && verschil(nu.saldo, vo.saldo),
        d_quote: vo && nu.quote != null && vo.quote != null ? Math.round((nu.quote - vo.quote) * 1000) / 1000 : null
      }];
    }
  });

  dash.calc("categorieen", {
    title: "Uitgaven per categorie",
    description: "Uitgaven per categorie per maand in de gekozen periode van de kerncijfers, naast het maandgemiddelde over maximaal 12 maanden tot en met de laatste maand.",
    inputs: ["transacties", "kpi"],
    fn: (transacties, kpi) => {
      if (!kpi || !kpi.length) return [];
      const doel = kpi[0].maand, van = kpi[0].van, nPer = Math.max(1, kpi[0].maanden || 1);
      const maanden = [...new Set(transacties.map((t) => t.maand))].filter((m) => m <= doel).sort().slice(-12);
      const set = new Set([...maanden, ...transacties.map((t) => t.maand).filter((m) => m >= van && m <= doel)]);
      const per = new Map();
      for (const t of transacties) {
        if (t.soort !== "uitgaven" || !set.has(t.maand)) continue;
        if (!per.has(t.categorie)) per.set(t.categorie, { categorie: t.categorie, laatste: 0, totaal: 0 });
        const o = per.get(t.categorie);
        if (maanden.includes(t.maand)) o.totaal -= t.bedrag;
        if (t.maand >= van && t.maand <= doel) o.laatste -= t.bedrag;
      }
      return [...per.values()].map((o) => {
        const gemiddeld = Math.round(o.totaal / maanden.length), laatste = Math.round(o.laatste / nPer);
        return { categorie: o.categorie, laatste, gemiddeld, verschil: laatste - gemiddeld };
      }).filter((o) => o.laatste !== 0 || o.gemiddeld !== 0).sort((a, b) => b.laatste - a.laatste);
    }
  });

  dash.calc("categorie_maand", {
    title: "Uitgaven per categorie per maand",
    description: "Per maand wat je per categorie uitgaf, min terugbetalingen. Eigen rekening en sparen tellen niet mee.",
    inputs: ["transacties"],
    fn: (transacties) => {
      const per = new Map();
      for (const t of transacties) {
        if (t.soort !== "uitgaven" || !t.maand) continue;
        const k = t.maand + "|" + t.categorie;
        per.set(k, (per.get(k) || 0) - t.bedrag);
      }
      return [...per].map(([k, v]) => ({ maand: k.slice(0, 7), categorie: k.slice(8), bedrag: Math.round(v * 100) / 100 })).filter((r) => r.bedrag > 0.004).sort((a, b) => (a.maand === b.maand ? b.bedrag - a.bedrag : a.maand < b.maand ? -1 : 1));
    }
  });

  dash.calc("inkomen_besteding", {
    title: "Waar ging je inkomen heen",
    description: "Je inkomsten per maand in de gekozen periode, verdeeld over je vijf grootste uitgavencategorieën, de overige uitgaven en wat je overhield (of tekortkwam). Het aandeel is van de hele balk; terugbetalingen staan er niet apart in.",
    inputs: ["kpi", "categorieen"],
    fn: (kpi, categorieen) => {
      if (!kpi || !kpi.length) return [];
      const n = Math.max(1, kpi[0].maanden || 1), r0 = (x) => Math.round(x);
      const ink = kpi[0].inkomsten / n, uit = kpi[0].uitgaven / n;
      const top = (categorieen || []).filter((c) => c.laatste > 0).sort((a, b) => b.laatste - a.laatste).slice(0, 5);
      const rest = uit - top.reduce((s, c) => s + c.laatste, 0);
      const rows = top.map((c) => ({ deel: c.categorie, bedrag: r0(c.laatste), soort: "uitgave" }));
      if (rest > 0.5) rows.push({ deel: "Overige uitgaven", bedrag: r0(rest), soort: "overig" });
      rows.push({ deel: ink >= uit ? "Overgehouden" : "Tekort", bedrag: r0(Math.abs(ink - uit)), soort: ink >= uit ? "over" : "tekort" });
      // Refunds (e.g. Tikkies) can make the top categories add up to more than total spending; shares are of the bar as drawn.
      const basis = rows.reduce((t, r) => t + r.bedrag, 0);
      return rows.map((r) => ({ ...r, aandeel_pct: basis > 0 ? Math.round((r.bedrag / basis) * 1000) / 10 : 0 }));
    }
  });

  dash.calc("vaste_lasten", {
    title: "Vaste lasten en abonnementen",
    description: "Uitgaven in de laatste 400 dagen aan dezelfde tegenpartij met een vast ritme en een ongeveer gelijk bedrag, plus alles in Abonnementen en Telefoon en internet uit de laatste 3 jaar (ook gestopte).",
    inputs: ["transacties", "instellingen"],
    fn: (transacties, instellingen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const cfg = (instellingen && instellingen[0]) || {};
      const verborgen = new Set(parse(cfg.verborgen) || []);
      const r2 = (x) => Math.round(x * 100) / 100;
      const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
      const dag = (s) => Date.parse(s + "T00:00:00Z") / 864e5;
      const uit = (s) => new Date(s * 864e5).toISOString().slice(0, 10);
      const SKIP = ["Boodschappen", "Uit eten", "Uitgaan", "Contant geld", "Winkelen", "Tikkie en betaalverzoeken", "Vakantie en reizen"];
      const maxDag = transacties.reduce((m, t) => Math.max(m, dag(t.datum)), 0);
      const groepen = new Map();
      for (const t of transacties) {
        if (dag(t.datum) < maxDag - 400) continue;
        if (t.soort !== "uitgaven" || t.bedrag >= 0 || SKIP.includes(t.categorie)) continue;
        if (!groepen.has(t.sleutel)) groepen.set(t.sleutel, []);
        groepen.get(t.sleutel).push(t);
      }
      const rows = [];
      for (const [sleutel, g] of groepen) {
        g.sort((a, b) => (a.datum < b.datum ? -1 : 1));
        if (g.length < 2) continue;
        const dagen = g.map((t) => dag(t.datum));
        const iv = dagen.slice(1).map((x, i) => x - dagen[i]).filter((x) => x > 2);
        if (!iv.length) continue;
        const m = med(iv), n = g.length;
        let f = null;
        if (m >= 6 && m <= 8 && n >= 4) f = ["Wekelijks", 7];
        else if (m >= 26 && m <= 35 && n >= 3) f = ["Maandelijks", 30.44];
        else if (m >= 56 && m <= 66 && n >= 3) f = ["Per 2 maanden", 60.88];
        else if (m >= 85 && m <= 97 && n >= 2) f = ["Per kwartaal", 91.31];
        else if (m >= 350 && m <= 380 && n >= 2) f = ["Jaarlijks", 365.25];
        if (!f) continue;
        const regelmatig = iv.filter((x) => Math.abs(x - m) <= m * 0.4).length / iv.length;
        if (regelmatig < 0.6) continue;
        const bedragen = g.map((t) => -t.bedrag);
        const recent = bedragen.slice(-3), mr = med(recent);
        if (mr <= 0 || (Math.max(...recent) - Math.min(...recent)) / mr > 0.35) continue;
        const last = g[n - 1], nu = bedragen[n - 1];
        let j = n - 2;
        while (j >= 0 && Math.abs(bedragen[j] - nu) <= 0.5) j--;
        const vorig = j >= n - 3 && j >= 0 ? bedragen[j] : nu;
        const sinds = maxDag - dagen[n - 1];
        rows.push({
          sleutel, tegenpartij: last.tegenpartij, categorie: last.categorie, frequentie: f[0],
          bedrag: r2(nu), per_maand: r2((nu * 30.44) / f[1]), laatst: last.datum,
          volgende: uit(dagen[n - 1] + Math.round(m)), aantal: n,
          stijging: nu - vorig > 0.5 ? r2(nu - vorig) : 0,
          status: sinds > m * 1.6 + 3 ? "gestopt" : "actief",
          verborgen: verborgen.has(sleutel)
        });
      }
      // Everything in a subscription category is listed too, also when irregular or stopped
      const ABO = ["Abonnementen", "Telefoon en internet"];
      const al = new Set(rows.map((r) => r.sleutel));
      const abo = new Map();
      for (const t of transacties) {
        if (!ABO.includes(t.categorie) || t.bedrag >= 0 || al.has(t.sleutel) || dag(t.datum) < maxDag - 1095) continue;
        if (!abo.has(t.sleutel)) abo.set(t.sleutel, []);
        abo.get(t.sleutel).push(t);
      }
      for (const [sleutel, g] of abo) {
        g.sort((a, b) => (a.datum < b.datum ? -1 : 1));
        const n = g.length, last = g[n - 1], bedragen = g.map((t) => -t.bedrag), recent = bedragen.slice(-3);
        const lastB = bedragen[n - 1], prevB = n > 1 ? bedragen[n - 2] : lastB;
        const nu = Math.abs(lastB - prevB) <= 0.35 * lastB ? lastB : med(recent);
        let j = n - 2;
        while (j >= 0 && Math.abs(bedragen[j] - lastB) <= 0.5) j--;
        const stijging = j >= n - 5 && j >= 0 && lastB - bedragen[j] > 0.5 ? r2(lastB - bedragen[j]) : 0;
        const dagen = g.map((t) => dag(t.datum));
        const iv = dagen.slice(1).map((x, i) => x - dagen[i]).filter((x) => x > 2);
        let m = iv.length ? med(iv) : null;
        const regelmatig = iv.length && iv.filter((x) => Math.abs(x - m) <= m * 0.4).length / iv.length >= 0.6;
        if (!regelmatig || (n < 4 && Math.abs(lastB - prevB) > 0.35 * lastB)) m = null;
        let f = ["Onregelmatig", null];
        if (m >= 25 && m <= 36) f = ["Maandelijks", 30.44]; else if (m >= 80 && m <= 100) f = ["Per kwartaal", 91.31]; else if (m >= 340 && m <= 390) f = ["Jaarlijks", 365.25];
        const jaar = g.filter((t) => dag(t.datum) > maxDag - 365).reduce((s, t) => s - t.bedrag, 0);
        const sinds = maxDag - dagen[n - 1];
        const actief = sinds <= Math.max(62, (m || 30) * 1.6 + 3);
        rows.push({
          sleutel, tegenpartij: last.tegenpartij, categorie: last.categorie, frequentie: f[0],
          bedrag: r2(nu), per_maand: r2(f[1] ? (nu * 30.44) / f[1] : jaar / 12), laatst: last.datum,
          volgende: m ? uit(dagen[n - 1] + Math.round(m)) : last.datum, aantal: n, stijging,
          status: actief ? "actief" : "gestopt", verborgen: verborgen.has(sleutel)
        });
      }
      // Cancelled by you, and new subscriptions you already took out
      const opgezegd = parse(cfg.opgezegd) || {};
      for (const r of rows) if (opgezegd[r.sleutel]) { r.status = "opgezegd"; r.einde = opgezegd[r.sleutel]; }
      const vandaag = new Date().toISOString().slice(0, 10);
      for (const g of parse(cfg.gepland) || []) {
        if (rows.some((r) => r.sleutel === g.sleutel && r.status === "actief")) continue;
        const prijzen = [...(g.prijzen || [])].sort((a, b) => (a.van < b.van ? -1 : 1));
        const nu = (prijzen.filter((p) => p.van <= vandaag).pop() || prijzen[0] || { bedrag: 0 }).bedrag;
        const later = prijzen.find((p) => p.van > vandaag);
        rows.push({ sleutel: g.sleutel, tegenpartij: g.naam, categorie: g.categorie, frequentie: "Maandelijks", bedrag: r2(nu), per_maand: r2(nu), laatst: null,
          volgende: g.eerste, aantal: 0, stijging: 0, status: "nieuw", verborgen: false, later: later ? { van: later.van, bedrag: later.bedrag } : null });
      }
      const rang = { nieuw: 0, actief: 1, opgezegd: 2, gestopt: 3 };
      return rows.sort((a, b) => (a.status !== b.status ? rang[a.status] - rang[b.status] : b.per_maand - a.per_maand));
    }
  });

  dash.calc("vaste_totaal", {
    title: "Totaal vaste lasten",
    description: "Som van de actieve, niet verborgen vaste lasten, omgerekend naar per maand en per jaar.",
    inputs: ["vaste_lasten"],
    fn: (vaste_lasten) => {
      const r2 = (x) => Math.round(x * 100) / 100;
      const act = vaste_lasten.filter((v) => (v.status === "actief" || v.status === "nieuw") && !v.verborgen);
      const pm = act.reduce((s, v) => s + v.per_maand, 0);
      const abo = act.filter((v) => v.categorie === "Abonnementen" || v.categorie === "Telefoon en internet").reduce((s, v) => s + v.per_maand, 0);
      return [{ per_maand: r2(pm), per_jaar: r2(pm * 12), abonnementen: r2(abo), aantal: act.length }];
    }
  });

  dash.calc("reizen", {
    title: "Reizen",
    description: "Per reis: alle betalingen in de reisperiode die in het buitenland, op de creditcard of onder Vakantie en reizen vielen, plus wat je zelf aan de reis koppelde (zoals Tikkies vooraf), min wat je eruit haalde.",
    inputs: ["transacties", "instellingen"],
    fn: (transacties, instellingen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const cfg = (instellingen && instellingen[0]) || {};
      const reizen = parse(cfg.reizen) || [];
      const r2 = (x) => Math.round(x * 100) / 100;
      const buitenland = (t) => { const m = (t.omschrijving || "").match(/, ([A-Z]{3}), /) || (t.tegenpartij || "").match(/ (GRC|ESP|CZE|POL|DEU|AUT|BEL|FRA|ITA|PRT|MLT|HRV|BRA|ARG|LUX|GBR|USA|IRL)$/i); return !!m && m[1].toUpperCase() !== "NLD"; };
      return reizen.map((r) => {
        const extra = new Set(r.extra || []), uit = new Set(r.uitsluiten || []);
        const tx = transacties.filter((t) => !uit.has(t.key) && (extra.has(t.key) || (t.datum >= r.van && t.datum <= r.tot && t.soort !== "intern" && t.categorie !== "Abonnementen" && (t.categorie === "Vakantie en reizen" || buitenland(t) || (t.rekening || "").startsWith("CC")))));
        const som = (f) => -tx.filter(f).reduce((s, t) => s + t.bedrag, 0);
        const dagen = Math.round((Date.parse(r.tot) - Date.parse(r.van)) / 864e5) + 1;
        const totaal = som(() => true);
        return { id: r.id, naam: r.naam, van: r.van, tot: r.tot, dagen, aantal: tx.length,
          vooraf: r2(som((t) => t.datum < r.van)), ter_plekke: r2(som((t) => t.datum >= r.van && t.datum <= r.tot)), terug: r2(-som((t) => t.datum > r.tot)),
          totaal: r2(totaal), per_dag: r2(totaal / Math.max(1, dagen)) };
      }).sort((a, b) => (a.van < b.van ? 1 : -1));
    }
  });

  dash.calc("bespaar", {
    title: "Bespaarmogelijkheden",
    description: "Vergelijkt je laatste 3 volledige maanden met de 12 maanden daarvoor, per categorie en voor bezorging, taxi, kleine aankopen en bank- en koerskosten, en schat per tip wat je per maand kunt besparen.",
    inputs: ["transacties"],
    fn: (transacties) => {
      const r2 = (x) => Math.round(x * 100) / 100;
      if (!transacties.length) return [];
      const maxD = transacties.reduce((m, t) => (t.datum > m ? t.datum : m), "");
      const d = new Date(maxD + "T00:00:00Z");
      const laatsteDag = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      const terug = (n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
      const eindOffset = d.getUTCDate() >= laatsteDag - 1 ? 0 : 1;
      const eind = terug(eindOffset), van3 = terug(eindOffset + 2), van15 = terug(eindOffset + 14), tot15 = terug(eindOffset + 3);
      const in3 = (t) => t.maand >= van3 && t.maand <= eind, inVoor = (t) => t.maand >= van15 && t.maand <= tot15;
      const uit = transacties.filter((t) => t.soort === "uitgaven");
      const perMaand = (f, n) => r2(-uit.filter(f).reduce((s, t) => s + t.bedrag, 0) / n);
      const rows = [];
      // 1. Categories that grew
      const VRIJ = ["Uitgaan", "Uit eten", "Winkelen", "Elektronica en hobby", "Boodschappen", "Vervoer", "Vrije tijd", "Kapper en verzorging", "Sport"];
      for (const c of VRIJ) {
        const nu = perMaand((t) => t.categorie === c && in3(t), 3), was = perMaand((t) => t.categorie === c && inVoor(t), 12);
        if (nu - was > 20) rows.push({ id: "stijging-" + c, soort: "categorie", titel: `${c} is gestegen`, uitleg: `Nu € ${Math.round(nu)}/mnd, eerder € ${Math.round(was)}/mnd.`, besparing: r2(nu - was), cat: c, nu, was });
      }
      // 2. Going out & eating out: 20% less
      const horeca = perMaand((t) => (t.categorie === "Uitgaan" || t.categorie === "Uit eten") && in3(t), 3);
      if (horeca > 50 && !rows.some((r) => r.cat === "Uitgaan" || r.cat === "Uit eten")) rows.push({ id: "horeca", soort: "gewoonte", titel: "Uitgaan en uit eten", uitleg: `€ ${Math.round(horeca)}/mnd. Bespaar bij een vijfde minder:`, besparing: r2(horeca * 0.2), cat: "Uitgaan", nu: horeca, was: null });
      // 3. Delivery and taxi
      const bezorg = perMaand((t) => /uber|thuisbezorgd|deliveroo|taxi|bolt/i.test(t.tegenpartij) && in3(t) && t.categorie !== "Vakantie en reizen", 3);
      if (bezorg > 15) rows.push({ id: "bezorging", soort: "gewoonte", titel: "Bezorging en taxi", uitleg: `€ ${Math.round(bezorg)}/mnd. Bespaar bij de helft minder:`, besparing: r2(bezorg / 2), cat: "", zoek: "uber", nu: bezorg, was: null });
      // 4. Small purchases
      const klein = uit.filter((t) => in3(t) && t.bedrag > -10 && t.bedrag < 0 && ["Uitgaan", "Uit eten", "Boodschappen", "Winkelen"].includes(t.categorie));
      const kleinPm = r2(-klein.reduce((s, t) => s + t.bedrag, 0) / 3);
      if (kleinPm > 30) rows.push({ id: "klein", soort: "gewoonte", titel: "Kleine aankopen tellen op", uitleg: `${Math.round(klein.length / 3)}× per maand onder € 10: € ${Math.round(kleinPm)}/mnd.`, besparing: r2(kleinPm / 3), cat: "", nu: kleinPm, was: null });
      // 5. Bank and exchange costs (last 12 months)
      const kostenTx = transacties.filter((t) => t.datum >= terug(eindOffset + 11) && /koersopslag|kosten geldautomaat|kosten \(extra\)|^kosten$/i.test(t.tegenpartij + " " + (t.omschrijving || "").slice(0, 20)) && t.bedrag < 0);
      const kosten = r2(-kostenTx.reduce((s, t) => s + t.bedrag, 0) / 12);
      if (kosten > 1) rows.push({ id: "bankkosten", soort: "kosten", titel: "Bank- en koerskosten", uitleg: `€ ${Math.round(kosten * 12)} per jaar. Gebruik in het buitenland een pas zonder koersopslag.`, besparing: kosten, cat: "", zoek: "kosten", nu: kosten, was: null });
      for (const x of rows) { x.van = van3; x.eind = eind; }
      return rows.sort((a, b) => b.besparing - a.besparing);
    }
  });

  dash.calc("rekeningen", {
    title: "Saldi Rabobank-rekeningen",
    description: "Het saldo na de laatste transactie per Rabobank-rekening in je afschriften (kolom Saldo na trn).",
    inputs: ["afschriften", "bank"],
    fn: (afschriften, bank) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const last = new Map(), alle = [];
      for (const m of afschriften || []) for (const t of parse(m.tx) || []) {
        alle.push(t);
        if (!t.a || t.a.startsWith("CC") || t.s == null) continue;
        const k = [t.d, Number(t.v) || 0], cur = last.get(t.a);
        if (!cur || k[0] > cur.k[0] || (k[0] === cur.k[0] && k[1] > cur.k[1])) last.set(t.a, { k, s: t.s, d: t.d });
      }
      // Transfers from your other accounts after this account's latest statement (e.g. the monthly transfer to savings)
      const erbij = (a, d) => alle.filter((t) => t.t === a && t.a && t.a !== a && !t.a.startsWith("CC") && t.d > d).reduce((s, t) => s - t.b, 0);
      const uit = new Map([...last].map(([a, x]) => [a, { rekening: a, datum: x.d, saldo: Math.round((x.s + erbij(a, x.d)) * 100) / 100 }]));
      // The bank's own balance (Rabobank link) is the most current: it wins when it is at least as recent
      const b0 = (bank || [])[0], stand = b0 ? parse(b0.rekeningen) || [] : [];
      const bankDag = b0 && b0.laatst ? new Date(b0.laatst).toISOString().slice(0, 10) : "";
      for (const k of stand) {
        if (!k || !k.iban || typeof k.saldo !== "number") continue;
        const d = k.datum || bankDag, cur = uit.get(k.iban);
        if (!cur || d >= cur.datum) uit.set(k.iban, { rekening: k.iban, datum: d, saldo: Math.round((k.saldo + erbij(k.iban, d)) * 100) / 100 });
      }
      return [...uit.values()].sort((a, b) => b.saldo - a.saldo);
    }
  });

  dash.loader("koersen", {
    description: "Neemt de euro-dollarkoers uit het antwoord en haalt daarna één voor één de dagkoersen van je fondsen op bij Alpha Vantage, met 1,2 seconde ertussen (de grens van een gratis sleutel). Per fonds blijven de laatste 30 handelsdagen over; een fonds zonder koers krijgt een regel met de foutmelding.",
    fn: async ({ answer, call }) => {
      const SYMBOLEN = ["TSLA", "PLTR", "AMD", "AAPL", "SOFI", "CRWD", "ASML", "VWCE.DEX", "EQQQ.DEX", "WQTM.DEX", "IMAE.AMS", "EMIM.AMS"];
      const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
      const fout = (a) => (a && (a.error ? a.error.message || String(a.error) : a.Information || a.Note || a["Error Message"])) || "geen koersen in het antwoord";
      const reeks = (a) => {
        const k = a && typeof a === "object" ? Object.keys(a).find((x) => x.startsWith("Time Series")) : null;
        if (!k) return null;
        const ts = a[k];
        return Object.keys(ts).sort().slice(-30).map((d) => ({ datum: d, slot: Number(ts[d]["4. close"]) })).filter((x) => isFinite(x.slot) && x.slot > 0);
      };
      const rows = [];
      const fx = reeks(answer);
      if (!fx || !fx.length) throw new Error("Euro-dollarkoers: " + fout(answer));
      for (const r of fx) rows.push({ symbool: "EURUSD", datum: r.datum, slot: r.slot, fout: null });
      for (const s of SYMBOLEN) {
        await wacht(1200);
        let a;
        try { a = await call("TIME_SERIES_DAILY", { symbol: s, datatype: "json", outputsize: "compact" }); } catch (e) { a = { error: { message: (e && e.message) || String(e) } }; }
        const r = reeks(a);
        if (r && r.length) for (const x of r) rows.push({ symbool: s, datum: x.datum, slot: x.slot, fout: null });
        else rows.push({ symbool: s, datum: null, slot: null, fout: fout(a) });
      }
      return { columns: ["symbool", "datum", "slot", "fout"], rows };
    }
  });

  dash.calc("posities_nu", {
    title: "Posities tegen de laatste koers",
    description: "Elke positie uit je laatste Trading 212-stand, omgerekend met hoeveel de koers sindsdien is veranderd (dollarfondsen ook met de euro-dollarkoers). Zonder koers blijft de waarde van de stand staan.",
    inputs: ["koersen", "vermogen"],
    fn: (koersen, vermogen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const l = [...(vermogen || [])].filter((r) => parse(r.posities)).sort((a, b) => (a.datum < b.datum ? 1 : -1))[0];
      if (!l) return [];
      const FONDSEN = [
        [/^tesla/i, "TSLA", "USD"], [/^palantir/i, "PLTR", "USD"], [/^amd/i, "AMD", "USD"], [/^apple/i, "AAPL", "USD"],
        [/^sofi/i, "SOFI", "USD"], [/^crowdstrike/i, "CRWD", "USD"], [/^asml/i, "ASML", "USD"],
        [/^vanguard ftse all-world/i, "VWCE.DEX", "EUR"], [/^invesco eqqq/i, "EQQQ.DEX", "EUR"], [/^wisdomtree quantum/i, "WQTM.DEX", "EUR"],
        [/^ishares core msci europe/i, "IMAE.AMS", "EUR"], [/^ishares core msci em imi/i, "EMIM.AMS", "EUR"]
      ];
      const reeks = new Map();
      for (const k of koersen || []) {
        const slot = Number(k.slot);
        if (!k.datum || !(slot > 0)) continue;
        if (!reeks.has(k.symbool)) reeks.set(k.symbool, []);
        reeks.get(k.symbool).push({ datum: k.datum, slot });
      }
      for (const r of reeks.values()) r.sort((a, b) => (a.datum < b.datum ? -1 : 1));
      const op = (sym, datum) => { const r = reeks.get(sym) || []; let x = null; for (const k of r) if (k.datum <= datum) x = k; return x; };
      const laatst = (sym) => { const r = reeks.get(sym) || []; return r[r.length - 1] || null; };
      const rond = (v) => Math.round(v * 100) / 100;
      return (parse(l.posities) || []).map((p) => {
        const stand = Number(p.waarde) || 0, winst = Number(p.winst) || 0;
        const f = FONDSEN.find(([re]) => re.test(p.naam));
        const uit = { positie: p.naam, waar: p.pie || "Los", stand, nu: stand, winst, verschil_pct: null, symbool: f ? f[1] : null, koersdatum: null, live: false };
        if (!f) return uit;
        const ref = op(f[1], l.datum), nu = laatst(f[1]);
        if (!ref || !nu) return uit;
        let factor = nu.slot / ref.slot;
        if (f[2] === "USD") {
          const fr = op("EURUSD", l.datum), fn = laatst("EURUSD");
          if (!fr || !fn) return uit;
          factor *= fr.slot / fn.slot;
        }
        const w = rond(stand * factor);
        return { ...uit, nu: w, winst: rond(winst + w - stand), verschil_pct: rond((factor - 1) * 100), koersdatum: nu.datum, live: true };
      });
    }
  });

  dash.calc("belegd_nu", {
    title: "Beleggingen tegen de laatste koers",
    description: "De waarde van je beleggingen in je laatste Trading 212-stand, plus hoeveel je posities sindsdien volgens de koersen zijn veranderd.",
    inputs: ["posities_nu", "vermogen"],
    fn: (posities, vermogen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const nieuw = (a, b) => (a.datum + (a.tijd || "") < b.datum + (b.tijd || "") ? 1 : -1);
      const l = [...(vermogen || [])].sort(nieuw)[0];
      if (!l) return null;
      // A newer total you entered without positions is shown as entered; prices only move a snapshot that has positions.
      if (!parse(l.posities)) return Number(l.beleggingen) || 0;
      const verschil = (posities || []).reduce((s, p) => s + (p.nu - p.stand), 0);
      return Math.round(((Number(l.beleggingen) || 0) + verschil) * 100) / 100;
    }
  });

  dash.calc("verdeling", {
    title: "Verdeling per bedrijf of fonds",
    description: "Je posities tegen de laatste koers, opgeteld per bedrijf of fonds (in de pie en los samen), met hun aandeel in je beleggingen.",
    inputs: ["posities_nu"],
    fn: (posities) => {
      const per = new Map();
      for (const p of posities || []) {
        if (/^cash/i.test(p.positie)) continue;
        const bedrijf = p.positie.replace(/\s*\([^)]*st\.\)\s*$/, "").trim();
        const soort = /vanguard|invesco|wisdomtree|ishares/i.test(bedrijf) ? "ETF" : "Aandeel";
        const x = per.get(bedrijf) || { bedrijf, soort, waarde: 0 };
        x.waarde += p.nu; per.set(bedrijf, x);
      }
      const tot = [...per.values()].reduce((s, x) => s + x.waarde, 0);
      return [...per.values()].map((x) => ({ ...x, waarde: Math.round(x.waarde * 100) / 100, aandeel_pct: tot > 0 ? Math.round((x.waarde / tot) * 1000) / 10 : 0 })).sort((a, b) => b.waarde - a.waarde);
    }
  });

  dash.calc("t212_stromen", {
    title: "Geld van en naar Trading 212",
    description: "Per jaar wat je vanaf je bankrekening naar Trading 212 overmaakte en wat er terugkwam.",
    inputs: ["transacties"],
    fn: (transacties) => {
      const r2 = (x) => Math.round(x * 100) / 100;
      const per = new Map();
      for (const t of transacties) {
        if (!/trading/.test(t.sleutel)) continue;
        const j = t.datum.slice(0, 4);
        if (!per.has(j)) per.set(j, { jaar: j, naar: 0, van: 0 });
        const o = per.get(j);
        if (t.bedrag < 0) o.naar -= t.bedrag; else o.van += t.bedrag;
      }
      return [...per.values()].map((o) => ({ jaar: o.jaar, naar: r2(o.naar), van: r2(o.van), netto: r2(o.van - o.naar) })).sort((a, b) => (a.jaar < b.jaar ? 1 : -1));
    }
  });

  dash.calc("verwacht", {
    title: "Verwachte afschrijvingen",
    description: "Schatting van de vaste lasten en abonnementen die de komende 2 maanden worden afgeschreven, op basis van hun ritme en laatste bedrag, plus nieuwe en opgezegde abonnementen.",
    inputs: ["vaste_lasten"],
    fn: (vaste_lasten) => {
      const r2 = (x) => Math.round(x * 100) / 100;
      const vandaag = new Date().toISOString().slice(0, 10);
      const tot = new Date(Date.now() + 62 * 864e5).toISOString().slice(0, 10);
      const stap = { Wekelijks: 7, Maandelijks: 30.44, "Per 2 maanden": 60.88, "Per kwartaal": 91.31, Jaarlijks: 365.25 };
      const plus = (d, n) => new Date(Date.parse(d) + Math.round(n) * 864e5).toISOString().slice(0, 10);
      const rows = [];
      for (const v of vaste_lasten) {
        if (v.verborgen || v.status === "gestopt" || !v.volgende || !stap[v.frequentie]) continue;
        let d = v.volgende;
        while (d < vandaag) d = plus(d, stap[v.frequentie]);
        if (v.status === "opgezegd") {
          if (d <= tot) rows.push({ datum: d, naam: v.tegenpartij, categorie: v.categorie, bedrag: v.bedrag, opmerking: "laatste factuur (schatting, kan lager zijn)" });
          continue;
        }
        while (d <= tot) {
          let bedrag = v.bedrag, opm = v.status === "nieuw" ? "nieuw abonnement" : "";
          if (v.later && d >= v.later.van) bedrag = v.later.bedrag;
          rows.push({ datum: d, naam: v.tegenpartij, categorie: v.categorie, bedrag: r2(bedrag), opmerking: opm });
          d = plus(d, stap[v.frequentie]);
        }
      }
      return rows.sort((a, b) => (a.datum < b.datum ? -1 : 1));
    }
  });

  dash.calc("t212_activiteit", {
    title: "Trading 212: rente, dividend en resultaat",
    description: "Per maand uit je Trading 212-export: ontvangen rente op cash, dividend, gerealiseerd resultaat van verkopen en kosten. Het geschatte spaargeld is de laatste dagrente gedeeld door (rente / 365).",
    inputs: ["t212"],
    fn: (t212) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const r2 = (x) => Math.round(x * 100) / 100;
      const per = new Map();
      for (const doc of t212 || []) for (const t of parse(doc.tx) || []) {
        const m = t.d.slice(0, 7);
        if (!per.has(m)) per.set(m, { maand: m, rente: 0, dividend: 0, resultaat: 0, kosten: 0, gestort: 0, opgenomen: 0, laatste_rente: null, laatste_dag: null });
        const o = per.get(m), a = t.a || "";
        if (a === "Interest on cash") { o.rente += t.tot || 0; if (!o.laatste_dag || t.d >= o.laatste_dag) { o.laatste_dag = t.d; o.laatste_rente = t.tot; } }
        else if (a.startsWith("Dividend")) o.dividend += t.tot || 0;
        else if (a === "Deposit") o.gestort += t.tot || 0;
        else if (a === "Withdrawal") o.opgenomen -= t.tot || 0;
        if (t.res) o.resultaat += t.res;
        if (t.fee) o.kosten += t.fee;
      }
      return [...per.values()].map((o) => ({ ...o, rente: r2(o.rente), dividend: r2(o.dividend), resultaat: r2(o.resultaat), kosten: r2(o.kosten), gestort: r2(o.gestort), opgenomen: r2(o.opgenomen) })).sort((a, b) => (a.maand < b.maand ? 1 : -1));
    }
  });

  dash.calc("budget", {
    title: "Budgetten lopende maand",
    description: "Uitgaven per categorie in de laatste maand van je afschriften (ook als die nog loopt), tegen je ingestelde budget.",
    inputs: ["transacties", "instellingen"],
    fn: (transacties, instellingen) => {
      const parse = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } };
      const cfg = (instellingen && instellingen[0]) || {};
      const budgetten = parse(cfg.budget) || {};
      const maand = transacties.reduce((m, t) => (t.maand > m ? t.maand : m), "");
      if (!maand) return [];
      const besteed = {};
      for (const t of transacties) if (t.maand === maand && t.soort === "uitgaven") besteed[t.categorie] = (besteed[t.categorie] || 0) - t.bedrag;
      const cats = new Set([...Object.keys(budgetten), ...Object.keys(besteed)]);
      return [...cats].map((c) => {
        const b = budgetten[c] != null ? Number(budgetten[c]) : null, s = Math.round((besteed[c] || 0) * 100) / 100;
        return { maand, categorie: c, budget: b, besteed: s, resterend: b != null ? Math.round((b - s) * 100) / 100 : null, aandeel: b ? Math.round((s / b) * 1000) / 1000 : null };
      }).filter((r) => r.budget != null || r.besteed > 0).sort((a, b) => (a.budget != null) !== (b.budget != null) ? (a.budget != null ? -1 : 1) : a.budget != null ? b.aandeel - a.aandeel : b.besteed - a.besteed);
    }
  });

  // ================= Show / hide by data =================
  dash.onData(() => {
    const t = dash.data("transacties");
    const has = t.status !== "ok" || (Array.isArray(t.data) && t.data.length > 0);
    document.querySelectorAll('[data-show="data"]').forEach((el) => { el.hidden = !has; });
    document.querySelectorAll('[data-show="empty"]').forEach((el) => { el.hidden = has; });
    // "Te beoordelen" only shows when there is something to review
    const inst = dash.data("instellingen");
    if (has && t.status === "ok" && inst.status === "ok") {
      const cfg = inst.data[0] || {}, twijfel = parseJ(cfg.twijfel) || {}, regels = parseJ(cfg.regels) || {};
      const iets = t.data.some((x) => !regels[x.sleutel] && (twijfel[x.sleutel] || x.bron === "standaard"));
      document.querySelectorAll("#te-beoordelen").forEach((el) => { el.hidden = !iets; });
    }
  });

  // ================= Small text drawings =================
  function textDraw(name, source, fmt, tone) {
    dash.draw(name, (el) => {
      const k = dash.data(source);
      el.classList.toggle("dash-skeleton", k.status === "loading");
      el.classList.remove("fd-good", "fd-bad");
      const row = k.status === "ok" && Array.isArray(k.data) && k.data[0];
      const v = row ? fmt(row) : null;
      el.textContent = v == null ? "—" : v;
      if (row && tone) { const c = tone(row); if (c) el.classList.add(c); }
    });
  }
  const val = (f, fmt) => (r) => (r[f] == null ? null : fmt(r[f]));
  const tone = (f, upGood) => (r) => (r[f] == null || r[f] === 0 ? null : (r[f] > 0) === upGood ? "fd-good" : "fd-bad");
  const periodeLabel = (r) => {
    if (!r || !r.maand) return null;
    if (r.periode === "1" || r.van === r.maand) return mName(r.maand);
    const a = parseM(r.van), b = parseM(r.maand);
    const kort = tf.utcFormat("%b"), jaar = tf.utcFormat("%Y");
    return jaar(a) === jaar(b) ? `${kort(a)} – ${kort(b)} ${jaar(b)}` : `${kort(a)} ${jaar(a)} – ${kort(b)} ${jaar(b)}`;
  };
  const vorigeLabel = (r) => (!r.vorige ? null : periodeLabel({ periode: r.periode, van: r.vorige_van, maand: r.vorige }));
  textDraw("t-maand", "kpi", periodeLabel);
  textDraw("k-maand", "kpi", periodeLabel);
  textDraw("t-saldo", "kpi", val("saldo", eur));
  // Verdict: whole sentences live in the HTML; data picks which one shows. Within ±€ 50 counts as quitte.
  const QUITTE = 50;
  textDraw("o-plus", "kpi", val("saldo", eur));
  textDraw("o-quitte", "kpi", val("saldo", signed));
  textDraw("o-min", "kpi", (r) => (r.saldo == null ? null : eur(-r.saldo)));
  dash.onData(() => {
    const k = dash.data("kpi");
    const row = k.status === "ok" && k.data[0];
    const grens = QUITTE * Math.max(1, (row && row.maanden) || 1);
    const keuze = !row || row.saldo == null ? "" : row.saldo > grens ? "goed" : row.saldo < -grens ? "min" : "quitte";
    // Tapped away: stays away until the message changes (another month or another verdict)
    const sig = keuze + "|" + ((document.querySelector('[data-draw="t-maand"]') || {}).textContent || "");
    let weg = ""; try { weg = localStorage.getItem("oordeel_weg") || ""; } catch (e) {}
    document.querySelectorAll("[data-oordeel]").forEach((el) => {
      el.hidden = el.dataset.oordeel !== keuze || weg === sig;
      if (!el.querySelector(".fd-o-sluit")) {
        const x = document.createElement("button"); x.type = "button"; x.className = "fd-o-sluit"; x.setAttribute("aria-label", "Melding sluiten"); x.textContent = "✕";
        x.addEventListener("click", () => { try { localStorage.setItem("oordeel_weg", el.dataset.sig || ""); } catch (e) {} el.hidden = true; });
        el.append(x);
      }
      el.dataset.sig = sig;
    });
  });
  textDraw("t-quote", "kpi", val("spaarquote", pct));
  textDraw("t-vast", "vaste_totaal", val("per_maand", eur));
  textDraw("k-inkomsten", "kpi", val("inkomsten", eur));
  textDraw("k-werk", "kpi", val("werk", eur));
  textDraw("k-uitgaven", "kpi", val("uitgaven", eur));
  textDraw("k-saldo", "kpi", val("saldo", eur));
  textDraw("k-quote", "kpi", val("spaarquote", pct));
  textDraw("d-quote", "kpi", (r) => (r.d_quote == null ? null : (r.d_quote > 0 ? "+" : r.d_quote < 0 ? "−" : "±") + NL.format(".1f")(Math.abs(r.d_quote * 100)) + " procentpunt"), tone("d_quote", true));
  textDraw("d-inkomsten", "kpi", val("d_inkomsten", signed), tone("d_inkomsten", true));
  textDraw("d-uitgaven", "kpi", val("d_uitgaven", signed), tone("d_uitgaven", false));
  textDraw("d-saldo", "kpi", val("d_saldo", signed), tone("d_saldo", true));
  textDraw("vorige", "kpi", (r) => vorigeLabel(r) || "eerdere periode");
  textDraw("v-maand", "vaste_totaal", val("per_maand", eur));
  textDraw("v-jaar", "vaste_totaal", val("per_jaar", eur));
  textDraw("v-abo", "vaste_totaal", val("abonnementen", eur));
  textDraw("v-n", "vaste_totaal", (r) => String(r.aantal));
  textDraw("b-maand", "budget", (r) => mLong(r.maand));

  dash.draw("upload-status", (el) => {
    const s = FIN.upload;
    el.replaceChildren();
    if (!s) return;
    const span = document.createElement("span");
    if (s.busy) span.textContent = s.totaal ? `Bezig met opslaan… ${s.klaar} van ${s.totaal} maanden` : "Bezig met inlezen…";
    else if (s.error) { span.className = "fd-msg-bad"; span.textContent = s.error; }
    else {
      span.className = "fd-msg-ok";
      clearTimeout(FIN.uploadTimer);
      FIN.uploadTimer = setTimeout(() => { if (FIN.upload === s) { FIN.upload = null; dash.draw("upload-status"); } }, 8000);
      span.textContent = `${s.added} nieuwe transacties toegevoegd` + (s.dup ? `, ${s.dup} stonden er al in` : "") + (s.from ? ` (${dShort(s.from)} ${s.from.slice(0, 4)} t/m ${dShort(s.to)} ${s.to.slice(0, 4)}).` : ".");
    }
    el.append(span);
  });

  dash.draw("save-status", (el) => {
    const s = FIN.save;
    el.replaceChildren();
    if (!s) return;
    const span = document.createElement("span");
    span.className = s.error ? "fd-msg-bad" : "fd-msg-ok";
    span.textContent = s.error || s.msg;
    el.append(span);
  });

  // ================= Charts =================
  function measure(svg, texts) {
    const g = svg.append("g").attr("opacity", 0);
    let w = 0;
    for (const t of texts) w = Math.max(w, g.append("text").text(t).node().getComputedTextLength());
    g.remove();
    return w;
  }
  function placeTip(el, tip, x, y) {
    const tw = tip.node().offsetWidth, th = tip.node().offsetHeight, W = el.clientWidth;
    let left = x + 12;
    if (left + tw > W) left = Math.max(0, x - tw - 12);
    tip.style("left", left + "px").style("top", Math.max(0, y - th - 8) + "px");
  }
  function fillTip(tip, title, pairs) {
    tip.attr("hidden", null).html("");
    tip.append("div").attr("class", "t").text(title);
    pairs.forEach(([a, b]) => { const r = tip.append("div").attr("class", "r"); r.append("span").text(a); r.append("span").text(b); });
  }
  function mountChart(el) {
    return { svg: d3.select(el).append("svg"), tip: d3.select(el).append("div").attr("class", "fd-tip").attr("hidden", true), msg: d3.select(el).append("div").attr("class", "fd-empty").attr("hidden", true) };
  }
  function chartState(el, made, d, emptyText) {
    if (d.status === "ok" && Array.isArray(d.data) && d.data.length) { made.msg.attr("hidden", true); el.classList.remove("dash-skeleton"); return true; }
    made.svg.selectAll("*").remove(); made.svg.attr("height", 0);
    made.tip.attr("hidden", true);
    el.classList.toggle("dash-skeleton", d.status === "loading");
    const txt = d.status === "error" ? "Deze grafiek kon niet laden." : d.status === "ok" ? emptyText : "";
    made.msg.text(txt).attr("hidden", txt ? null : true);
    return false;
  }

  dash.draw("maanden", {
    mount: mountChart,
    update(el, made) {
      const d = dash.data("maanden");
      if (!chartState(el, made, d, "Nog geen maanden.")) return;
      const rows = d.data.slice(-24), { svg, tip } = made;
      svg.selectAll("*").remove();
      const W = Math.max(280, el.clientWidth), H = 260;
      svg.attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img")
        .attr("aria-label", "Staafdiagram van inkomsten en uitgaven per maand, " + mLong(rows[0].maand) + " tot en met " + mLong(rows[rows.length - 1].maand));
      const y0 = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.inkomsten, r.uitgaven)) || 1]).nice();
      const ticks = y0.ticks(5);
      const m = { t: 10, r: 4, b: 26, l: Math.ceil(measure(svg, ticks.map(eur))) + 10 };
      const y = y0.range([H - m.b, m.t]);
      const x = d3.scaleBand().domain(rows.map((r) => r.maand)).range([m.l, W - m.r]).paddingInner(0.25).paddingOuter(0.1);
      const xi = d3.scaleBand().domain(["inkomsten", "uitgaven"]).range([0, x.bandwidth()]).padding(0.08);
      const every = Math.max(1, Math.ceil(38 / x.step()));
      const hl = svg.append("rect").attr("y", m.t).attr("height", H - m.b - m.t).attr("width", x.step()).style("fill", "var(--cds-chart-muted)").attr("opacity", 0).attr("pointer-events", "none");
      svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(eur).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
      svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSizeOuter(0).tickFormat((k) => {
        const i = rows.findIndex((r) => r.maand === k);
        if ((rows.length - 1 - i) % every) return "";
        return i === 0 || k.endsWith("-01") ? mShortY(k) : mShort(k);
      })).call((g) => {
        // Keep the outermost month labels inside the chart on a narrow screen
        const t = g.selectAll(".tick text").filter(function () { return this.textContent; }).nodes();
        if (t.length) { d3.select(t[t.length - 1]).attr("text-anchor", "end").attr("dx", x.bandwidth() / 2); d3.select(t[0]).attr("text-anchor", "start").attr("dx", -x.bandwidth() / 2); }
      });
      const cols = { inkomsten: dash.colors[0], uitgaven: dash.colors[1] };
      svg.append("g").selectAll("g").data(rows).join("g").attr("transform", (r) => `translate(${x(r.maand)},0)`)
        .selectAll("rect").data((r) => ["inkomsten", "uitgaven"].map((k) => ({ k, v: Math.max(0, r[k]) }))).join("rect")
        .attr("x", (p) => xi(p.k)).attr("width", xi.bandwidth()).attr("y", (p) => y(p.v)).attr("height", (p) => y(0) - y(p.v)).attr("rx", 1.5).style("fill", (p) => cols[p.k]);
      svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).style("fill", "transparent")
        .on("pointermove", (ev) => {
          const [px, py] = d3.pointer(ev, el);
          const i = Math.max(0, Math.min(rows.length - 1, Math.floor((px - m.l - x.step() * x.paddingOuter()) / x.step())));
          const r = rows[i];
          hl.attr("x", x(r.maand) - (x.step() - x.bandwidth()) / 2).attr("opacity", 0.3);
          fillTip(tip, mLong(r.maand), [["Inkomsten", eur(r.inkomsten)], ["waarvan werk", eur(r.werk)], ["Uitgaven", eur(r.uitgaven)], ["Saldo", eur(r.saldo)], ["Spaarquote", r.spaarquote == null ? "—" : pct(r.spaarquote)]]);
          placeTip(el, tip, px, py);
        })
        .on("pointerleave", () => { tip.attr("hidden", true); hl.attr("opacity", 0); });
    }
  });

  dash.draw("cats", {
    mount: mountChart,
    update(el, made) {
      const d = dash.data("categorieen");
      if (!chartState(el, made, d, "Geen uitgaven in die maand.")) return;
      const rows = d.data, { svg, tip } = made;
      svg.selectAll("*").remove();
      const W = Math.max(260, el.clientWidth);
      // Phone: the category name sits above its bar, so long names never run off the screen
      const smal = W < 480, kop = smal ? 18 : 0, stap = smal ? 40 : 28;
      const H = rows.length * stap + 8;
      svg.attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img").attr("aria-label", "Liggende staven met uitgaven per categorie, met het maandgemiddelde als streep");
      const ml = smal ? 0 : Math.ceil(measure(svg, rows.map((r) => r.categorie))) + 10;
      const mr = Math.ceil(measure(svg, rows.map((r) => eur(r.laatste)))) + 8;
      const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.laatste, r.gemiddeld)) || 1]).range([ml, W - mr]);
      const y = d3.scaleBand().domain(rows.map((r) => r.categorie)).range([4 + kop, H - 4]).paddingInner(smal ? (stap - 14) / stap : 0.28).paddingOuter(smal ? 0 : 0.14);
      const g = svg.append("g").selectAll("g").data(rows).join("g").attr("transform", (r) => `translate(0,${y(r.categorie)})`);
      if (smal) g.append("text").attr("x", 0).attr("y", -5).style("fill", "var(--color-fg-muted)").text((r) => r.categorie);
      else g.append("text").attr("x", ml - 10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text((r) => r.categorie);
      g.append("rect").attr("x", ml).attr("height", y.bandwidth()).attr("width", (r) => Math.max(1, x(Math.max(0, r.laatste)) - ml)).attr("rx", 1.5)
        .style("fill", (r) => (r.laatste > r.gemiddeld * 1.25 && r.laatste - r.gemiddeld > 25 ? "var(--cds-chart-status-critical)" : dash.colors[1]));
      g.append("line").attr("x1", (r) => x(Math.max(0, r.gemiddeld))).attr("x2", (r) => x(Math.max(0, r.gemiddeld))).attr("y1", -3).attr("y2", y.bandwidth() + 3).style("stroke", "var(--cds-chart-reference)").style("stroke-width", 2);
      g.append("text").attr("x", (r) => x(Math.max(0, r.laatste, r.gemiddeld)) + 6).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("fill", "var(--color-fg)").text((r) => eur(r.laatste));
      g.append("rect").attr("x", 0).attr("y", (-y.step() * y.paddingInner()) / 2).attr("width", W).attr("height", y.step()).style("fill", "transparent")
        .on("pointermove", (ev, r) => {
          const [px, py] = d3.pointer(ev, el);
          fillTip(tip, r.categorie, [["Die maand", eur(r.laatste)], ["Gemiddeld", eur(r.gemiddeld)], ["Verschil", signed(r.verschil)]]);
          placeTip(el, tip, px, py);
        })
        .on("pointerleave", () => tip.attr("hidden", true));
    }
  });

  // ================= Tables and lists =================
  function tableMsg(tb, cols, d, empty) {
    const tr = tb.insertRow(), td = tr.insertCell();
    td.colSpan = cols; td.className = "l";
    td.textContent = d.status === "error" ? "Kon niet laden." : d.status === "ok" ? empty : "Laden…";
  }

  dash.draw("cat-tabel", (tb) => {
    const d = dash.data("categorieen");
    tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 4, d, "Geen uitgaven.");
    for (const r of d.data) {
      const tr = tb.insertRow();
      tr.insertCell().append(catLabel(r.categorie));
      tr.insertCell().textContent = eur(r.laatste);
      tr.insertCell().textContent = eur(r.gemiddeld);
      const c = tr.insertCell(); c.textContent = signed(r.verschil);
      if (r.verschil > 0) c.style.color = "var(--color-warn)";
    }
  });

  function pickParty(sleutel) {
    document.querySelectorAll("#regel-partij").forEach((s) => { s.value = sleutel; });
    FIN.party = sleutel;
    const t = dash.data("transacties");
    const hit = t.status === "ok" && t.data.find((x) => x.sleutel === sleutel);
    if (hit) document.querySelectorAll("#regel-cat").forEach((s) => { s.value = hit.categorie; });
    document.querySelectorAll("#regel-form").forEach((f) => f.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
  }

  dash.draw("vaste-tabel", (tb) => {
    const d = dash.data("vaste_lasten");
    tb.replaceChildren();
    const rows = d.status === "ok" ? d.data.filter((r) => !r.verborgen) : [];
    if (!rows.length) return tableMsg(tb, 9, d, "Nog geen vaste lasten (minstens 3 maanden nodig).");
    const vandaag = new Date().toISOString().slice(0, 10);
    const over7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    const isGestopt = (r) => r.status === "gestopt" || r.status === "opgezegd";
    const groepen = [["Lopend", rows.filter((r) => !isGestopt(r))], ["Gestopt of opgezegd", rows.filter(isGestopt)]];
    let dicht = {}; try { dicht = JSON.parse(localStorage.getItem("fd-groep-dicht") || "{}"); } catch (e) {}
    for (const [titel, groep] of groepen) {
      if (!groep.length) continue;
      const toe = !!dicht[titel];
      const hr = tb.insertRow(); hr.className = "fd-groep" + (titel === "Lopend" ? " fd-groep-aan" : "");
      const hc = hr.insertCell(); hc.colSpan = 9; hc.className = "l";
      const knop = document.createElement("button"); knop.type = "button"; knop.className = "fd-groep-knop"; knop.setAttribute("aria-expanded", String(!toe));
      const dot = document.createElement("span"); dot.className = "fd-dot"; dot.setAttribute("aria-hidden", "true");
      const pijl = document.createElement("span"); pijl.className = "fd-pijl"; pijl.setAttribute("aria-hidden", "true"); pijl.textContent = toe ? "▸" : "▾";
      const hint = document.createElement("span"); hint.className = "fd-groep-hint"; hint.textContent = toe ? "tonen" : "verbergen";
      knop.append(pijl, dot, `${titel} · ${groep.length}` + (titel === "Lopend" ? ` · samen ${eur2(groep.reduce((t, r) => t + r.per_maand, 0))} per maand` : ""), hint);
      knop.addEventListener("click", () => { dicht[titel] = !toe; try { localStorage.setItem("fd-groep-dicht", JSON.stringify(dicht)); } catch (e) {} dash.draw("vaste-tabel"); });
      hc.append(knop);
      if (toe) continue;
    for (const r of groep) {
      const tr = tb.insertRow();
      tr.dataset.key = encodeURIComponent(r.sleutel);
      tr.className = "fd-click" + (isGestopt(r) ? " fd-dim" : "");
      tr.addEventListener("click", () => pickParty(r.sleutel));
      tr.insertCell().append(partyLabel(r.tegenpartij));
      const st = tr.insertCell(); st.className = "l";
      const sc = document.createElement("span"); sc.className = "fd-chip fd-chip-status " + (isGestopt(r) ? "fd-chip-muted" : "fd-chip-ok");
      sc.textContent = r.status === "opgezegd" ? "Opgezegd" : r.status === "gestopt" ? "Gestopt" : "Loopt"; st.append(sc);
      const c2 = tr.insertCell(); c2.className = "l"; c2.append(catLabel(r.categorie));
      const c3 = tr.insertCell(); c3.className = "l"; c3.textContent = r.frequentie;
      tr.insertCell().textContent = eur2(r.bedrag);
      tr.insertCell().textContent = eur2(r.per_maand);
      tr.insertCell().textContent = r.status === "gestopt" || r.frequentie === "Onregelmatig" || !r.volgende ? "—" : dShort(r.volgende);
      const s = tr.insertCell(); s.className = "l";
      const chip = (txt, cls) => { const c = document.createElement("span"); c.className = "fd-chip " + cls; c.textContent = txt; s.append(c); };
      if (r.stijging > 0) chip("Duurder: " + signed(r.stijging, eur2), "fd-chip-bad");
      if (r.status === "nieuw") chip(r.later ? `Nieuw · vanaf ${r.later.van.length > 7 ? dKort(r.later.van) : mShortY(r.later.van)} ${eur2(r.later.bedrag)}` : "Nieuw", "fd-chip-warn");
      if (!isGestopt(r) && r.volgende >= vandaag && r.volgende <= over7) chip("Binnen 7 dagen", "fd-chip-warn");
      const b = tr.insertCell();
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Verbergen";
      btn.setAttribute("aria-label", "Verberg " + r.tegenpartij + " uit vaste lasten");
      btn.addEventListener("click", (ev) => { ev.stopPropagation(); saveSettings((c) => { if (!c.verborgen.includes(r.sleutel)) c.verborgen.push(r.sleutel); }, r.tegenpartij + " verborgen uit vaste lasten."); });
      b.append(btn);
    }
    }
  });

  dash.draw("verborgen-info", (el) => {
    const d = dash.data("vaste_lasten");
    el.replaceChildren();
    const n = d.status === "ok" ? d.data.filter((r) => r.verborgen).length : 0;
    if (!n) return;
    el.append(`${n} verborgen ${n === 1 ? "post" : "posten"} telt niet mee. `);
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Weer tonen";
    btn.addEventListener("click", () => saveSettings((c) => { c.verborgen = []; }, "Verborgen vaste lasten worden weer getoond."));
    el.append(btn);
  });

  dash.draw("budget-lijst", (el) => {
    const d = dash.data("budget");
    el.replaceChildren();
    if (d.status !== "ok" || !d.data.length) {
      const p = document.createElement("p"); p.className = "fd-empty";
      p.textContent = d.status === "error" ? "Kon niet laden." : d.status === "ok" ? "Geen uitgaven deze maand." : "Laden…";
      return el.append(p);
    }
    const metBudget = d.data.filter((r) => r.budget != null);
    const zonder = d.data.filter((r) => r.budget == null);
    for (const r of metBudget) {
      const row = document.createElement("div"); row.className = "fd-brow";
      const n = document.createElement("span"); n.className = "n"; n.append(icon(CAT_ICON[r.categorie] || "dots"), document.createTextNode(r.categorie));
      const v = document.createElement("span"); v.className = "v";
      v.textContent = `${eur(r.besteed)} van ${eur(r.budget)} · ` + (r.resterend >= 0 ? `${eur(r.resterend)} over` : `${eur(-r.resterend)} te veel`);
      const bar = document.createElement("div"); bar.className = "fd-bar";
      const fill = document.createElement("span");
      const a = r.aandeel == null ? 0 : r.aandeel;
      fill.style.width = Math.min(100, a * 100) + "%";
      fill.style.background = a > 1 ? "var(--color-bad)" : a > 0.85 ? "var(--color-warn)" : "var(--color-ok)";
      bar.append(fill);
      row.append(n, v, bar);
      el.append(row);
    }
    if (zonder.length) {
      const p = document.createElement("p"); p.className = "fd-sub";
      p.textContent = (metBudget.length ? "Zonder budget: " : "Nog geen budgetten ingesteld. Uitgaven deze maand: ") + zonder.map((r) => `${r.categorie} ${eur(r.besteed)}`).join(" · ");
      el.append(p);
    }
  });

  dash.draw("partijen", (sel) => {
    const t = dash.data("transacties");
    const seen = new Map();
    if (t.status === "ok") for (const r of t.data) if (!seen.has(r.sleutel)) seen.set(r.sleutel, r);
    const list = [...seen.values()].sort((a, b) => a.tegenpartij.localeCompare(b.tegenpartij, "nl"));
    sel.replaceChildren(new Option("Kies een tegenpartij…", ""), ...list.map((r) => new Option(`${r.tegenpartij} (${r.categorie})`, r.sleutel)));
    sel.value = FIN.party && seen.has(FIN.party) ? FIN.party : "";
    sel.onchange = () => {
      FIN.party = sel.value;
      const hit = seen.get(sel.value);
      if (hit) document.querySelectorAll("#regel-cat").forEach((s) => { s.value = hit.categorie; });
    };
  });

  // ---- Transaction filters ----
  FIN.limit = FIN.limit || 100;
  function filterState() {
    const g = (id) => { const el = document.querySelector(id); return el ? el.value : ""; };
    return { zoek: g("#tx-zoek").trim().toLowerCase(), soort: g("#tx-soort") || "uitgaven", cat: g("#tx-cat"), periode: g("#tx-periode") || "3" };
  }
  function filtered() {
    const d = dash.data("transacties");
    if (d.status !== "ok") return null;
    const f = filterState(), all = d.data;
    const maxD = all.length ? all[0].datum : "";
    let van = "", tot = "9999";
    if (maxD) {
      const y = +maxD.slice(0, 4), m = +maxD.slice(5, 7);
      const back = (n) => { const dt = new Date(Date.UTC(y, m - 1 - (n - 1), 1)); return dt.toISOString().slice(0, 7); };
      if (f.periode === "1" || f.periode === "3" || f.periode === "12") van = back(+f.periode);
      else if (f.periode === "jaar") van = String(y);
      else if (f.periode === "vorigjaar") { van = String(y - 1); tot = String(y - 1) + "-12-31"; }
    }
    if (f.periode === "kpi" || f.periode === "kpi12") {
      const k = dash.data("kpi");
      const km = k.status === "ok" && k.data[0] ? k.data[0].maand : "";
      if (km) {
        const ky = +km.slice(0, 4), kmo = +km.slice(5, 7);
        van = f.periode === "kpi" ? k.data[0].van : new Date(Date.UTC(ky, kmo - 12, 1)).toISOString().slice(0, 7);
        tot = km + "-31";
      }
    }
    const rows = all.filter((t) =>
      t.datum >= van && t.datum <= tot &&
      (f.soort === "alles" || t.soort === f.soort || (f.soort === "beide" && t.soort !== "intern")) &&
      (!f.cat || t.categorie === f.cat) &&
      (!f.zoek || (t.tegenpartij + " " + t.omschrijving).toLowerCase().includes(f.zoek)));
    return { rows, f, van, tot, maxD };
  }
  function redrawTx() { ["tx-tabel", "tx-som-bedrag", "tx-som-tekst", "tx-verdeling", "tx-meer-tekst"].forEach((n) => dash.draw(n)); }
  document.querySelectorAll("#tx-filters").forEach((form) => {
    form.addEventListener("input", () => { FIN.limit = 100; redrawTx(); });
    form.addEventListener("change", () => { FIN.limit = 100; redrawTx(); });
    form.addEventListener("submit", (ev) => ev.preventDefault());
    form.addEventListener("reset", () => setTimeout(() => { FIN.limit = 100; redrawTx(); }, 0));
  });
  document.querySelectorAll("#tx-meer").forEach((b) => b.addEventListener("click", () => { FIN.limit += 200; dash.draw("tx-tabel"); dash.draw("tx-meer-tekst"); }));
  document.querySelectorAll("#periodekeuze [data-kpi]").forEach((b) => b.addEventListener("click", () => dash.setParams({ kpi_periode: b.dataset.kpi })));
  dash.onData(() => {
    const k = String(dash.params().kpi_periode || "1");
    document.querySelectorAll("#periodekeuze [data-kpi]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kpi === k)));
  });
  function openFromCard(card) {
    const set = (id, v) => document.querySelectorAll(id).forEach((el) => { el.value = v; });
    set("#tx-soort", card.dataset.soort); set("#tx-periode", card.dataset.periode); set("#tx-cat", ""); set("#tx-zoek", "");
    FIN.limit = 100; redrawTx();
    document.querySelectorAll("#uitg-zoek").forEach((i) => { i.value = ""; }); FIN.uitgLimit = 150;
    toonTab("uitgaven"); window.scrollTo({ top: 0 });
  }
  document.querySelectorAll(".fd-card-link").forEach((card) => {
    card.addEventListener("click", () => openFromCard(card));
    card.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openFromCard(card); } });
  });
  function setCat(c) {
    document.querySelectorAll("#tx-cat").forEach((s) => { s.value = s.value === c ? "" : c; });
    FIN.limit = 100; redrawTx();
  }

  dash.draw("tx-som-bedrag", (el) => {
    const r = filtered();
    el.classList.toggle("dash-skeleton", !r && dash.data("transacties").status === "loading");
    if (!r) { el.textContent = "—"; return; }
    const som = r.rows.reduce((s, t) => s + t.bedrag, 0);
    el.textContent = r.f.soort === "uitgaven" ? eur(-som) : signed(som);
  });
  dash.draw("tx-som-tekst", (el) => {
    const r = filtered();
    if (!r) { el.textContent = ""; return; }
    const n = r.rows.length;
    const per = r.f.periode === "alles" ? "in alle afschriften" : r.f.periode === "kpi" && r.van ? (r.van === r.tot.slice(0, 7) ? `in ${mLong(r.van)}` : `van ${mLong(r.van)} t/m ${mLong(r.tot.slice(0, 7))}`) : r.f.periode === "kpi12" && r.van ? `van ${mLong(r.van)} t/m ${mLong(r.tot.slice(0, 7))}` : r.van ? `sinds ${r.van.length === 4 ? "1 januari " + r.van : mLong(r.van)}` : "";
    const wat = { uitgaven: "uitgegeven", inkomsten: "ontvangen", intern: "netto tussen eigen rekeningen en sparen", alles: "netto", beide: "saldo inkomsten min uitgaven" }[r.f.soort];
    el.textContent = `${wat} ${per}${r.f.periode === "vorigjaar" ? " t/m 31 december" : ""} · ${n} ${n === 1 ? "transactie" : "transacties"}${r.f.cat ? " in " + r.f.cat : ""}${r.f.zoek ? ` met „${r.f.zoek}”` : ""}`;
  });
  dash.draw("tx-verdeling", (el) => {
    el.replaceChildren();
    const r = filtered();
    if (!r || !r.rows.length) return;
    const per = new Map();
    for (const t of r.rows) per.set(t.categorie, (per.get(t.categorie) || 0) + t.bedrag);
    const gemengd = r.f.soort === "beide" || r.f.soort === "alles";
    const sign = r.f.soort === "uitgaven" ? -1 : 1;
    const lijst = [...per].map(([c, v]) => [c, v * sign]).filter(([, v]) => (gemengd ? v !== 0 : v > 0)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, gemengd ? 12 : 10);
    const max = lijst.length ? Math.abs(lijst[0][1]) : 1;
    for (const [c, v] of lijst) {
      const row = document.createElement("div");
      row.className = "fd-brow fd-click" + (r.f.cat === c ? " fd-on" : "");
      row.tabIndex = 0; row.setAttribute("role", "button");
      row.setAttribute("aria-label", `Filter op ${c}`);
      const n = document.createElement("span"); n.className = "n"; n.append(icon(CAT_ICON[c] || "dots"), document.createTextNode(c));
      const val = document.createElement("span"); val.className = "v"; val.textContent = gemengd ? signed(v) : eur(v);
      const bar = document.createElement("div"); bar.className = "fd-bar";
      const fill = document.createElement("span"); fill.style.width = (Math.abs(v) / max) * 100 + "%"; fill.style.background = (gemengd ? v < 0 : sign < 0) ? dash.colors[1] : dash.colors[0];
      bar.append(fill); row.append(n, val, bar);
      row.addEventListener("click", () => setCat(c));
      row.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setCat(c); } });
      el.append(row);
    }
  });
  dash.draw("tx-tabel", (tb) => {
    const d = dash.data("transacties");
    tb.replaceChildren();
    const r = filtered();
    if (!r || !r.rows.length) return tableMsg(tb, 5, d, "Geen transacties met deze filters.");
    for (const t of r.rows.slice(0, FIN.limit)) {
      const tr = tb.insertRow();
      tr.dataset.key = encodeURIComponent(t.key);
      tr.className = "fd-click";
      tr.addEventListener("click", () => openDetail(t.key));
      tr.insertCell().textContent = dShort(t.datum) + " " + t.datum.slice(0, 4);
      const c1 = tr.insertCell(); c1.className = "l"; c1.append(partyLabel(t.tegenpartij));
      const c2 = tr.insertCell(); c2.className = "l fd-wrap"; c2.textContent = t.omschrijving.length > 70 ? t.omschrijving.slice(0, 70) + "…" : t.omschrijving;
      const c3 = tr.insertCell(); c3.className = "l"; c3.append(catLabel(t.categorie));
      const c4 = tr.insertCell(); c4.textContent = signed(t.bedrag, eur2);
      if (t.bedrag > 0) c4.style.color = "var(--color-ok)";
    }
  });
  dash.draw("tx-meer-tekst", (el) => {
    const r = filtered();
    const n = r ? r.rows.length : 0;
    el.textContent = n > FIN.limit ? `${FIN.limit} van ${n} getoond.` : n ? `Alle ${n} getoond.` : "";
    document.querySelectorAll("#tx-meer").forEach((b) => { b.hidden = n <= FIN.limit; });
  });

  // ---- Review queue ----
  dash.draw("review", (tb) => {
    const d = dash.data("transacties"), inst = dash.data("instellingen");
    tb.replaceChildren();
    if (d.status !== "ok") return tableMsg(tb, 6, d, "");
    const cfg = inst.status === "ok" && inst.data[0] ? inst.data[0] : {};
    const twijfel = parseJ(cfg.twijfel) || {};
    const regels = parseJ(cfg.regels) || {};
    const g = new Map();
    for (const t of d.data) {
      const tw = twijfel[t.sleutel];
      if (regels[t.sleutel] || !(tw || t.bron === "standaard")) continue;
      if (!g.has(t.sleutel)) g.set(t.sleutel, { sleutel: t.sleutel, naam: t.tegenpartij, n: 0, som: 0, tw, cat: t.categorie });
      const o = g.get(t.sleutel); o.n++; o.som += t.bedrag;
    }
    const lijst = [...g.values()].sort((a, b) => (!!b.tw - !!a.tw) || Math.abs(b.som) - Math.abs(a.som));
    FIN.reviewCount = lijst.length;
    if (!lijst.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = "l"; td.textContent = "Niets te beoordelen."; return; }
    for (const o of lijst.slice(0, 25)) {
      const tr = tb.insertRow();
      tr.insertCell().append(partyLabel(o.naam));
      tr.insertCell().textContent = String(o.n);
      tr.insertCell().textContent = signed(o.som);
      const w = tr.insertCell(); w.className = "l fd-wrap"; w.textContent = o.tw ? o.tw.vraag : "Niet herkend";
      const c = tr.insertCell(); c.className = "l";
      const sel = document.createElement("select"); sel.className = "dash-select"; sel.setAttribute("aria-label", "Categorie voor " + o.naam);
      document.querySelectorAll("#regel-cat option").forEach((op) => sel.append(new Option(op.value, op.value)));
      sel.value = (o.tw && o.tw.suggestie) || o.cat;
      c.append(sel);
      const b = tr.insertCell();
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Opslaan";
      btn.addEventListener("click", () => saveSettings((cfg) => { cfg.regels[o.sleutel] = sel.value; if (cfg.twijfel) delete cfg.twijfel[o.sleutel]; }, `${o.naam} staat nu onder ${sel.value}.`));
      b.append(btn);
    }
  });
  dash.draw("review-meer", (el) => {
    dash.data("transacties"); dash.data("instellingen");
    const n = FIN.reviewCount || 0;
    el.textContent = n > 25 ? `De 25 belangrijkste van ${n} getoond. Na opslaan schuift de volgende op.` : "";
  });

  // ---- Trips ----
  const LANDEN = { ESP: "Spanje", PRT: "Portugal", BRA: "Brazilië", ARG: "Argentinië", GRC: "Griekenland", CZE: "Tsjechië", POL: "Polen", DEU: "Duitsland", BEL: "België", FRA: "Frankrijk", ITA: "Italië", MLT: "Malta", HRV: "Kroatië", AUT: "Oostenrijk", LUX: "Luxemburg", IRL: "Ierland", GBR: "Verenigd Koninkrijk", USA: "Verenigde Staten" };
  function landOf(t) { const m = (t.omschrijving || "").match(/, ([A-Z]{3}), /) || (t.tegenpartij || "").match(/ (GRC|ESP|CZE|POL|DEU|AUT|BEL|FRA|ITA|PRT|MLT|HRV|BRA|ARG|LUX|GBR|USA|IRL)$/i); return m ? m[1].toUpperCase() : ""; }
  function reizenCfg() { const i = dash.data("instellingen"); return (i.status === "ok" && i.data[0] && parseJ(i.data[0].reizen)) || []; }
  function reisTx(r, all) {
    const extra = new Set(r.extra || []), uit = new Set(r.uitsluiten || []);
    return all.filter((t) => !uit.has(t.key) && (extra.has(t.key) || (t.datum >= r.van && t.datum <= r.tot && t.soort !== "intern" && t.categorie !== "Abonnementen" && (t.categorie === "Vakantie en reizen" || (landOf(t) && landOf(t) !== "NLD") || (t.rekening || "").startsWith("CC")))));
  }
  const dKort = (k) => tf.utcFormat("%e %b %Y")(parseD(k)).trim();
  function periode(van, tot) { return van.slice(0, 4) === tot.slice(0, 4) ? `${dShort(van)} – ${dShort(tot)} ${tot.slice(0, 4)}` : `${dKort(van)} – ${dKort(tot)}`; }
  function wijzigReis(id, fn, msg) { saveSettings((c) => { c.reizen = (c.reizen || []).map((r) => (r.id === id ? fn({ ...r, extra: [...(r.extra || [])], uitsluiten: [...(r.uitsluiten || [])] }) : r)).filter(Boolean); }, msg); }

  dash.draw("reizen-tabel", (tb) => {
    const d = dash.data("reizen");
    tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 8, d, "Nog geen reizen.");
    for (const r of d.data) {
      const tr = tb.insertRow();
      tr.dataset.key = encodeURIComponent(r.id);
      tr.className = "fd-click" + (FIN.reis === r.id ? " fd-sel" : "");
      tr.tabIndex = 0;
      const open = () => { FIN.reis = FIN.reis === r.id ? null : r.id; dash.draw("reizen-tabel"); dash.draw("reis-detail"); };
      tr.addEventListener("click", open);
      tr.addEventListener("keydown", (ev) => { if (ev.key === "Enter") open(); });
      tr.insertCell().textContent = r.naam;
      const c = tr.insertCell(); c.className = "l"; c.textContent = periode(r.van, r.tot);
      tr.insertCell().textContent = String(r.dagen);
      tr.insertCell().textContent = eur(r.vooraf);
      tr.insertCell().textContent = eur(r.ter_plekke);
      tr.insertCell().textContent = r.terug ? eur(r.terug) : "—";
      const t = tr.insertCell(); t.textContent = eur(r.totaal); t.style.fontWeight = "var(--cds-font-weight-medium)";
      tr.insertCell().textContent = eur(r.per_dag);
    }
  });

  dash.draw("reis-detail", (el) => {
    el.replaceChildren();
    const d = dash.data("transacties");
    const r = reizenCfg().find((x) => x.id === FIN.reis);
    if (!r || d.status !== "ok") return;
    const all = d.data, tx = reisTx(r, all), inReis = new Set(tx.map((t) => t.key));
    const box = document.createElement("div"); box.className = "fd-panel fd-reis";
    const h = document.createElement("h3"); h.textContent = `${r.naam} · ${periode(r.van, r.tot)}`; box.append(h);
    const groep = (titel, rows) => {
      if (!rows.length) return;
      const h4 = document.createElement("h4"); h4.textContent = `${titel} · ${signed(rows.reduce((s, t) => s + t.bedrag, 0))}`; box.append(h4);
      const wrap = document.createElement("div"); wrap.className = "fd-tablewrap";
      const tbl = document.createElement("table"); tbl.className = "fd-table fd-reis-tbl";
      for (const t of rows) {
        const tr = tbl.insertRow();
        tr.insertCell().textContent = dKort(t.datum);
        const a = tr.insertCell(); a.className = "l"; a.append(partyLabel(t.tegenpartij));
        const b = tr.insertCell(); b.className = "l fd-wrap"; b.textContent = t.omschrijving.length > 60 ? t.omschrijving.slice(0, 60) + "…" : t.omschrijving;
        const c = tr.insertCell(); c.textContent = signed(t.bedrag, eur2);
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Hoort er niet bij";
        btn.addEventListener("click", () => wijzigReis(r.id, (x) => { x.extra = x.extra.filter((k) => k !== t.key); if (!x.uitsluiten.includes(t.key)) x.uitsluiten.push(t.key); return x; }, `${t.tegenpartij} hoort niet meer bij ${r.naam}.`));
        tr.insertCell().append(btn);
      }
      wrap.append(tbl); box.append(wrap);
    };
    const sorted = [...tx].sort((a, b) => (a.datum < b.datum ? -1 : 1));
    groep("Vooraf", sorted.filter((t) => t.datum < r.van));
    groep("Ter plekke", sorted.filter((t) => t.datum >= r.van && t.datum <= r.tot));
    groep("Na afloop", sorted.filter((t) => t.datum > r.tot));
    // candidates
    const steden = new Set();
    for (const t of tx) { const m = (t.omschrijving || "").match(/([A-Za-zÀ-ÿ' -]{4,}),\s*[0-9A-Z -]*,?\s*[A-Z]{3},/); if (m) m[1].toLowerCase().trim().split(/\s+/).filter((w) => w.length >= 4).forEach((w) => steden.add(w)); }
    (r.naam || "").toLowerCase().split(/\s+/).filter((w) => w.length >= 4).forEach((w) => steden.add(w));
    const woorden = ["vakantie", "vakansie", "camping", "vlucht", "vlieg", "appartement", "busje", "hotel", "hostel", "airbnb", "reis", "restbedrag", "borg", ...steden];
    const dag = (s) => Date.parse(s) / 864e5;
    const kand = all.filter((t) => !inReis.has(t.key) && !(r.uitsluiten || []).includes(t.key) && t.soort !== "intern" &&
      dag(t.datum) >= dag(r.van) - 240 && dag(t.datum) <= dag(r.tot) + 30 &&
      (woorden.some((w) => (t.omschrijving + " " + t.tegenpartij).toLowerCase().includes(w)) || (t.categorie === "Tikkie en betaalverzoeken" && dag(t.datum) >= dag(r.van) - 3 && dag(t.datum) <= dag(r.tot) + 7)))
      .sort((a, b) => (a.datum < b.datum ? -1 : 1)).slice(0, 20);
    const h4 = document.createElement("h4"); h4.textContent = kand.length ? "Hoort dit er misschien ook bij?" : "Geen andere betalingen gevonden die bij deze reis lijken te horen."; box.append(h4);
    if (kand.length) {
      const wrap = document.createElement("div"); wrap.className = "fd-tablewrap";
      const tbl = document.createElement("table"); tbl.className = "fd-table fd-reis-tbl";
      for (const t of kand) {
        const tr = tbl.insertRow();
        tr.insertCell().textContent = dKort(t.datum);
        const a = tr.insertCell(); a.className = "l"; a.append(partyLabel(t.tegenpartij));
        const b = tr.insertCell(); b.className = "l fd-wrap"; b.textContent = t.omschrijving.length > 60 ? t.omschrijving.slice(0, 60) + "…" : t.omschrijving;
        const c = tr.insertCell(); c.textContent = signed(t.bedrag, eur2);
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Toevoegen";
        btn.addEventListener("click", () => wijzigReis(r.id, (x) => { x.uitsluiten = x.uitsluiten.filter((k) => k !== t.key); if (!x.extra.includes(t.key)) x.extra.push(t.key); return x; }, `${t.tegenpartij} hoort nu bij ${r.naam}.`));
        tr.insertCell().append(btn);
      }
      wrap.append(tbl); box.append(wrap);
    }
    const del = document.createElement("button"); del.type = "button"; del.className = "fd-btn fd-btn-small fd-btn-danger"; del.textContent = "Reis verwijderen";
    del.addEventListener("click", () => {
      if (del.dataset.zeker) { FIN.reis = null; wijzigReis(r.id, () => null, `${r.naam} is verwijderd.`); return; }
      del.dataset.zeker = "1"; del.textContent = "Klik nogmaals om te verwijderen";
    });
    const p = document.createElement("p"); p.style.margin = "0"; p.append(del); box.append(p);
    el.append(box);
  });

  dash.draw("reis-suggesties", (el) => {
    el.replaceChildren();
    const d = dash.data("transacties");
    if (d.status !== "ok") return;
    const reizen = reizenCfg();
    const dag = (s) => Date.parse(s) / 864e5;
    const bt = d.data.filter((t) => t.soort !== "intern" && t.categorie !== "Abonnementen" && landOf(t) && landOf(t) !== "NLD" && !reizen.some((r) => t.datum >= r.van && t.datum <= r.tot)).sort((a, b) => (a.datum < b.datum ? -1 : 1));
    const clusters = [];
    for (const t of bt) {
      const c = clusters[clusters.length - 1];
      if (c && dag(t.datum) - dag(c.tot) <= 3) { c.tot = t.datum; c.tx.push(t); } else clusters.push({ van: t.datum, tot: t.datum, tx: [t] });
    }
    const goed = clusters.filter((c) => c.tx.length >= 3 && c.tot !== c.van).reverse().slice(0, 8);
    if (!goed.length) return;
    const lbl = document.createElement("span"); lbl.textContent = "Gevonden in je afschriften:"; el.append(lbl);
    const wrap = document.createElement("div"); wrap.className = "fd-sugg";
    for (const c of goed) {
      const tel = {}; for (const t of c.tx) tel[landOf(t)] = (tel[landOf(t)] || 0) + 1;
      const land = Object.entries(tel).sort((a, b) => b[1] - a[1])[0][0];
      const naam = `${LANDEN[land] || land} ${tf.utcFormat("%B %Y")(parseD(c.van))}`;
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "fd-btn fd-btn-small";
      btn.textContent = `${naam} · ${periode(c.van, c.tot)} · ${eur(-c.tx.reduce((s, t) => s + t.bedrag, 0))}`;
      btn.addEventListener("click", () => {
        document.querySelectorAll("#reis-naam").forEach((i) => { i.value = naam; });
        document.querySelectorAll("#reis-van").forEach((i) => { i.value = c.van; });
        document.querySelectorAll("#reis-tot").forEach((i) => { i.value = c.tot; });
        document.querySelectorAll("#reis-naam").forEach((i) => i.focus());
      });
      wrap.append(btn);
    }
    el.append(wrap);
  });

  document.querySelectorAll("#reis-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const naam = f.querySelector("#reis-naam").value.trim(), van = f.querySelector("#reis-van"), tot = f.querySelector("#reis-tot");
    const ok = (i) => i.value && i.validity.valid;
    if (!naam || !ok(van) || !ok(tot) || van.value > tot.value) { FIN.save = { error: "Vul een naam en een geldige eerste en laatste dag in." }; dash.draw("save-status"); return; }
    const id = "r" + Date.now().toString(36);
    FIN.reis = id;
    saveSettings((c) => { c.reizen = [...(c.reizen || []), { id, naam, van: van.value, tot: tot.value, extra: [], uitsluiten: [] }]; }, `${naam} is toegevoegd. Kijk bij de details of er nog betalingen vooraf bij horen.`).then(() => { f.reset(); });
  }));

  // ---- Tabs ----
  function toonTab(naam) {
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === naam)));
    document.querySelectorAll("#overzicht").forEach((el) => { el.hidden = naam !== "overzicht"; });
    document.querySelectorAll("#verbeteringen").forEach((el) => { el.hidden = naam !== "verbeteringen"; });
    document.querySelectorAll("#vermogen").forEach((el) => { el.hidden = naam !== "vermogen"; });
    document.querySelectorAll("#uitgaven").forEach((el) => { el.hidden = naam !== "uitgaven"; });
    dash.setLink(naam);
  }
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => toonTab(b.dataset.tab)));
  // The app opens on Uitgaven (a link to another tab, e.g. #vermogen, still works)
  toonTab(["#overzicht", "#verbeteringen", "#vermogen", "#uitgaven"].includes(location.hash) ? location.hash.slice(1) : "uitgaven");
  function naarTransacties(cat, zoek) {
    const set = (id, v) => document.querySelectorAll(id).forEach((el) => { el.value = v; });
    set("#tx-soort", "uitgaven"); set("#tx-periode", "3"); set("#tx-cat", cat || ""); set("#tx-zoek", zoek || "");
    FIN.limit = 100; redrawTx();
    document.querySelectorAll("#uitg-zoek").forEach((i) => { i.value = zoek || cat || ""; }); FIN.uitgLimit = 150;
    document.querySelectorAll("#uitgaven").forEach((s) => s.classList.add("uitg-zoek-aan"));
    toonTab("uitgaven"); dash.draw("uitg-lijst");
    document.querySelectorAll("#uitg-zoek").forEach((i) => i.scrollIntoView({ block: "center" }));
  }

  dash.draw("bespaar-kop", (el) => {
    el.replaceChildren();
    const b = dash.data("bespaar"), k = dash.data("maanden");
    if (b.status !== "ok" || k.status !== "ok") { el.textContent = b.status === "error" ? "Kon niet laden." : "—"; return; }
    const ms = k.data.slice(-4, -1).length === 3 ? k.data.slice(-4, -1) : k.data.slice(-3);
    const saldo = ms.reduce((s, m) => s + m.saldo, 0) / Math.max(1, ms.length);
    const tot = b.data.reduce((s, r) => s + r.besparing, 0);
    const p1 = document.createElement("p");
    p1.append("Samen ongeveer ");
    const big = document.createElement("span"); big.className = "fd-big"; big.textContent = eur(tot); p1.append(big);
    p1.append(" per maand, of " + eur(tot * 12) + " per jaar.");
    const p2 = document.createElement("p"); p2.className = "fd-sub";
    p2.textContent = saldo < 0 ? `Nu ${eur(-saldo)}/mnd tekort; met deze tips ${tot >= -saldo ? "uit de min" : eur(-saldo - tot) + " tekort"}.` : `Nu ${eur(saldo)}/mnd over; met deze tips ${eur(saldo + tot)}.`;
    el.append(p1, p2);
  });

  // Tips follow the last 3 full months, so they change by themselves every month. Remember last month's
  // tips (on this device) to mark what is new, what is still there and what you fixed.
  function tipGeschiedenis(rows) {
    if (!rows.length) return null;
    const eind = rows[0].eind, ids = rows.map((x) => x.id);
    let h = {}; try { h = JSON.parse(localStorage.getItem("tips_hist") || "{}") || {}; } catch (e) {}
    if (!h.huidig || h.huidig.eind !== eind) { if (h.huidig && h.huidig.eind < eind) h.vorig = h.huidig; h.huidig = { eind, ids, titels: {} }; }
    else h.huidig.ids = ids;
    for (const x of rows) h.huidig.titels[x.id] = x.titel;
    try { localStorage.setItem("tips_hist", JSON.stringify(h)); } catch (e) {}
    return h;
  }
  dash.draw("bespaar-tips", (el) => {
    el.replaceChildren();
    const b = dash.data("bespaar");
    if (b.status !== "ok") return;
    const h = tipGeschiedenis(b.data), vorig = h && h.vorig ? new Set(h.vorig.ids) : null;
    if (b.data.length) {
      const per = document.createElement("p"); per.className = "fd-sub";
      per.textContent = `${mShort(b.data[0].van)} – ${mShortY(b.data[0].eind)}, vergeleken met het jaar ervoor. Wordt elke maand bijgewerkt.`;
      el.append(per);
    }
    if (vorig) {
      const weg = [...vorig].filter((id) => !b.data.some((x) => x.id === id));
      if (weg.length) {
        const ok = document.createElement("p"); ok.className = "fd-tip-opgelost";
        ok.textContent = "✓ Opgelost sinds vorige maand: " + weg.map((id) => (h.vorig.titels && h.vorig.titels[id]) || id).join(", ");
        el.append(ok);
      }
    }
    if (!b.data.length) { const p = document.createElement("p"); p.className = "fd-empty"; p.textContent = "Geen opvallende uitgaven gevonden. Goed bezig!"; return el.append(p); }
    for (const r of b.data) {
      const card = document.createElement("div"); card.className = "fd-panel fd-tip-kaart";
      const h = document.createElement("h4"); h.textContent = r.titel;
      if (vorig) { const lbl = document.createElement("span"); lbl.className = "fd-tip-lbl" + (vorig.has(r.id) ? "" : " nieuw"); lbl.textContent = vorig.has(r.id) ? "nog steeds" : "nieuw"; h.append(" ", lbl); }
      // A rise is bad news (red, "+ € … meer"); the other tips show what you could save (green)
      const bs = document.createElement("span");
      if (r.soort === "categorie") { bs.className = "fd-bespaar fd-gestegen"; bs.textContent = "+ " + eur(r.besparing) + " per maand meer"; }
      else { bs.className = "fd-bespaar"; bs.textContent = "± " + eur(r.besparing) + " per maand te besparen"; }
      const p = document.createElement("p"); p.textContent = r.uitleg;
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Bekijk de transacties";
      btn.addEventListener("click", () => naarTransacties(r.cat, r.zoek));
      const pb = document.createElement("p"); pb.append(btn);
      card.append(h, bs, p, pb); el.append(card);
    }
  });

  dash.draw("bespaar-abo", (el) => {
    el.replaceChildren();
    const v = dash.data("vaste_lasten");
    if (v.status !== "ok") return;
    const abo = v.data.filter((r) => (r.status === "actief" || r.status === "nieuw") && !r.verborgen && ["Abonnementen", "Telefoon en internet", "Vrije tijd", "Sport"].includes(r.categorie));
    if (!abo.length) { const p = document.createElement("p"); p.className = "fd-empty"; p.textContent = "Geen lopende abonnementen gevonden."; return el.append(p); }
    const tot = abo.reduce((s, r) => s + r.per_maand, 0);
    const intro = document.createElement("p"); intro.className = "fd-sub";
    intro.textContent = `${abo.length} lopend: ${eur2(tot)}/mnd, ${eur(tot * 12)}/jaar.`;
    el.append(intro);
    const wrap = document.createElement("div"); wrap.className = "fd-tablewrap";
    const tbl = document.createElement("table"); tbl.className = "fd-table";
    const head = tbl.createTHead().insertRow();
    ["Abonnement", "Per maand", "Per jaar", "Signaal"].forEach((t, i) => { const th = document.createElement("th"); th.textContent = t; if (i === 0 || i === 3) th.className = "l"; head.append(th); });
    const tb = tbl.createTBody();
    const streaming = abo.filter((r) => /disney|netflix|hbo|max|videoland|viaplay|prime|crunchyroll|spotify|youtube|apple/i.test(r.tegenpartij));
    for (const r of [...abo].sort((a, b) => b.per_maand - a.per_maand)) {
      const tr = tb.insertRow();
      tr.insertCell().append(partyLabel(r.tegenpartij));
      tr.insertCell().textContent = eur2(r.per_maand);
      tr.insertCell().textContent = eur(r.per_maand * 12);
      const s = tr.insertCell(); s.className = "l fd-wrap";
      const chip = (txt, cls) => { const c = document.createElement("span"); c.className = "fd-chip " + cls; c.textContent = txt; s.append(c); };
      if (r.stijging > 0) chip(`+${eur2(r.stijging)} duurder`, "fd-chip-bad");
      if (streaming.length > 1 && streaming.includes(r)) chip("Dubbele streaming", "fd-chip-warn");
      if (r.per_maand * 12 > 200 && !(r.stijging > 0)) chip("Groot bedrag per jaar: nog nodig?", "fd-chip-muted");
    }
    wrap.append(tbl); el.append(wrap);
  });

  dash.draw("verwacht-tot", (el) => { const d = dash.data("verwacht"); el.textContent = d.status === "ok" ? eur2(d.data.reduce((s, r) => s + r.bedrag, 0)) : "—"; });
  dash.draw("verwacht-tabel", (tb) => {
    const d = dash.data("verwacht"); tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 5, d, "Geen vaste afschrijvingen verwacht.");
    for (const r of d.data) {
      const tr = tb.insertRow();
      tr.insertCell().textContent = dKort(r.datum);
      const a = tr.insertCell(); a.className = "l"; a.append(partyLabel(r.naam));
      const b = tr.insertCell(); b.className = "l"; b.append(catLabel(r.categorie));
      tr.insertCell().textContent = "−" + eur2(r.bedrag);
      const c = tr.insertCell(); c.className = "l"; c.textContent = r.opmerking || "";
    }
  });

  // ---- Vermogen ----
  const rekNaam = (a) => { const i = dash.data("instellingen"); const m = (i.status === "ok" && i.data[0] && parseJ(i.data[0].rekening_namen)) || {}; return (m[a.slice(-4)] || "Rekening") + " …" + a.slice(-4); };
  const T212_RENTE_STANDAARD = 2.5; // % per year on EUR, Trading 212 Markets Ltd (CySEC), Nov 2026
  const renteNu = () => { const i = dash.data("instellingen"); const v = i.status === "ok" && i.data[0] ? Number(parseJ(i.data[0].t212_rente)) : NaN; return isFinite(v) && v >= 0 ? v : T212_RENTE_STANDAARD; };
  const spaarSchatting = () => {
    const v = dash.data("vermogen"); if (v.status !== "ok") return null;
    const l = [...v.data].filter((r) => r.spaargeld != null && r.spaargeld !== "").sort((a, b) => (a.datum < b.datum ? 1 : -1))[0];
    if (!l) return null;
    const basis = Number(l.spaargeld) || 0, dagen = Math.max(0, Math.floor((Date.now() - Date.parse(l.datum)) / 864e5)), r = renteNu() / 100;
    const nu = basis * Math.pow(1 + r / 365, dagen);
    return { basis, nu, rente: nu - basis, dagen, datum: l.datum, pm: (nu * r) / 12, r };
  };
  const vmNieuw = (a, b) => (a.datum + (a.tijd || "") < b.datum + (b.tijd || "") ? 1 : -1);
  const vmLaatste = () => { const v = dash.data("vermogen"); return v.status === "ok" && v.data.length ? [...v.data].sort(vmNieuw)[0] : null; };
  const vmPosStand = () => { const v = dash.data("vermogen"); return v.status === "ok" ? [...v.data].filter((r) => parseJ(r.posities)).sort(vmNieuw)[0] || null : null; };
  const raboTotaal = () => { const r = dash.data("rekeningen"); return r.status === "ok" ? r.data.reduce((s, x) => s + x.saldo, 0) : null; };
  const vmText = (name, fn) => dash.draw(name, (el) => { const v = fn(); el.textContent = v == null ? "—" : v; });
  vmText("vm-rabo", () => { const t = raboTotaal(); return t == null ? null : eur(t); });
  const belegdNu = () => { const b = dash.data("belegd_nu"); if (b.status === "ok" && typeof b.data === "number") return b.data; const l = vmLaatste(); return l ? Number(l.beleggingen) || 0 : null; };
  const koersInfo = () => {
    const p = dash.data("posities_nu"), k = dash.data("koersen");
    const live = p.status === "ok" ? p.data.filter((r) => r.live) : [];
    const fondsen = p.status === "ok" ? p.data.filter((r) => r.symbool) : [];
    const datum = live.reduce((m, r) => (r.koersdatum > m ? r.koersdatum : m), "");
    return { k, live, fondsen, datum, fouten: k.status === "ok" ? k.data.filter((r) => r.fout) : [] };
  };
  vmText("vm-beleg", () => { const v = belegdNu(); return v == null ? null : eur(v); });
  vmText("vm-t212-totaal", () => { const b = belegdNu(), s2 = spaarSchatting(); return b == null && !s2 ? null : eur((b || 0) + (s2 ? s2.nu : 0)); });
  vmText("vm-t212-sub", () => {
    const l = vmLaatste(), a = l && parseJ(l.account);
    if (!a || !isFinite(Number(a.rendement)) || !Number(a.waarde)) return "beleggingen + cash";
    const r = Number(a.rendement), p = Number(a.rendement_pct);
    return `${r >= 0 ? "▲" : "▼"} ${eur(Math.abs(r))}${isFinite(p) && p ? ` (${String(Math.abs(p).toFixed(1)).replace(".", ",")}%)` : ""} rendement`;
  });
  vmText("vm-spaar", () => { const s2 = spaarSchatting(); return s2 ? eur2(s2.nu) : null; });
  vmText("vm-rente-sub", () => { const s2 = spaarSchatting(); if (!s2) return "nog geen stand"; if (!s2.dagen) return `± ${eur2(s2.pm)} rente/mnd`; return `incl. ${eur2(s2.rente)} rente sinds ${dKort(s2.datum)}`; });
  dash.onData(() => { const i = document.querySelector("#vm-rente-in"); if (i && document.activeElement !== i) i.value = String(renteNu()); });
  vmText("vm-datum", () => {
    const l = vmLaatste(); if (!l) return "nog niet ingevuld";
    const i = koersInfo();
    if (!parseJ(l.posities)) return `ingevuld op ${dKort(l.datum)}${l.tijd ? " " + l.tijd : ""}`;
    if (l.bron === "api" && !i.live.length) return `automatisch, ${dKort(l.datum)}${l.tijd ? " " + l.tijd : ""}`;
    if (!i.live.length) return "stand van " + dKort(l.datum) + (i.k.status === "loading" ? " · koersen laden…" : "");
    return `${signed(belegdNu() - (Number(l.beleggingen) || 0), eur)} sinds stand`;
  });
  vmText("vm-koers-status", () => {
    const i = koersInfo();
    if (i.k.nokey) return "";
    if (i.k.status === "loading" || i.k.refreshing) return "Koersen ophalen bij Alpha Vantage (± 20 seconden)…";
    if (i.k.status === "connect") return "";
    if (i.k.status === "declined") return "";
    if (i.k.status === "error") return "Koersen niet opgehaald: " + (i.k.message || "onbekende fout") + ". De waarden van je laatste stand blijven staan.";
    if (i.k.status !== "ok") return "";
    const mis = i.fondsen.length - i.live.length;
    return `Koersen ${dKort(i.datum)}: ${i.live.length}/${i.fondsen.length}` + (mis > 0 && i.fouten.length && /limit|rate|requests per day/i.test(i.fouten[0].fout) ? " (daglimiet bereikt)" : "");
  });
  document.querySelectorAll("#vm-koers-ververs").forEach((b) => b.addEventListener("click", () => dash.refresh("koersen")));
  vmText("vm-totaal", () => { const t = raboTotaal(), b = belegdNu(), s2 = spaarSchatting(); return t == null ? null : eur(t + (b || 0) + (s2 ? s2.nu : 0)); });
  vmText("vm-totaal-sub", () => (vmLaatste() ? "Rabobank + Trading 212" : "alleen Rabobank: koppel Trading 212 via het tandwiel"));
  // Sync badge: green check when the hourly GitHub stand is fresh, orange when it is late, grey when not linked yet
  dash.draw("vm-auto", (el) => {
    el.replaceChildren();
    const v = dash.data("vermogen"), auto = v.status === "ok" ? [...v.data].filter((r) => r.bron === "api").sort(vmNieuw)[0] : null;
    const badge = (soort, icoon, kop, tekst) => {
      const b = document.createElement("span"); b.className = "vm-sync vm-sync-" + soort; b.setAttribute("role", "status");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", icoon); svg.append(p);
      const k = document.createElement("b"); k.textContent = kop;
      b.append(svg, k);
      el.append(b);
      if (tekst) { const t = document.createElement("span"); t.className = "vm-sync-tekst"; t.textContent = tekst; el.append(t); }
    };
    if (!auto) return badge("uit", "M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "Niet gekoppeld", "Koppel via het tandwiel.");
    const uren = (Date.now() - Date.parse(`${auto.datum}T${auto.tijd || "00:00"}:00`)) / 36e5;
    const wanneer = `${dKort(auto.datum)}${auto.tijd ? " " + auto.tijd : ""}`;
    if (uren <= 3) return badge("ok", "M20 6L9 17l-5-5", `${wanneer}`, "");
    badge("oud", "M12 8v5M12 16h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", `${wanneer}`, "ouder dan 3 uur");
  });
  dash.draw("vm-rek-tabel", (tb) => {
    const d = dash.data("rekeningen"); tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 3, d, "Geen saldi gevonden. Upload je afschriften opnieuw om saldi te zien.");
    for (const r of d.data) { const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.rekening); tr.insertCell().textContent = rekNaam(r.rekening); const c = tr.insertCell(); c.className = "l"; c.textContent = dKort(r.datum); tr.insertCell().textContent = eur2(r.saldo); }
  });
  dash.draw("vm-hist-tabel", (tb) => {
    const d = dash.data("vermogen"); tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 4, d, "Nog geen stand.");
    for (const r of [...d.data].sort((a, b) => (a.datum < b.datum ? 1 : -1))) {
      const tr = tb.insertRow(); const b = Number(r.beleggingen) || 0, s2 = Number(r.spaargeld) || 0;
      tr.insertCell().textContent = dKort(r.datum); tr.insertCell().textContent = eur2(b); tr.insertCell().textContent = eur2(s2); tr.insertCell().textContent = eur2(b + s2);
    }
  });
  // Market hours (regular sessions, weekdays; public holidays not included)
  const BEURZEN = [
    { naam: "Amerikaanse beurs (NYSE/Nasdaq)", tz: "America/New_York", open: 9 * 60 + 30, dicht: 16 * 60 },
    { naam: "Europese beurs (Xetra)", tz: "Europe/Berlin", open: 9 * 60, dicht: 17 * 60 + 30 },
    { naam: "Londen (LSE)", tz: "Europe/London", open: 8 * 60, dicht: 16 * 60 + 30 }
  ];
  function beursStatus(b, moment) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: b.tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(moment).map((p) => [p.type, p.value]));
    const min = Number(parts.hour) * 60 + Number(parts.minute), werkdag = !["Sat", "Sun"].includes(parts.weekday);
    return werkdag && min >= b.open && min < b.dicht ? "open" : werkdag && min < b.open ? "nog niet open" : "dicht";
  }
  const lokaal = (b, minuten) => { const d = new Date(); const ref = new Intl.DateTimeFormat("en-US", { timeZone: b.tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d); const nu = Number(ref.find((p) => p.type === "hour").value) * 60 + Number(ref.find((p) => p.type === "minute").value); const t = new Date(d.getTime() + (minuten - nu) * 60000); return t.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }); };
  dash.draw("vm-markt", {
    mount(el) { const tick = () => { el.replaceChildren(); const nu = new Date(); BEURZEN.forEach((b) => { const st = beursStatus(b, nu); const kort = b.naam.split(" (")[0].replace("Amerikaanse beurs", "VS").replace("Europese beurs", "EU"); const c = document.createElement("span"); c.className = "vm-beurs" + (st === "open" ? " vm-beurs-open" : ""); c.title = `${b.naam}: ${st}`; c.setAttribute("aria-label", `${kort} ${st}`); c.textContent = kort; el.append(c); }); }; tick(); return setInterval(tick, 60000); },
    update() {},
    unmount(el, t) { clearInterval(t); }
  });
  dash.draw("vm-pos-tekst", (el) => {
    const l = vmPosStand(); const x = l && parseJ(l.account);
    if (!l || !x) { el.textContent = l ? "" : "Nog geen posities ingevuld."; return; }
    let markt = "";
    if (l.tijd) { const m = new Date(`${l.datum}T${l.tijd}:00`); const us = beursStatus(BEURZEN[0], m), eu = beursStatus(BEURZEN[1], m); markt = ` (toen: Amerikaanse beurs ${us}, Europese beurs ${eu}; ${us === "open" ? "koersen waren nog niet definitief voor die dag" : "slotkoersen van die dag"})`; }
    const open = (parseJ(l.orders) || []).filter((o) => o.status === "open");
    const ordTxt = open.length ? " · Open orders: " + open.map((o) => `${o.soort.toLowerCase()} ${o.naam} ${eur(o.bedrag)}`).join(", ") : "";
    el.replaceChildren(); const up = x.rendement >= 0;
    const b = document.createElement("b"); b.className = up ? "vm-plus" : "vm-min"; b.textContent = `${up ? "▲" : "▼"} ${signed(x.rendement, eur2)} (${NL.format(".1f")(x.rendement_pct)}%)`;
    el.append(b); if (ordTxt) el.append(ordTxt);
  });
  const VERD_KLEUR = { Aandeel: "var(--fd-verd-aandeel)", ETF: "var(--fd-verd-etf)" };
  document.querySelectorAll(".fd").forEach((el) => { el.style.setProperty("--fd-verd-aandeel", dash.colors[0]); el.style.setProperty("--fd-verd-etf", dash.colors[1] || dash.colors[0]); });
  const pct1 = NL.format(".1f");
  dash.draw("verd-tekst", (el) => {
    const d = dash.data("verdeling");
    el.classList.toggle("dash-skeleton", d.status === "loading");
    if (d.status !== "ok" || !d.data.length) { el.textContent = d.status === "error" ? "Verdeling niet beschikbaar: de posities konden niet worden geladen." : "—"; return; }
    const top = d.data.slice(0, 3), top3 = top.reduce((s, r) => s + r.aandeel_pct, 0);
    const los = d.data.filter((r) => r.soort === "Aandeel").reduce((s, r) => s + r.aandeel_pct, 0);
    el.textContent = `${pct1(los)}% losse aandelen, ${pct1(100 - los)}% ETF's.`;
  });
  dash.draw("verd-legend", (el) => {
    const d = dash.data("verdeling"); el.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return;
    for (const soort of ["Aandeel", "ETF"]) {
      const p = d.data.filter((r) => r.soort === soort).reduce((s, r) => s + r.aandeel_pct, 0);
      const s = document.createElement("span"); const i = document.createElement("i"); i.style.background = VERD_KLEUR[soort];
      s.append(i, `${soort === "ETF" ? "ETF" : "Aandelen"} ${pct1(p)}%`); el.append(s);
    }
  });
  dash.draw("verd-split", (el) => {
    const d = dash.data("verdeling"); el.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return;
    for (const soort of ["Aandeel", "ETF"]) {
      const p = d.data.filter((r) => r.soort === soort).reduce((s, r) => s + r.aandeel_pct, 0);
      const b = document.createElement("span"); b.style.width = p + "%"; b.style.background = VERD_KLEUR[soort]; b.title = `${soort === "ETF" ? "ETF's" : "Losse aandelen"}: ${pct1(p)}%`; el.append(b);
    }
  });
  dash.draw("verd-lijst", (el) => {
    const d = dash.data("verdeling"); el.replaceChildren();
    el.classList.toggle("dash-skeleton", d.status === "loading");
    if (d.status !== "ok" || !d.data.length) { const m = document.createElement("span"); m.className = "fd-sub"; m.textContent = d.status === "error" ? "Kon de verdeling niet laden." : d.status === "ok" ? "Nog geen posities ingevuld." : "—"; el.append(m); return; }
    const max = d.data[0].waarde || 1;
    for (const r of d.data) {
      const waar = "bedrijf=" + encodeURIComponent(r.bedrijf);
      const naam = partyLabel(r.bedrijf); naam.setAttribute("role", "listitem");
      const bar = document.createElement("div"); bar.className = "fd-verd-bar"; bar.style.width = (r.waarde / max) * 100 + "%"; bar.style.background = VERD_KLEUR[r.soort];
      const val = document.createElement("span"); val.className = "fd-verd-val";
      const w = document.createElement("b"); w.dataset.source = "verdeling"; w.dataset.field = "waarde"; w.dataset.where = waar; w.textContent = eur(r.waarde);
      const pc = document.createElement("span"); pc.dataset.source = "verdeling"; pc.dataset.field = "aandeel_pct"; pc.dataset.where = waar; pc.textContent = pct1(r.aandeel_pct) + "%";
      val.append(w, pc); el.append(naam, bar, val);
    }
  });
  dash.draw("vm-pos-tabel", (tb) => {
    tb.replaceChildren();
    const l = vmPosStand(), p = dash.data("posities_nu");
    const pos = p.status === "ok" && p.data.length ? p.data : (l ? parseJ(l.posities) || [] : []).map((x) => ({ positie: x.naam, waar: x.pie || "Los", stand: x.waarde, nu: x.waarde, winst: x.winst, verschil_pct: null }));
    if (!pos.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = "l"; td.textContent = "Nog geen posities ingevuld."; return; }
    // One list for "where is my money" and positions: colour stripe = share or ETF, pie chip, value, share of total, profit
    const totaal = pos.reduce((s, r) => s + (/^cash/i.test(r.positie) ? 0 : r.nu), 0) || 1;
    const isEtf = (n) => /vanguard|invesco|wisdomtree|ishares|etf/i.test(n);
    for (const r of [...pos].sort((a, b) => b.nu - a.nu)) {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.positie);
      tr.style.setProperty("--vm-kleur", VERD_KLEUR[isEtf(r.positie) ? "ETF" : "Aandeel"]);
      const nc = tr.insertCell(); nc.className = "vm-pos-naam"; nc.append(partyLabel(r.positie.replace(/\s*\([^)]*st\.\)\s*$/, "")));
      if (r.waar && r.waar !== "Los") { const p = document.createElement("span"); p.className = "vm-pie"; p.title = "In pie " + r.waar; p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg>'; p.append(r.waar); nc.append(p); }
      for (const o of parseJ(l && l.orders) || []) if (o.status === "open" && (r.waar === "Los") === !o.pie && r.positie.toLowerCase().startsWith(String(o.naam).toLowerCase().split(" ")[0])) { const c = document.createElement("span"); c.className = "fd-chip fd-chip-warn"; c.textContent = `${o.soort} ${eur(o.bedrag)} open`; nc.append(" ", c); }
      const w = tr.insertCell(); w.className = "l"; w.textContent = r.waar;
      const nu = tr.insertCell(); nu.className = "vm-pos-waarde"; nu.textContent = eur2(r.nu);
      const a = tr.insertCell(); a.className = "vm-pos-aandeel"; a.textContent = /^cash/i.test(r.positie) ? "" : pct1((r.nu / totaal) * 100) + "%";
      const up = r.winst >= 0, c = r.nu - r.winst;
      const g = tr.insertCell(); g.className = "vm-pos-winst " + (up ? "vm-plus" : "vm-min"); g.textContent = `${up ? "▲" : "▼"} ${eur2(Math.abs(r.winst))}`;
      const gp = tr.insertCell(); gp.className = "vm-pos-pct " + (up ? "vm-plus" : "vm-min"); gp.textContent = c > 0 ? NL.format(".1f")(Math.abs((r.winst / c) * 100)) + "%" : "";
    }
  });
  dash.draw("t212-tabel", (tb) => {
    const d = dash.data("t212_activiteit"); tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 5, d, "Nog geen Trading 212-export ingelezen.");
    for (const r of d.data) { const tr = tb.insertRow(); tr.dataset.key = r.maand; tr.insertCell().textContent = mLong(r.maand); tr.insertCell().textContent = eur2(r.rente); tr.insertCell().textContent = eur2(r.dividend); tr.insertCell().textContent = signed(r.resultaat, eur2); tr.insertCell().textContent = r.kosten ? eur2(r.kosten) : "—"; }
  });
  const t212Schatting = () => {
    const d = dash.data("t212_activiteit"); if (d.status !== "ok" || !d.data.length) return null;
    const l = d.data.find((r) => r.laatste_rente != null); if (!l) return null;
    const r = renteNu() / 100; return r > 0 ? { saldo: (l.laatste_rente * 365) / r, dag: l.laatste_dag, rente: l.laatste_rente } : null;
  };
  dash.draw("t212-tekst", (el) => {
    const d = dash.data("t212_activiteit");
    if (d.status !== "ok" || !d.data.length) { el.textContent = ""; return; }
    const som = (k) => d.data.reduce((s, r) => s + r[k], 0);
    const sch = t212Schatting();
    el.textContent = `Totaal: ${eur2(som("rente"))} rente, ${eur2(som("dividend"))} dividend, ${signed(som("resultaat"), eur2)} resultaat, ${eur2(som("kosten"))} kosten.`;
  });
  dash.draw("vm-stroom-tabel", (tb) => {
    const d = dash.data("t212_stromen"); tb.replaceChildren();
    if (d.status !== "ok" || !d.data.length) return tableMsg(tb, 4, d, "Geen overboekingen van of naar Trading 212 gevonden.");
    for (const r of d.data) { const tr = tb.insertRow(); tr.dataset.key = r.jaar; tr.insertCell().textContent = r.jaar; tr.insertCell().textContent = eur2(r.naar); tr.insertCell().textContent = eur2(r.van); const c = tr.insertCell(); c.textContent = signed(r.netto, eur2); }
  });
  dash.draw("vm-stroom-tekst", (el) => {
    const d = dash.data("t212_stromen");
    if (d.status !== "ok" || !d.data.length) { el.textContent = ""; return; }
    const netto = d.data.reduce((s, r) => s + r.netto, 0), naar = d.data.reduce((s, r) => s + r.naar, 0), van = d.data.reduce((s, r) => s + r.van, 0);
    el.textContent = `Netto ${netto >= 0 ? eur(netto) + " opgenomen" : eur(-netto) + " gestort"}.`;
  });
  document.querySelectorAll("#vm-rente-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const v = Number(String(f.querySelector("#vm-rente-in").value).replace(",", "."));
    if (!isFinite(v) || v < 0 || v > 20) { FIN.save = { error: "Vul een rente tussen 0 en 20% in." }; dash.draw("save-status"); return; }
    saveSettings((c) => { c.t212_rente = v; }, `Rente ingesteld op ${NL.format(".2f")(v)}% per jaar.`);
  }));
  document.querySelectorAll("#vm-form").forEach((f) => f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const dt = f.querySelector("#vm-datum-in"), b = f.querySelector("#vm-beleg-in"), s2 = f.querySelector("#vm-spaar-in");
    if (!(dt.value && dt.validity.valid) || (b.value === "" && s2.value === "")) { FIN.save = { error: "Vul een datum en minstens één bedrag in." }; dash.draw("save-status"); return; }
    try {
      const { db, uid } = await ids();
      await db.collection(`data/users/${uid}/fin/vermogen`).add({ datum: dt.value, beleggingen: Number(b.value || 0), spaargeld: Number(s2.value || 0) });
      FIN.save = { msg: "Trading 212 bijgewerkt." }; f.reset();
    } catch (e) { FIN.save = { error: "Niet opgeslagen. " + (e && e.message ? e.message : "") }; }
    dash.draw("save-status");
  }));

  // ================= In één oogopslag =================
  const OOG_KLEUR = (r, i) => (r.soort === "over" ? "var(--color-ok)" : r.soort === "tekort" ? "var(--color-bad)" : r.soort === "overig" ? "var(--cds-chart-muted)" : dash.colors[i % dash.colors.length]);
  const pctTxt = (v) => NL.format(".0f")(v) + "%";
  function stapel(el, rows) {
    el.replaceChildren();
    for (const [i, r] of rows.entries()) { if (!(r.pct > 0)) continue; const b = document.createElement("span"); b.style.width = r.pct + "%"; b.style.background = r.kleur || OOG_KLEUR(r, i); el.append(b); }
  }
  function legenda(el, rows, mark) {
    el.replaceChildren();
    for (const [i, r] of rows.entries()) {
      const d = document.createElement("div"), sw = document.createElement("i"), n = document.createElement("span"), v = document.createElement("b"), p = document.createElement("span");
      sw.style.background = r.kleur || OOG_KLEUR(r, i); n.className = "n"; n.textContent = r.naam; v.textContent = eur(r.bedrag); p.className = "fd-sub"; p.textContent = pctTxt(r.pct);
      if (mark) mark(r, v, p);
      d.append(sw, n, v, p); el.append(d);
    }
  }
  const oogBesteding = () => { const d = dash.data("inkomen_besteding"); return d.status === "ok" ? d.data.map((r, i) => ({ ...r, naam: r.deel, pct: r.aandeel_pct, kleur: OOG_KLEUR(r, i) })) : null; };
  dash.draw("oog-stack", (el) => {
    const d = dash.data("inkomen_besteding"); el.classList.toggle("dash-skeleton", d.status === "loading");
    const rows = oogBesteding(); if (!rows) { el.replaceChildren(); return; } stapel(el, rows);
  });
  dash.draw("oog-legend", (el) => {
    const d = dash.data("inkomen_besteding"), rows = oogBesteding();
    if (!rows) { el.textContent = d.status === "error" ? "Kon de verdeling niet berekenen." : "—"; return; }
    legenda(el, rows, (r, v, p) => { const w = "deel=" + encodeURIComponent(r.deel); v.dataset.source = p.dataset.source = "inkomen_besteding"; v.dataset.field = "bedrag"; p.dataset.field = "aandeel_pct"; v.dataset.where = p.dataset.where = w; });
  });
  const oogMaanden = () => {
    const m = dash.data("maanden"), k = dash.data("kpi");
    if (m.status !== "ok" || !m.data.length) return null;
    const eind = k.status === "ok" && k.data[0] ? k.data[0].maand : m.data[m.data.length - 1].maand;
    return { rows: m.data.filter((r) => r.maand <= eind).slice(-12), eind };
  };
  dash.draw("oog-mini", {
    mount(el) { return { kies: null }; },
    update(el, st) {
      const o = oogMaanden(); el.replaceChildren(); el.classList.toggle("dash-skeleton", dash.data("maanden").status === "loading");
      if (!o) return;
      const max = Math.max(1, ...o.rows.map((r) => Math.abs(r.saldo)));
      const heeftMin = o.rows.some((r) => r.saldo < 0), nul = heeftMin ? (Math.max(0, ...o.rows.map((r) => r.saldo)) / (Math.max(0, ...o.rows.map((r) => r.saldo)) + Math.max(0, ...o.rows.map((r) => -r.saldo)))) * 100 : 100;
      const schaal = heeftMin ? Math.max(0, ...o.rows.map((r) => r.saldo)) + Math.max(0, ...o.rows.map((r) => -r.saldo)) : max;
      const kies = st.kies && o.rows.some((r) => r.maand === st.kies) ? st.kies : o.eind;
      for (const r of o.rows) {
        const b = document.createElement("button"); b.type = "button"; b.className = r.maand === kies ? "on" : ""; b.setAttribute("aria-label", `${mLong(r.maand)}: ${signed(r.saldo)}`);
        const bar = document.createElement("span"), h = (Math.abs(r.saldo) / schaal) * 100;
        bar.className = r.saldo >= 0 ? "pos" : "neg";
        if (r.saldo >= 0) { bar.style.top = nul - h + "%"; bar.style.height = h + "%"; } else { bar.style.top = nul + "%"; bar.style.height = h + "%"; }
        b.append(bar);
        const toon = () => { st.kies = r.maand; FIN.oogKies = r.maand; el.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); dash.draw("oog-mini-cap"); dash.draw("oog-mini-detail"); };
        b.addEventListener("pointerenter", toon); b.addEventListener("click", toon); b.addEventListener("focus", toon);
        el.append(b);
      }
      FIN.oogKies = kies;
    }
  });
  dash.draw("oog-mini-detail", (el) => {
    const o = oogMaanden(), c = dash.data("categorie_maand"); el.replaceChildren();
    if (!o) return;
    const kies = FIN.oogKies && o.rows.some((r) => r.maand === FIN.oogKies) ? FIN.oogKies : o.eind;
    const r = o.rows.find((x) => x.maand === kies);
    const regel = (naam, waarde, mark) => { const n = document.createElement("span"); n.className = "n"; n.textContent = naam; const b = document.createElement("b"); b.textContent = waarde; Object.assign(b.dataset, mark); el.append(n, b); };
    const wm = "maand=" + r.maand;
    regel("Inkomsten", eur(r.inkomsten), { source: "maanden", field: "inkomsten", where: wm });
    regel("Uitgaven", eur(r.uitgaven), { source: "maanden", field: "uitgaven", where: wm });
    if (c.status !== "ok") return;
    const cats = c.data.filter((x) => x.maand === r.maand).slice(0, 4);
    if (!cats.length) return;
    const k = document.createElement("span"); k.className = "k"; k.textContent = "Grootste uitgaven"; el.append(k);
    for (const x of cats) regel(x.categorie, eur(x.bedrag), { source: "categorie_maand", field: "bedrag", where: wm + "&categorie=" + encodeURIComponent(x.categorie) });
  });
  dash.draw("oog-mini-cap", (el) => {
    const o = oogMaanden(); el.replaceChildren();
    if (!o) { el.textContent = dash.data("maanden").status === "error" ? "Kon de maanden niet laden." : ""; return; }
    const kies = FIN.oogKies && o.rows.some((r) => r.maand === FIN.oogKies) ? FIN.oogKies : o.eind;
    const r = o.rows.find((x) => x.maand === kies);
    const plus = o.rows.filter((x) => x.saldo > 0).length;
    const b = document.createElement("b"); b.dataset.source = "maanden"; b.dataset.field = "saldo"; b.dataset.where = "maand=" + r.maand; b.textContent = signed(r.saldo);
    el.append(`${mLong(r.maand)}: `, b, r.saldo >= 0 ? " over" : " tekort", ` · ${plus}/${o.rows.length} maanden over`);
  });
  const oogVermogen = () => {
    const t = dash.data("rekeningen"), v = dash.data("vermogen");
    if (t.status !== "ok") return null;
    const rabo = t.data.reduce((s, x) => s + x.saldo, 0);
    const l = v.status === "ok" && v.data.length ? [...v.data].sort((a, b) => (a.datum + (a.tijd || "") < b.datum + (b.tijd || "") ? 1 : -1))[0] : null;
    const bel = l ? Number(l.beleggingen) || 0 : 0, sp = spaarSchatting(), spaar = sp ? sp.nu : 0;
    const tot = rabo + bel + spaar;
    const rows = [
      { naam: "Rabobank", bedrag: rabo, kleur: dash.colors[0] },
      { naam: "Beleggingen (T212)", bedrag: bel, kleur: dash.colors[1] || dash.colors[0] },
      { naam: "Spaargeld (T212)", bedrag: spaar, kleur: dash.colors[2] || dash.colors[0] }
    ].map((r) => ({ ...r, pct: tot > 0 ? (r.bedrag / tot) * 100 : 0 }));
    return { tot, rows };
  };
  dash.draw("oog-verm-tot", (el) => { const o = oogVermogen(); el.textContent = o ? eur(o.tot) : "—"; });
  dash.draw("oog-verm-stack", (el) => { const o = oogVermogen(); if (!o) { el.replaceChildren(); return; } stapel(el, o.rows); });
  dash.draw("oog-verm-legend", (el) => { const o = oogVermogen(); if (!o) { el.textContent = "—"; return; } legenda(el, o.rows); });

  // ================= Sticky note (private, per user) =================
  dash.draw("notitie-status", {
    mount(el) {
      const st = { timer: null, bezig: false, laatst: null, ref: null, off: null };
      const ta = document.querySelector("#notitie-tekst");
      if (!ta) return st;
      const zet = (t) => { el.textContent = t; };
      ids().then(({ db, uid }) => {
        st.ref = db.doc(`data/users/${uid}/notitie`);
        st.off = st.ref.onSnapshot((snap) => {
          const v = snap && snap.exists ? (snap.data() || {}).tekst || "" : "";
          st.laatst = v;
          if (document.activeElement !== ta) ta.value = v;
          if (snap && snap.exists && (snap.data() || {}).at) zet("Opgeslagen " + new Date(snap.data().at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
        }, () => zet("Notitie niet geladen."));
      }).catch((e) => zet(e.message));
      const bewaar = async () => {
        if (!st.ref || st.bezig) return;
        const v = ta.value;
        if (v === st.laatst) return;
        st.bezig = true; zet("Opslaan…");
        try { await st.ref.set({ tekst: v, at: new Date().toISOString() }); st.laatst = v; } catch (e) { zet("Niet opgeslagen: " + ((e && e.message) || "fout")); }
        st.bezig = false;
        if (ta.value !== st.laatst) bewaar();
      };
      ta.addEventListener("input", () => { zet("Typen…"); clearTimeout(st.timer); st.timer = setTimeout(bewaar, 1000); });
      ta.addEventListener("blur", () => { clearTimeout(st.timer); bewaar(); });
      return st;
    },
    update() {},
    unmount(el, st) { if (st) { clearTimeout(st.timer); if (st.off) st.off(); } }
  });

  // ================= Betaling: detailvenster =================
  function openDetail(key) {
    FIN.detail = key;
    dash.draw("tx-detail");
    document.querySelectorAll("#tx-detail").forEach((d) => {
      if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute("open", ""); } }
      // Focus the sheet itself, not the category picker (on iPhone a focused picker opens by itself)
      const body = d.querySelector(".fd-sheet-body"); if (body) { body.tabIndex = -1; body.focus({ preventScroll: true }); }
    });
  }
  const sluitDetail = () => document.querySelectorAll("#tx-detail").forEach((d) => { if (d.open) d.close(); });
  document.querySelectorAll("#tx-detail-sluit").forEach((b) => b.addEventListener("click", sluitDetail));
  document.querySelectorAll("#tx-detail").forEach((d) => d.addEventListener("click", (ev) => { if (ev.target === d) sluitDetail(); }));
  dash.draw("tx-detail", (el) => {
    el.replaceChildren();
    const d = dash.data("transacties");
    const t = d.status === "ok" && FIN.detail ? d.data.find((x) => x.key === FIN.detail) : null;
    if (!t) return;
    const kop = document.createElement("div"); kop.className = "fd-sheet-kop";
    const bed = document.createElement("div"); bed.className = "fd-sheet-bedrag" + (t.bedrag > 0 ? " plus" : ""); bed.textContent = signed(t.bedrag, eur2);
    kop.append(partyLabel(t.tegenpartij || "Onbekend"), bed);
    const dl = document.createElement("dl"); dl.className = "fd-sheet-info";
    const rij = (k, v) => { if (v == null || v === "") return; const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); if (typeof v === "string") dd.textContent = v; else dd.append(v); dl.append(dt, dd); };
    rij("Datum", dagLang(t.datum));
    const cat = document.createElement("span"); cat.append(catLabel(t.categorie));
    if (t.bron === "jij") { const n = document.createElement("span"); n.className = "fd-sub"; n.style.display = "inline"; n.textContent = "  (door jou ingesteld)"; cat.append(n); }
    rij("Categorie", cat);
    rij("Omschrijving", t.omschrijving);
    rij("Van rekening", t.rekening ? rekNaam(t.rekening) : "");
    rij("Tegenrekening", t.tegenrekening);
    const form = document.createElement("div"); form.className = "fd-sheet-form";
    const lab = document.createElement("label"); lab.className = "fd-sub"; lab.textContent = "Categorie aanpassen voor alle betalingen aan " + (t.tegenpartij || "deze partij"); lab.htmlFor = "tx-detail-cat";
    const sel = document.createElement("select"); sel.className = "dash-select"; sel.id = "tx-detail-cat";
    document.querySelectorAll("#regel-cat option").forEach((op) => sel.append(new Option(op.value, op.value)));
    sel.value = t.categorie;
    const knop = document.createElement("button"); knop.type = "button"; knop.className = "fd-btn fd-btn-primary"; knop.textContent = "Opslaan";
    knop.addEventListener("click", () => {
      if (!t.sleutel) return;
      saveSettings((cfg) => { cfg.regels[t.sleutel] = sel.value; }, `${t.tegenpartij} staat nu onder ${sel.value}.`);
      sluitDetail();
    });
    form.append(lab, sel, knop);
    el.append(kop, dl, form);
  });

  // ================= Alle uitgaven (tab) =================
  FIN.uitgLimit = FIN.uitgLimit || 150;
  // Search: a number finds amounts (45 → € 45,xx; 45,5 → € 45,50), anything else names, descriptions,
  // categories and account numbers (spaces ignored)
  function zoekFilter(q) {
    if (!q) return () => true;
    const kaal = q.replace(/[€\s+]/g, "").replace(/^-/, "");
    const getal = /^\d+([.,]\d{0,2})?$/.test(kaal) ? kaal.replace(".", ",") : null;
    const iban = q.replace(/\s/g, "").toUpperCase();
    return (t) => {
      if (getal) {
        // A number looks at amounts and account numbers only (not at reference numbers in descriptions)
        const a = Math.abs(t.bedrag).toFixed(2).replace(".", ",");
        if (getal.includes(",") ? a.startsWith(getal) : a.split(",")[0] === getal) return true;
        return getal.length >= 3 && !getal.includes(",") && [t.tegenrekening, t.rekening].some((x) => String(x || "").includes(getal));
      }
      if ([t.tegenpartij, t.omschrijving, t.categorie].some((x) => String(x || "").toLowerCase().includes(q))) return true;
      return iban.length >= 3 && [t.tegenrekening, t.rekening].some((x) => String(x || "").toUpperCase().includes(iban));
    };
  }
  // Search button next to "Mijn passen": opens the search bar instead of the cards
  function zoekModus(aan) {
    const s = document.getElementById("uitgaven"), k = document.getElementById("uitg-zoek-knop"), i = document.getElementById("uitg-zoek");
    if (!s || !k || !i) return;
    if (aan && FIN.pas) kiesPas(FIN.pas);
    s.classList.toggle("uitg-zoek-aan", aan); s.classList.toggle("uitg-zoeken", aan);
    k.classList.toggle("aan", aan); k.setAttribute("aria-expanded", String(aan));
    k.setAttribute("aria-label", aan ? "Zoeken sluiten" : "Zoeken in al je transacties");
    document.getElementById("pas-titel").textContent = aan ? "Zoeken" : "Mijn passen";
    if (aan) { FIN.uitgLimit = 150; dash.draw("uitg-lijst"); setTimeout(() => i.focus(), 60); window.scrollTo({ top: 0 }); }
    else { i.value = ""; i.blur(); dash.draw("uitg-lijst"); }
  }
  document.querySelectorAll("#uitg-zoek-knop").forEach((k) => k.addEventListener("click", () => zoekModus(!document.getElementById("uitgaven").classList.contains("uitg-zoeken"))));
  const dagLang = (k) => tf.utcFormat("%A %e %B %Y")(parseD(k)).replace(/\s+/g, " ");
  dash.draw("uitg-lijst", (el) => {
    const d = dash.data("transacties"); el.replaceChildren();
    el.classList.toggle("dash-skeleton", d.status === "loading");
    if (d.status !== "ok") { if (d.status === "error") el.textContent = "Kon je uitgaven niet laden."; return; }
    const q = ((document.querySelector("#uitg-zoek") || {}).value || "").trim().toLowerCase();
    const past = zoekFilter(q);
    // Searching looks through everything (income and own transfers too); without a search: spending only
    const alle = d.data.filter((t) => (q ? past(t) : t.soort === "uitgaven"))
      .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
    document.querySelectorAll("#uitg-zoek-aantal").forEach((p) => { p.textContent = q ? (alle.length === 1 ? "1 resultaat" : `${alle.length} resultaten`) : ""; });
    const lijst = alle.slice(0, FIN.uitgLimit);
    document.querySelectorAll("#uitg-meer").forEach((b) => { b.hidden = alle.length <= FIN.uitgLimit; });
    if (!lijst.length) { const m = document.createElement("p"); m.className = "fd-sub"; m.textContent = q ? "Geen uitgaven gevonden." : "Nog geen uitgaven."; el.append(m); return; }
    const perDag = d3.rollup(alle, (v) => v.reduce((t, x) => t + x.bedrag, 0), (t) => t.datum);
    let dag = null;
    for (const t of lijst) {
      if (t.datum !== dag) {
        dag = t.datum;
        const h = document.createElement("div"); h.className = "fd-uitg-dag";
        const a = document.createElement("span"); a.textContent = dagLang(dag);
        const b = document.createElement("span"); b.textContent = signed(perDag.get(dag), eur2);
        h.append(a, b); el.append(h);
      }
      const r = document.createElement("div"); r.className = "fd-uitg-rij fd-click" + (t.soort === "intern" ? " zoek-intern" : ""); r.tabIndex = 0;
      const b = document.createElement("span"); b.className = "b" + (t.bedrag > 0 ? " plus" : ""); b.textContent = signed(t.bedrag, eur2);
      const o = document.createElement("div"); o.className = "o";
      const om = document.createElement("span"); om.className = "om"; om.textContent = t.omschrijving || "";
      o.append(catLabel(t.categorie), om);
      r.append(partyLabel(t.tegenpartij || "Onbekend"), b, o);
      r.addEventListener("click", () => openDetail(t.key));
      r.addEventListener("keydown", (ev) => { if (ev.key === "Enter") openDetail(t.key); });
      el.append(r);
    }
  });
  document.querySelectorAll("#uitg-zoek").forEach((i) => i.addEventListener("input", () => { FIN.uitgLimit = 150; dash.draw("uitg-lijst"); }));
  document.querySelectorAll("#uitg-meer").forEach((b) => b.addEventListener("click", () => { FIN.uitgLimit += 150; dash.draw("uitg-lijst"); }));

  // ================= Passen (wallet op het hoofdscherm) =================
  const PASSEN = {
    credit: { naam: "Rabobank Credit", eind: "2561" },
    t212: { naam: "Trading 212", eind: "7823" },
    debit: { naam: "Rabobank Debit", eind: "9975" },
    kleedgeld: { naam: "Kleedgeld", eind: "", zoek: /kleed/i },
    spaar: { naam: "Spaarrekening", eind: "", zoek: /spaar/i }
  };
  FIN.pas = null; FIN.pasLimit = 40; FIN.pasSoort = "alles";
  // Expenses (with refunds) or income for one card, newest first. Returns null while data is loading.
  function pasTx(id, soort = FIN.pasSoort) {
    if (id === "t212") {
      const d = dash.data("t212"); if (d.status !== "ok") return null;
      const out = [];
      for (const doc of d.data) for (const t of parseJ(doc.tx) || []) {
        if (!isFinite(t.tot)) continue;
        if (soort !== "uitgaven" && /deposit|interest|dividend/i.test(t.a || "")) {
          out.push({ datum: t.d, bedrag: Math.abs(t.tot), tegenpartij: /deposit/i.test(t.a) ? "Storting" : /interest/i.test(t.a) ? "Rente op cash" : "Dividend" + (t.n ? " · " + t.n : ""), categorie: /deposit/i.test(t.a) ? "Eigen rekening" : "Inkomen", omschrijving: t.a, key: null });
          continue;
        }
        if (soort === "inkomsten" || !/card/i.test(t.a || "")) continue;
        const af = !/credit|refund/i.test(t.a);
        out.push({ datum: t.d, bedrag: af ? -Math.abs(t.tot) : Math.abs(t.tot), tegenpartij: t.mn || t.n || "Kaartbetaling", categorie: t.mc || "Kaartbetaling", omschrijving: t.mc ? t.a : "", key: null });
      }
      return out.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
    }
    const d = dash.data("transacties"); if (d.status !== "ok") return null;
    // Own transfers and investments are always listed (grey): with the money going out under uitgaven, coming in under inkomsten
    let rows = d.data.filter((t) => (soort === "alles" ? true : t.soort === soort || (t.soort === "intern" && (soort === "uitgaven" ? t.bedrag < 0 : t.bedrag > 0))) && (id === "credit" ? t.rekening.startsWith("CC") : t.rekening && !t.rekening.startsWith("CC")));
    if (id === "credit") { const eigen = rows.filter((t) => t.rekening.endsWith(PASSEN.credit.eind)); if (eigen.length) rows = eigen; }
    if (id === "debit") { const rek = betaalRekening(d.data); rows = rows.filter((t) => rek.has(t.rekening)); }
    if (id === "spaar" || id === "kleedgeld") return eigenPasTx(id, d.data, soort);
    return rows.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
  }
  // The debit card belongs to the current account only (not the savings account): the account named "betaal…" in your
  // account names, otherwise the non-savings account with the most transactions.
  // Savings and kleedgeld cards: the account you picked on the card, otherwise the one whose name matches
  const rekNamen = () => { const i = dash.data("instellingen"); return (i.status === "ok" && i.data[0] && parseJ(i.data[0].rekening_namen)) || {}; };
  const pasKeuze = () => { const i = dash.data("instellingen"); return (i.status === "ok" && i.data[0] && parseJ(i.data[0].pas_rekening)) || {}; };
  const extraRekeningen = () => { const i = dash.data("instellingen"); return (i.status === "ok" && i.data[0] && parseJ(i.data[0].extra_rekeningen)) || []; };
  const eigenRekeningen = (alle) => [...new Set(alle.map((t) => t.rekening).filter((a) => a && !a.startsWith("CC")))].sort();
  // Every account that can get a card: accounts with their own statement, Rabobank accounts you transfer to
  // and from as "Eigen rekening", and accounts you added by hand
  function kandidaatRekeningen(alle) {
    const eigen = new Set(eigenRekeningen(alle));
    for (const t of alle) if (t.tegenrekening && eigen.has(t.rekening) && t.categorie === "Eigen rekening" && /^NL\d\dRABO/.test(t.tegenrekening)) eigen.add(t.tegenrekening);
    for (const a of extraRekeningen()) eigen.add(a);
    for (const a of Object.values(pasKeuze())) if (a) eigen.add(a);
    return [...eigen].sort();
  }
  function pasRekening(id, alle) {
    const keuze = pasKeuze();
    if (keuze[id]) return keuze[id];
    const namen = rekNamen(), bezet = new Set(Object.values(keuze));
    return kandidaatRekeningen(alle).find((a) => PASSEN[id].zoek.test(String(namen[a.slice(-4)] || "")) && !bezet.has(a)
      && !(id === "spaar" && PASSEN.kleedgeld.zoek.test(String(namen[a.slice(-4)] || "")))) || null;
  }
  // Rows of that account plus the transfers seen on your other accounts that are not on its own statement yet
  function eigenPasTx(id, alle, soort) {
    const X = pasRekening(id, alle); if (!X) return [];
    const eigen = alle.filter((t) => t.rekening === X);
    const namen = rekNamen();
    const dag = (d) => Date.parse(d) / 864e5;
    const spiegel = alle.filter((t) => t.tegenrekening === X && t.rekening !== X && !t.rekening.startsWith("CC"))
      .filter((t) => !eigen.some((e) => Math.abs(e.bedrag + t.bedrag) < 0.005 && Math.abs(dag(e.datum) - dag(t.datum)) <= 3))
      .map((t) => ({ ...t, bedrag: -t.bedrag, rekening: X, tegenrekening: t.rekening, tegenpartij: namen[t.rekening.slice(-4)] || "Eigen rekening", soort: "intern", afgeleid: true }));
    return [...eigen, ...spiegel].filter((t) => soort === "alles" || (soort === "uitgaven" ? t.bedrag < 0 : t.bedrag > 0))
      .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
  }
  // On the savings card the transfers are the point: shown normally and counted
  const telIntern = () => FIN.pas === "spaar" || FIN.pas === "kleedgeld";
  function betaalRekening(alle) {
    const gekozen = pasKeuze().debit; if (gekozen) return new Set([gekozen]);
    const i = dash.data("instellingen");
    const namen = (i.status === "ok" && i.data[0] && parseJ(i.data[0].rekening_namen)) || {};
    const naam = (a) => String(namen[a.slice(-4)] || "");
    const rek = [...new Set(alle.map((t) => t.rekening).filter((a) => a && !a.startsWith("CC")))];
    const betaal = rek.filter((a) => /betaal/i.test(naam(a)));
    if (betaal.length) return new Set(betaal);
    const tel = d3.rollup(alle.filter((t) => rek.includes(t.rekening) && !/spaar/i.test(naam(t.rekening))), (v) => v.length, (t) => t.rekening);
    const top = [...tel].sort((x, y) => y[1] - x[1])[0];
    return new Set(top ? [top[0]] : rek);
  }
  const pasMaandSom = (rows, m) => { const s = rows.filter((t) => t.datum && t.datum.startsWith(m) && (t.soort !== "intern" || telIntern())).reduce((a, t) => a + t.bedrag, 0); return FIN.pasSoort === "uitgaven" ? -s : s; };
  const pasBedrag = (v) => (FIN.pasSoort === "alles" ? signed(v, eur) : eur(v));
  document.querySelectorAll("[data-pas-soort]").forEach((b) => b.addEventListener("click", () => {
    FIN.pasSoort = b.dataset.pasSoort; FIN.pasLimit = 40; FIN.pasAnim = true;
    document.querySelectorAll("[data-pas-soort]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    dash.draw("pas-som"); dash.draw("pas-lijst");
  }));

  const pasStapel = document.getElementById("pas-stapel");
  const pasDetail = document.getElementById("pas-detail");
  const pasWrap = document.getElementById("passen");
  const pasEls = pasStapel ? [...pasStapel.querySelectorAll(".pas")] : [];
  const prefersStil = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pasLayout() {
    if (!pasStapel) return;
    const W = pasStapel.clientWidth, H = W / 1.586, gap = Math.round(W * 0.035), piek = 16;
    if (!FIN.pas) {
      pasEls.forEach((el, i) => { el.style.setProperty("--y", i * (H + gap) + "px"); el.style.setProperty("--z", String(i + 1)); el.classList.remove("pas-onder", "pas-actief"); el.setAttribute("aria-expanded", "false"); });
      pasStapel.style.height = pasEls.length * H + (pasEls.length - 1) * gap + "px";
    } else {
      const rest = pasEls.filter((el) => el.dataset.pas !== FIN.pas);
      pasEls.forEach((el) => {
        if (el.dataset.pas === FIN.pas) { el.style.setProperty("--y", "0px"); el.style.setProperty("--z", "10"); el.classList.add("pas-actief"); el.classList.remove("pas-onder"); el.setAttribute("aria-expanded", "true"); return; }
        const j = rest.indexOf(el);
        el.style.setProperty("--y", H + piek * (j + 1) - H * 0.94 + "px"); el.style.setProperty("--z", String(5 - j));
        el.classList.add("pas-onder"); el.classList.remove("pas-actief"); el.setAttribute("aria-expanded", "false");
      });
      pasStapel.style.height = H + piek * rest.length + 8 + "px";
    }
  }
  function kiesPas(id) {
    const was = FIN.pas;
    FIN.pas = id && id !== FIN.pas ? id : null;
    FIN.pasLimit = 40;
    pasStapel.classList.toggle("pas-open", !!FIN.pas); pasWrap.classList.toggle("pas-open", !!FIN.pas);
    document.getElementById("pas-titel").textContent = FIN.pas ? PASSEN[FIN.pas].naam : "Mijn passen";
    pasLayout();
    document.querySelectorAll("#uitgaven").forEach((s) => s.classList.remove("uitg-zoek-aan", "uitg-zoeken"));
    document.querySelectorAll("#uitg-zoek-knop").forEach((k) => { k.classList.remove("aan"); k.setAttribute("aria-expanded", "false"); });
    if (FIN.pas) {
      const g = pasStapel.querySelector(`[data-pas="${FIN.pas}"] .pas-glans`);
      if (g && !prefersStil()) { g.classList.remove("pas-flits"); void g.offsetWidth; g.classList.add("pas-flits"); }
      pasDetail.hidden = false; pasDetail.classList.remove("pas-zicht"); FIN.pasAnim = true;
      dash.draw("pas-som"); dash.draw("pas-lijst");
      requestAnimationFrame(() => requestAnimationFrame(() => pasDetail.classList.add("pas-zicht")));
      if (!was) pasWrap.scrollIntoView({ behavior: prefersStil() ? "auto" : "smooth", block: "start" });
    } else {
      pasDetail.classList.remove("pas-zicht");
      setTimeout(() => { if (!FIN.pas) pasDetail.hidden = true; }, 350);
    }
  }
  if (pasStapel) {
    pasEls.forEach((el, i) => {
      el.style.setProperty("--i", String(i));
      if (!prefersStil()) { el.classList.add("pas-intro"); el.addEventListener("animationend", (e) => { if (e.animationName === "pasIn") el.classList.remove("pas-intro"); }); }
      el.addEventListener("click", () => kiesPas(el.dataset.pas));
      const binnen = el.querySelector(".pas-in");
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || prefersStil()) return;
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        binnen.style.setProperty("--ry", (x * 10).toFixed(2) + "deg"); binnen.style.setProperty("--rx", (-y * 8).toFixed(2) + "deg");
      });
      el.addEventListener("pointerleave", () => { binnen.style.setProperty("--ry", "0deg"); binnen.style.setProperty("--rx", "0deg"); });
    });
    document.getElementById("pas-terug").addEventListener("click", () => kiesPas(null));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && FIN.pas) kiesPas(null); });
    document.getElementById("pas-meer").addEventListener("click", () => { FIN.pasLimit += 60; dash.draw("pas-lijst"); });
    new ResizeObserver(pasLayout).observe(pasStapel);
    pasLayout();
  }

  // ================= Swipe left/right to switch tabs =================
  (function () {
    const TABS = ["overzicht", "uitgaven", "verbeteringen", "vermogen"];
    let sx = 0, sy = 0, st = 0, ok = false, dir = null, paneel = null, bezig = false;
    // Swiping is direct manipulation: the panel follows the finger even with "Reduce motion" on (iOS), as the user asked for the animation.
    const stil = () => false;
    const huidig = () => { const c = document.querySelector('.fd-tab[aria-selected="true"]'); return TABS.indexOf(c ? c.dataset.tab : "overzicht"); };
    const zet = (el, x, o) => { el.style.transform = x ? `translate3d(${x}px,0,0)` : ""; el.style.opacity = o == null ? "" : String(o); };
    const anim = (el, van, naar, ms, ease) => new Promise((klaar) => {
      el.style.transition = "none"; zet(el, van[0], van[1]); void el.offsetWidth;
      el.style.transition = `transform ${ms}ms ${ease}, opacity ${ms}ms ${ease}`; zet(el, naar[0], naar[1]);
      let k = false; const eind = () => { if (k) return; k = true; el.style.transition = ""; klaar(); };
      el.addEventListener("transitionend", eind, { once: true }); setTimeout(eind, ms + 60);
    });
    const scrollsX = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 2) return true; } return false; };
    document.addEventListener("touchstart", (e) => {
      ok = false; if (e.touches.length !== 1) return;
      const t = e.target;
      if (t.closest("input, textarea, select, dialog, .app-drawer, #app-lock") || scrollsX(t) || document.querySelector("dialog[open]")) return;
      if (bezig) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); ok = true; dir = null; paneel = null;
    }, { passive: true });
    // The panel follows the finger once the gesture is clearly sideways
    document.addEventListener("touchmove", (e) => {
      if (!ok || stil()) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!dir) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; dir = Math.abs(dx) > Math.abs(dy) * 1.3 ? "x" : "y"; if (dir === "x") paneel = document.getElementById(TABS[huidig()]); }
      if (dir !== "x" || !paneel) return;
      const i = huidig(), rand = (dx > 0 && i === 0) || (dx < 0 && i === TABS.length - 1);
      const x = rand ? dx / 4 : dx;
      paneel.style.transition = "none"; zet(paneel, x, 1 - Math.min(Math.abs(x) / innerWidth, 1) * 0.35);
    }, { passive: true });
    document.addEventListener("touchend", async (e) => {
      if (!ok) return; ok = false;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      const i = huidig(), j = i + (dx < 0 ? 1 : -1), oud = paneel || document.getElementById(TABS[i]);
      const snel = Date.now() - st < 300 && Math.abs(dx) > 40;
      const wissel = dir !== "y" && (Math.abs(dx) > innerWidth * 0.28 || snel) && Math.abs(dx) > Math.abs(dy) * 1.3 && j >= 0 && j < TABS.length;
      const startX = parseFloat((oud.style.transform.match(/translate3d\(([-\d.]+)px/) || [0, 0])[1]) || 0;
      if (!wissel) { const p = paneel; paneel = null; if (p && startX) anim(p, [startX, p.style.opacity || 1], [0, 1], 260, "cubic-bezier(.2,.9,.25,1)").then(() => zet(p, 0)); return; }
      paneel = null;
      if (stil()) { toonTab(TABS[j]); window.scrollTo({ top: 0 }); return; }
      bezig = true;
      const w = innerWidth, kant = dx < 0 ? -1 : 1;
      await anim(oud, [startX, oud.style.opacity || 1], [kant * w * 0.6, 0], 160, "cubic-bezier(.4,0,1,1)");
      zet(oud, 0);
      toonTab(TABS[j]); window.scrollTo({ top: 0 });
      const nieuw = document.getElementById(TABS[j]);
      if (nieuw) { await anim(nieuw, [-kant * w * 0.45, 0], [0, 1], 300, "cubic-bezier(.2,.9,.25,1)"); zet(nieuw, 0); }
      bezig = false;
    }, { passive: true });
  })();

  // Small amount tag on each card: what went out in that card's latest month
  dash.onData(() => {
    for (const id of Object.keys(PASSEN)) {
      const tag = document.querySelector(`[data-pas-tag="${id}"]`); if (!tag) continue;
      if (id === "spaar" || id === "kleedgeld") {
        // Balance and the account's last 4 digits (from your data, never in the code)
        const t = dash.data("transacties"), r = dash.data("rekeningen");
        const X = t.status === "ok" ? pasRekening(id, t.data) : null;
        document.querySelectorAll(`[data-pas-nr="${id}"]`).forEach((n) => { n.textContent = X ? X.slice(-4) : ""; });
        if (!X) { tag.textContent = ""; continue; }
        const rk = r.status === "ok" ? r.data.find((x) => x.rekening === X) : null;
        const saldo = rk ? rk.saldo : eigenPasTx(id, t.data, "alles").reduce((s, x) => s + x.bedrag, 0);
        tag.textContent = eur(saldo);
        continue;
      }
      // Debit: balance of the current account. Trading 212: the cash balance (what the card spends from).
      if (id === "debit") {
        const t = dash.data("transacties"), r = dash.data("rekeningen");
        if (t.status === "ok" && r.status === "ok") {
          const rek = betaalRekening(t.data), rk = r.data.filter((x) => rek.has(x.rekening));
          if (rk.length) { tag.textContent = eur(rk.reduce((s, x) => s + x.saldo, 0)); continue; }
        }
      }
      if (id === "t212") { const c = spaarSchatting(); if (c) { tag.textContent = eur(c.nu); continue; } }
      // Credit card: limit (default € 1.000) plus every booking on the card. Spending lowers it, the monthly
      // "Verrekening vorig overzicht" and own top-ups raise it again, so this is what you can still spend.
      if (id === "credit") {
        const t = dash.data("transacties"), i = dash.data("instellingen");
        if (t.status === "ok") {
          const cc = t.data.filter((x) => x.rekening && x.rekening.startsWith("CC") && x.rekening.endsWith(PASSEN.credit.eind));
          const alle = cc.length ? cc : t.data.filter((x) => x.rekening && x.rekening.startsWith("CC"));
          const lim = Number(i.status === "ok" && i.data[0] && parseJ(i.data[0].cc_limiet)) || 1000;
          if (alle.length) { tag.textContent = eur(lim + alle.reduce((s, x) => s + x.bedrag, 0)); continue; }
        }
      }
      // Fallback: what went out in the card's latest month
      const rows = pasTx(id, "uitgaven");
      if (!rows || !rows.length) { tag.textContent = ""; continue; }
      const m = rows[0].datum.slice(0, 7);
      tag.textContent = `${eur(-rows.filter((t) => t.datum.startsWith(m)).reduce((s, t) => s + t.bedrag, 0))} in ${mShort(m)}`;
    }
  });

  // Menu → Rekeningen: one place to say which account belongs to which card (and to name it)
  const ROLLEN = [["debit", "Debit (betaal)"], ["kleedgeld", "Kleedgeld"], ["spaar", "Spaarrekening"], ["", "Geen pas"]];
  const ibanNorm = (v) => String(v || "").replace(/\s/g, "").toUpperCase();
  dash.draw("rek-rollen", (el) => {
    const t = dash.data("transacties");
    if (t.status !== "ok") { el.textContent = t.status === "error" ? "Kon niet laden." : "Laden…"; return; }
    if (el.contains(document.activeElement) && document.activeElement.tagName !== "BUTTON") return;
    el.replaceChildren();
    const keuze = pasKeuze(), namen = rekNamen(), betaal = betaalRekening(t.data);
    const rol = (a) => (keuze.debit ? keuze.debit === a : betaal.has(a)) ? "debit" : pasRekening("kleedgeld", t.data) === a ? "kleedgeld" : pasRekening("spaar", t.data) === a ? "spaar" : "";
    for (const a of kandidaatRekeningen(t.data)) {
      const rij = document.createElement("div"); rij.className = "app-rek-rij";
      const lbl = document.createElement("label"); lbl.textContent = `…${a.slice(-4)}`; lbl.title = a;
      // Accounts without their own statement: show who it is (most frequent counterparty name)
      if (!eigenRekeningen(t.data).includes(a)) {
        const n = d3.rollups(t.data.filter((x) => x.tegenrekening === a && x.tegenpartij), (v) => v.length, (x) => x.tegenpartij).sort((x, y) => y[1] - x[1])[0];
        if (n) { const sm = document.createElement("small"); sm.textContent = n[0]; lbl.append(sm); }
      }
      const sel = document.createElement("select"); sel.className = "dash-select"; sel.setAttribute("aria-label", `Pas voor rekening eindigend op ${a.slice(-4)}`);
      for (const [v, n] of ROLLEN) sel.append(new Option(n, v));
      sel.value = rol(a);
      sel.addEventListener("change", () => saveSettings((cfg) => {
        const k = { ...(cfg.pas_rekening || {}) };
        for (const [p, x] of Object.entries(k)) if (x === a || p === sel.value) delete k[p];
        if (sel.value) k[sel.value] = a; else k["geen_" + a.slice(-4)] = "";
        cfg.pas_rekening = k;
        const naam = { debit: "Betaalrekening", kleedgeld: "Kleedgeld", spaar: "Spaarrekening" }[sel.value];
        cfg.rekening_namen = { ...(cfg.rekening_namen || {}), [a.slice(-4)]: naam || (namen[a.slice(-4)] && !/^(betaalrekening|kleedgeld|spaarrekening)$/i.test(namen[a.slice(-4)]) ? namen[a.slice(-4)] : "Rekening") };
      }, `…${a.slice(-4)}: ${sel.options[sel.selectedIndex].text}`).then(() => sel.blur()));
      lbl.htmlFor = sel.id = "rek-rol-" + a.slice(-8);
      rij.append(lbl, sel); el.append(rij);
    }
    // Add an account that has no transactions yet (e.g. a new savings account)
    const f = document.createElement("form"); f.className = "app-rek-nieuw";
    const inp = document.createElement("input"); inp.type = "text"; inp.placeholder = "Rekening toevoegen (NL..)"; inp.setAttribute("aria-label", "Rekeningnummer toevoegen"); inp.autocapitalize = "characters"; inp.spellcheck = false;
    const btn = document.createElement("button"); btn.type = "submit"; btn.className = "fd-btn fd-btn-small"; btn.textContent = "Toevoegen";
    f.append(inp, btn);
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const v = ibanNorm(inp.value);
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(v)) { inp.setCustomValidity("Geen geldig rekeningnummer"); inp.reportValidity(); return; }
      inp.setCustomValidity("");
      saveSettings((cfg) => { const l = new Set(cfg.extra_rekeningen || []); l.add(v); cfg.extra_rekeningen = [...l]; }, `…${v.slice(-4)} toegevoegd`);
      inp.value = "";
    });
    el.append(f);
  });

  dash.draw("pas-som", (el) => {
    el.replaceChildren(); if (!FIN.pas) return;
    const rows = pasTx(FIN.pas);
    el.classList.toggle("dash-skeleton", rows === null);
    if (!rows || !rows.length) return;
    const m = rows[0].datum.slice(0, 7);
    const vorige = d3.utcFormat("%Y-%m")(d3.utcMonth.offset(parseM(m), -1));
    const vak = (label, waarde) => { const d = document.createElement("div"); const s = document.createElement("span"); s.textContent = label; const b = document.createElement("b"); b.textContent = waarde; d.append(s, b); return d; };
    el.append(
      vak(mName(m)[0].toUpperCase() + mName(m).slice(1), pasBedrag(pasMaandSom(rows, m))),
      vak(mName(vorige)[0].toUpperCase() + mName(vorige).slice(1), pasBedrag(pasMaandSom(rows, vorige))),
      vak(FIN.pasSoort === "inkomsten" ? "Laatst ontvangen" : FIN.pasSoort === "uitgaven" ? "Laatste betaling" : "Laatste", dShort(rows[0].datum))
    );
  });

  dash.draw("pas-lijst", (el) => {
    el.replaceChildren(); if (!FIN.pas) return;
    const rows = pasTx(FIN.pas);
    el.classList.toggle("dash-skeleton", rows === null);
    el.classList.toggle("pas-anim", !!FIN.pasAnim && !!rows); if (rows) FIN.pasAnim = false;
    document.querySelectorAll("#pas-meer").forEach((b) => { b.hidden = !rows || rows.length <= FIN.pasLimit; });
    if (rows === null) return;
    if (!rows.length && (FIN.pas === "spaar" || FIN.pas === "kleedgeld") && !pasRekening(FIN.pas, (dash.data("transacties").data || []))) {
      const m = document.createElement("p"); m.className = "fd-sub"; m.textContent = "Kies in het menu (tandwiel) bij Rekeningen welke rekening bij deze pas hoort."; el.append(m); return;
    }
    if (!rows.length) {
      const m = document.createElement("p"); m.className = "fd-sub";
      m.textContent = FIN.pasSoort === "alles" ? "Nog geen transacties." : FIN.pasSoort === "inkomsten" ? (FIN.pas === "t212" ? "Nog geen inkomsten." : "Geen inkomsten op deze pas gevonden.")
        : FIN.pas === "t212" ? "Nog geen kaartbetalingen."
        : FIN.pas === "credit" ? "Nog geen creditcardbetalingen."
        : "Nog geen betalingen.";
      el.append(m); return;
    }
    const lijst = rows.slice(0, FIN.pasLimit);
    const perDag = d3.rollup(rows, (v) => v.reduce((t, x) => t + (x.soort === "intern" && !telIntern() ? 0 : x.bedrag), 0), (t) => t.datum);
    let dag = null, i = 0;
    for (const t of lijst) {
      if (t.datum !== dag) {
        dag = t.datum;
        const h = document.createElement("div"); h.className = "fd-uitg-dag";
        const a = document.createElement("span"); a.textContent = dagLang(dag);
        const b = document.createElement("span"); b.textContent = rows.some((x) => x.datum === dag && (x.soort !== "intern" || telIntern())) ? signed(perDag.get(dag), eur2) : "";
        h.append(a, b); el.append(h);
      }
      const r = document.createElement("div"); r.className = "fd-uitg-rij" + (t.key ? " fd-click" : "") + (t.soort === "intern" && !telIntern() ? " pas-intern" : "");
      r.style.setProperty("--i", String(Math.min(i++, 20)));
      const b = document.createElement("span"); b.className = "b" + (t.bedrag > 0 ? " plus" : ""); b.textContent = signed(t.bedrag, eur2);
      const o = document.createElement("div"); o.className = "o";
      const om = document.createElement("span"); om.className = "om"; om.textContent = t.omschrijving || "";
      o.append(catLabel(t.categorie), om);
      r.append(partyLabel(t.tegenpartij || "Onbekend"), b, o);
      if (t.key) { r.tabIndex = 0; r.addEventListener("click", () => openDetail(t.key)); r.addEventListener("keydown", (ev) => { if (ev.key === "Enter") openDetail(t.key); }); }
      el.append(r);
    }
  });

  // ================= Saving =================
  async function ids() {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const uid = user ? await user.id() : null;
    if (!db || !uid) throw new Error("Opslaan kan hier niet. De opslag van deze browser is niet beschikbaar.");
    return { db, uid };
  }
  function parseJ(v) { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return null; } }

  async function saveSettings(mutate, msg) {
    try {
      const cur = dash.data("instellingen");
      if (cur.status === "loading") throw new Error("Je instellingen worden nog geladen. Probeer het zo opnieuw.");
      const base = cur.status === "ok" && cur.data[0] ? cur.data[0] : {};
      const rest = {};
      for (const [k, v] of Object.entries(base)) if (k !== "id") rest[k] = parseJ(v);
      const c = { ...rest, twijfel: { ...(rest.twijfel || {}) }, regels: { ...(parseJ(base.regels) || {}) }, budget: { ...(parseJ(base.budget) || {}) }, verborgen: [...(parseJ(base.verborgen) || [])] };
      mutate(c);
      const { db, uid } = await ids();
      await db.doc(`data/users/${uid}/fin`).set(c);
      FIN.save = { msg };
    } catch (e) {
      FIN.save = { error: "Niet opgeslagen. " + (e && e.message ? e.message : "") };
    }
    dash.draw("save-status");
  }

  document.querySelectorAll("#regel-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const p = f.querySelector("#regel-partij"), c = f.querySelector("#regel-cat");
    if (!p || !p.value) { FIN.save = { error: "Kies eerst een tegenpartij." }; dash.draw("save-status"); return; }
    const naam = p.options[p.selectedIndex].text.replace(/ \([^)]*\)$/, "");
    saveSettings((cfg) => { cfg.regels[p.value] = c.value; }, `${naam} staat nu onder ${c.value}.`);
  }));
  document.querySelectorAll("#regel-reset").forEach((b) => b.addEventListener("click", () => {
    const p = document.querySelector("#regel-partij");
    if (!p || !p.value) { FIN.save = { error: "Kies eerst een tegenpartij." }; dash.draw("save-status"); return; }
    saveSettings((cfg) => { delete cfg.regels[p.value]; }, "De categorie wordt weer automatisch bepaald.");
  }));

  function syncBudgetInput() {
    const sel = document.querySelector("#budget-cat"), inp = document.querySelector("#budget-bedrag");
    if (!sel || !inp || document.activeElement === inp) return;
    const cur = dash.data("instellingen");
    const b = cur.status === "ok" && cur.data[0] ? parseJ(cur.data[0].budget) || {} : {};
    inp.value = b[sel.value] != null ? b[sel.value] : "";
  }
  document.querySelectorAll("#budget-cat").forEach((s) => s.addEventListener("change", syncBudgetInput));
  dash.onData(syncBudgetInput);
  document.querySelectorAll("#budget-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const cat = f.querySelector("#budget-cat").value, raw = f.querySelector("#budget-bedrag").value.trim().replace(",", ".");
    if (raw === "") return saveSettings((c) => { delete c.budget[cat]; }, `Budget voor ${cat} verwijderd.`);
    const n = Number(raw);
    if (!isFinite(n) || n < 0) { FIN.save = { error: "Vul een bedrag van 0 of meer in." }; dash.draw("save-status"); return; }
    saveSettings((c) => { c.budget[cat] = Math.round(n * 100) / 100; }, `Budget voor ${cat}: ${eur(n)} per maand.`);
  }));

  // ================= Rabobank CSV import =================
  async function readText(file) {
    const buf = await file.arrayBuffer();
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder("windows-1252").decode(buf); }
  }
  function parseCsv(text) {
    text = text.replace(/^﻿/, "");
    const first = text.split(/\r?\n/, 1)[0];
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(f); f = ""; }
      else if (ch === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
      else if (ch !== "\r") f += ch;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
  }
  function amount(s) {
    s = (s || "").replace(/\s/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    return Number(s);
  }
  function isoDate(s) {
    s = (s || "").trim();
    let m;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if ((m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/))) return `${m[3]}-${m[2]}-${m[1]}`;
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return `${m[1]}-${m[2]}-${m[3]}`;
    return null;
  }
  function cardTx(rows, h, fileName) {
    const col = (n) => h.indexOf(n);
    const iN = col("creditcard nummer"), iD = col("datum"), iB = col("bedrag"), iO = col("omschrijving"), iR = col("transactiereferentie"), iOB = col("oorspr bedrag"), iOM = col("oorspr munt");
    const out = [];
    for (const r of rows.slice(1)) {
      const d = isoDate(r[iD]), b = amount(r[iB]);
      if (!d || !isFinite(b)) continue;
      const desc = (r[iO] || "").replace(/\s+$/, "");
      const land = desc.slice(38, 41);
      let n, o;
      if (desc.length >= 41 && desc[24] === " " && /^[A-Z]{3}$/.test(land)) {
        n = desc.slice(0, 25).replace(/\s+/g, " ").trim();
        o = `${n} ${desc.slice(25, 38).trim()}, ${land}, ${desc.slice(41).replace(/\s+/g, " ").trim()}`;
      } else { n = desc.replace(/\s+/g, " ").trim().slice(0, 40); o = desc.replace(/\s+/g, " ").trim(); }
      if (iOB >= 0 && r[iOB]) o += ` (${r[iOB]} ${r[iOM] || ""})`;
      out.push({ d, b: Math.round(b * 100) / 100, n: n.slice(0, 80), o: o.slice(0, 160), a: "CC" + (r[iN] || "").trim(), v: (r[iR] || "").trim(), c: "cc" });
    }
    if (!out.length) throw new Error(`In ${fileName} kon ik geen creditcardtransacties lezen.`);
    return out;
  }
  function toTx(rows, fileName) {
    if (rows.length < 2) throw new Error(`${fileName} bevat geen transacties.`);
    const h = rows[0].map((s) => s.trim().toLowerCase());
    if (h.includes("creditcard nummer")) return cardTx(rows, h, fileName);
    const col = (...names) => { for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; };
    const iI = col("iban/bban", "rekeningnummer"), iD = col("datum", "boekdatum"), iB = col("bedrag"), iV = col("volgnr");
    const iN = col("naam tegenpartij"), iT = col("tegenrekening iban/bban", "tegenrekening"), iC = col("code"), iS = col("saldo na trn");
    const iO = ["omschrijving-1", "omschrijving-2", "omschrijving-3", "omschrijving"].map((n) => h.indexOf(n)).filter((i) => i >= 0);
    if (iD < 0 || iB < 0) throw new Error(`${fileName} lijkt geen Rabobank-CSV: de kolommen Datum en Bedrag ontbreken.`);
    const out = [];
    for (const r of rows.slice(1)) {
      const d = isoDate(r[iD]), b = amount(r[iB]);
      if (!d || !isFinite(b)) continue;
      const o = iO.map((i) => (r[i] || "").trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 160);
      const t = { d, b: Math.round(b * 100) / 100, n: (iN >= 0 ? r[iN] : "").trim().slice(0, 80), o };
      if (iI >= 0 && r[iI]) t.a = r[iI].replace(/\s/g, "").toUpperCase();
      if (iV >= 0 && r[iV]) t.v = r[iV].trim();
      if (iT >= 0 && r[iT]) t.t = r[iT].replace(/\s/g, "").toUpperCase();
      if (iC >= 0 && r[iC]) t.c = r[iC].trim().toLowerCase();
      if (iS >= 0 && r[iS] && isFinite(amount(r[iS]))) t.s = Math.round(amount(r[iS]) * 100) / 100;
      out.push(t);
    }
    if (!out.length) throw new Error(`In ${fileName} kon ik geen transacties lezen.`);
    return out;
  }
  function t212Tx(rows) {
    const h = rows[0].map((x) => x.trim());
    const c = (n) => h.indexOf(n), num = (v) => (v === "" || v == null ? null : Math.round(Number(v) * 1e4) / 1e4);
    const out = [];
    for (const r of rows.slice(1)) {
      const t = { d: (r[c("Time (UTC)")] || "").slice(0, 10), a: r[c("Action")], id: r[c("ID")], tot: num(r[c("Total")]) };
      if (!t.d || !t.id) continue;
      if (r[c("Ticker")]) { t.tk = r[c("Ticker")]; t.n = (r[c("Name")] || "").slice(0, 40); }
      if (r[c("No. of shares")]) t.sh = num(r[c("No. of shares")]);
      if (c("Merchant name") >= 0 && r[c("Merchant name")]) t.mn = r[c("Merchant name")].trim().slice(0, 60);
      if (c("Merchant category") >= 0 && r[c("Merchant category")]) t.mc = r[c("Merchant category")].trim().slice(0, 40);
      if (r[c("Result")]) t.res = num(r[c("Result")]);
      const fee = ["Currency conversion fee", "Deposit fee"].reduce((s, k) => s + (c(k) >= 0 && r[c(k)] ? Number(r[c(k)]) : 0), 0);
      if (fee) t.fee = Math.round(fee * 100) / 100;
      out.push(t);
    }
    return out.sort((a, b) => (a.d < b.d ? -1 : 1));
  }
  const keyOf = (t) => (t.a && t.v ? t.a + "|" + t.v : [t.d, t.b, t.n, t.o].join("|"));
  // Same booking seen through the bank API (src "api") and a CSV: same account, date, amount and counterparty
  const losseSleutel = (t) => [t.a || "", t.d, t.b, t.t || (t.n || "").toLowerCase().replace(/\s+/g, " ").trim()].join("|");

  // Adds transactions to the month documents. A CSV row replaces the matching API row (the CSV has the bank's own
  // sequence number and code); an API row that matches anything already there is skipped.
  async function voegToe(nieuw) {
    const cur = dash.data("afschriften");
    if (cur.status !== "ok") throw new Error("Je opgeslagen afschriften zijn nog niet geladen. Probeer het zo opnieuw.");
    const { db, uid } = await ids();
    const perMaand = new Map(), keys = new Map(), los = new Map();
    const maand = (m) => {
      if (!perMaand.has(m)) { perMaand.set(m, []); keys.set(m, new Set()); los.set(m, new Map()); }
      return perMaand.get(m);
    };
    for (const r of cur.data) {
      const tx = parseJ(r.tx) || [];
      perMaand.set(r.id, tx); keys.set(r.id, new Set(tx.map(keyOf)));
      const l = new Map(); tx.forEach((t, i) => { const k = losseSleutel(t); if (!l.has(k)) l.set(k, []); l.get(k).push(i); }); los.set(r.id, l);
    }
    let added = 0, dup = 0, vervangen = 0; const geraakt = new Set();
    for (const t of nieuw) {
      const m = t.d.slice(0, 7), tx = maand(m), k = keyOf(t);
      if (keys.get(m).has(k)) {
        // Same bank booking again: refresh an earlier API copy (fields can improve between fetches)
        const j = t.src === "api" ? tx.findIndex((x) => x.src === "api" && keyOf(x) === k) : -1;
        if (j >= 0 && JSON.stringify(tx[j]) !== JSON.stringify(t)) { tx[j] = t; geraakt.add(m); vervangen++; } else dup++;
        continue;
      }
      const kand = los.get(m).get(losseSleutel(t)) || [];
      const api = t.src === "api";
      const i = kand.findIndex((j) => api || tx[j].src === "api");
      if (i >= 0) {
        const j = kand.splice(i, 1)[0];
        if (!api) { keys.get(m).delete(keyOf(tx[j])); tx[j] = t; keys.get(m).add(k); vervangen++; geraakt.add(m); } else dup++;
        continue;
      }
      keys.get(m).add(k); tx.push(t); added++; geraakt.add(m);
    }
    const lijst = [...geraakt].sort();
    let klaar = 0;
    for (const m of lijst) {
      const tx = perMaand.get(m).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
      for (let poging = 0; ; poging++) {
        try { await db.doc(`data/users/${uid}/fin/maanden/${m}`).set({ maand: m, tx }); break; }
        catch (e) {
          if (poging < 4 && e && e.code === "resource_exhausted") { await new Promise((r) => setTimeout(r, 1000 * 2 ** poging)); continue; }
          throw new Error(`Opslaan stopte bij ${m} (${klaar} van ${lijst.length} maanden opgeslagen). Upload het bestand opnieuw om verder te gaan.`);
        }
      }
      klaar++;
      if (klaar % 6 === 0 && FIN.upload && FIN.upload.busy) { FIN.upload = { busy: true, klaar, totaal: lijst.length }; dash.draw("upload-status"); }
    }
    const ds = nieuw.map((t) => t.d).sort();
    return { added, dup: dup + vervangen, from: ds[0], to: ds[ds.length - 1] };
  }
  // For pairing the Claude widget: which account is the current account, and which accounts are your own
  const widgetRekeningen = () => { const t = dash.data("transacties"); if (t.status !== "ok") return null; return { betaal: [...betaalRekening(t.data)][0] || "", eigen: kandidaatRekeningen(t.data) }; };
  window.FINIMPORT = { voegToe, widgetRekeningen };

  async function importFiles(files) {
    files = [...files].filter((f) => f && f.size);
    if (!files.length) return;
    FIN.upload = { busy: true }; dash.draw("upload-status");
    try {
      const cur = dash.data("afschriften");
      if (cur.status !== "ok") throw new Error("Je opgeslagen afschriften zijn nog niet geladen. Probeer het zo opnieuw.");
      let nieuw = [];
      const t212 = [];
      for (const f of files) {
        const rows = parseCsv(await readText(f));
        if (rows[0] && rows[0].map((h) => h.trim().toLowerCase()).includes("time (utc)")) t212.push(...t212Tx(rows));
        else nieuw = nieuw.concat(toTx(rows, f.name));
      }
      if (t212.length) {
        const { db, uid } = await ids();
        const cur = dash.data("t212");
        const perJaar = new Map();
        for (const r of cur.status === "ok" ? cur.data : []) perJaar.set(r.id, parseJ(r.tx) || []);
        let n = 0;
        for (const t of t212) { const j = t.d.slice(0, 4); if (!perJaar.has(j)) perJaar.set(j, []); const l = perJaar.get(j); const oud = l.find((x) => x.id === t.id); if (oud) { if (t.mn && !oud.mn) { oud.mn = t.mn; if (t.mc) oud.mc = t.mc; } continue; } l.push(t); n++; }
        for (const [j, tx] of perJaar) await db.doc(`data/users/${uid}/fin/t212/${j}`).set({ jaar: j, tx: tx.sort((a, b) => (a.d < b.d ? -1 : 1)) });
        if (!nieuw.length) { FIN.upload = { added: n, dup: t212.length - n, from: t212[0].d, to: t212[t212.length - 1].d }; dash.draw("upload-status"); return; }
      }
      FIN.upload = await voegToe(nieuw);
    } catch (e) {
      FIN.upload = { error: "Niet ingelezen. " + (e && e.message ? e.message : "") };
    }
    dash.draw("upload-status");
  }

  document.querySelectorAll("#csv-input").forEach((inp) => inp.addEventListener("change", () => { importFiles(inp.files).then(() => { inp.value = ""; }); }));
  document.querySelectorAll("#dropzone").forEach((z) => {
    z.addEventListener("dragover", (ev) => { ev.preventDefault(); z.classList.add("fd-over"); });
    z.addEventListener("dragleave", () => z.classList.remove("fd-over"));
    z.addEventListener("drop", (ev) => { ev.preventDefault(); z.classList.remove("fd-over"); importFiles(ev.dataTransfer.files); });
  });

  // ================= Wipe =================
  const show = (sel, on) => document.querySelectorAll(sel).forEach((e) => { e.hidden = !on; });
  document.querySelectorAll("#wis-start").forEach((b) => b.addEventListener("click", () => show("#wis-bevestig", true)));
  document.querySelectorAll("#wis-nee").forEach((b) => b.addEventListener("click", () => show("#wis-bevestig", false)));
  document.querySelectorAll("#wis-ja").forEach((b) => b.addEventListener("click", async () => {
    show("#wis-bevestig", false);
    try {
      const cur = dash.data("afschriften");
      if (cur.status !== "ok") throw new Error("Je afschriften zijn nog niet geladen.");
      const { db, uid } = await ids();
      for (const r of cur.data) await db.doc(`data/users/${uid}/fin/maanden/${r.id}`).delete();
      FIN.upload = null;
      FIN.save = { msg: "Alle afschriften zijn gewist." };
    } catch (e) { FIN.save = { error: "Niet gewist. " + (e && e.message ? e.message : "") }; }
    dash.draw("save-status"); dash.draw("upload-status");
  }));
})();
