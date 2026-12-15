// Automatic category of a transaction. Shared by the app (dashboard.js) and the Rabobank task (for the widget).
// Order: own account / savings / cash / Tikkie / income, then the word list, then the shop's bank code (MCC).
// Returns the category, or null when nothing fits (the app then learns it from history, else "Overig").
(function (root) {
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

  // MCC: the shop's category code that card payments carry (ISO 18245)
  const MCC = [
    ["Boodschappen", [[5411, 5411], [5422, 5422], [5441, 5441], [5451, 5451], [5462, 5462], [5499, 5499]]],
    ["Uit eten", [[5811, 5812], [5814, 5814]]],
    ["Uitgaan", [[5813, 5813], [7922, 7922]]],
    ["Vervoer", [[4011, 4131], [4784, 4784], [4789, 4789], [5172, 5172], [5541, 5542], [5552, 5552], [7511, 7531], [7523, 7523], [7538, 7549], [4121, 4121]]],
    ["Vakantie en reizen", [[3000, 3999], [4411, 4411], [4511, 4511], [4582, 4582], [4722, 4723], [7011, 7012], [7032, 7033]]],
    ["Zorg", [[5122, 5122], [5912, 5912], [5975, 5976], [8011, 8099]]],
    ["Kapper en verzorging", [[7230, 7230], [7297, 7298], [5977, 5977]]],
    ["Elektronica en hobby", [[5045, 5045], [5732, 5735], [5945, 5946], [5970, 5970], [5816, 5816]]],
    ["Abonnementen", [[4899, 4899], [5815, 5815], [5817, 5818], [5968, 5968]]],
    ["Telefoon en internet", [[4812, 4816]]],
    ["Energie en water", [[4900, 4900]]],
    ["Verzekeringen", [[5960, 5960], [6300, 6300], [6381, 6381]]],
    ["Sport", [[5655, 5655], [5940, 5941], [7941, 7941], [7992, 7992], [7997, 7997]]],
    ["Vrije tijd", [[7832, 7833], [7911, 7911], [7929, 7929], [7932, 7933], [7991, 7991], [7993, 7996], [7998, 7999]]],
    ["Onderwijs", [[5942, 5943], [8211, 8299]]],
    ["Wonen", [[5200, 5200], [5211, 5211], [5231, 5231], [5251, 5251], [5261, 5261], [5712, 5719], [6513, 6513]]],
    ["Belastingen", [[9211, 9399]]],
    ["Contant geld", [[6010, 6011]]],
    ["Winkelen", [[5300, 5399], [5611, 5699], [5300, 5310], [5311, 5311], [5331, 5331], [5399, 5399], [5931, 5931], [5944, 5944], [5947, 5950], [5992, 5995], [5999, 5999], [5964, 5964], [5965, 5965], [5969, 5969]]]
  ];
  const vanMcc = (m) => { m = Number(m); if (!m) return null; const hit = MCC.find(([, rs]) => rs.some(([a, b]) => m >= a && m <= b)); return hit ? hit[0] : null; };

  // t: {n, o, b, t, c, m}; eigen: Set of your own IBANs
  function auto(t, eigen) {
    const naam = (t.n || "").trim();
    const txt = " " + (naam + " " + (t.o || "")).toLowerCase() + " ";
    let cat = null;
    if ((t.t && eigen.has(t.t)) || t.c === "tb") cat = "Eigen rekening";
    else if (SPAREN.some((k) => txt.includes(k))) cat = "Sparen en beleggen";
    else if (t.c === "ga" || t.c === "gb") cat = "Contant geld";
    else if (txt.includes("tikkie") || txt.includes("betaalverzoek") || txt.includes("wiebetaaltwat")) cat = "Tikkie en betaalverzoeken";
    else if (t.b > 0) cat = "Inkomen";
    else {
      const hit = R.find(([, ks]) => ks.some((k) => txt.includes(k)));
      const land = (t.o || "").match(/, ([A-Z]{3}), /) || naam.match(/ (GRC|ESP|CZE|POL|DEU|AUT|BEL|FRA|ITA|PRT|MLT|HRV|BRA|LUX|GBR|USA)$/i);
      const buitenland = land && land[1].toUpperCase() !== "NLD";
      const mcc = vanMcc(t.m);
      if (buitenland && !(hit && hit[0] === "Abonnementen") && mcc !== "Abonnementen") cat = "Vakantie en reizen";
      else cat = (hit ? hit[0] : null) || mcc;
    }
    return cat;
  }
  root.FINCAT = { norm, auto, vanMcc };
})(typeof window !== "undefined" ? window : globalThis);
