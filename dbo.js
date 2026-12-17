/* Katalogy a výpočet oteplení pro výrobní dokumentaci rozvaděče (DBO).
   Vestavěné hodnoty jsou jen z katalogových listů. Kde list hodnotu nemá, pole zůstává prázdné.
   Vlastní položky se ukládají do IndexedDB (kv / dbo-catalogs), mimo board-db. */
(function (global) {
  "use strict";

  const KEY = "dbo-catalogs";
  const LS_KEY = "gchz-dbo-catalogs";
  const DISCLAIMER = "Aplikace je pomůcka pro přípravu podkladů. Za správnost návrhu, měření a shodu rozvaděče odpovídá jeho výrobce.";

  const SRC_MISTRAL = {
    url: "https://library.e.abb.com/public/a085782dc0c04acaa1fff8f9e9c1db9b/Catalogo%20Mistral.pdf",
    text: "ABB System pro E comfort MISTRAL, tabulka Max. dissipation power. Podmínka ΔT v tabulce není uvedena."
  };
  const SRC_UK = {
    url: "https://library.e.abb.com/public/c2412c9afc7f4a748545f72dfa5d48e5/210429%20UK600_Anlage%20AA_BB%20(EN).pdf",
    text: "ABB Striebel & John, Consumer unit UK600: Pde při ΔT 30 K podle DIN EN 60670-24."
  };
  const SRC_ATU = {
    url: "https://search.abb.com/library/Download.aspx?DocumentID=ABB%2FNN-22%2F05_01&LanguageCode=cs",
    text: "ABB katalog NN-22 (CZ), řada AT/U: počty modulů a výkonová ztráta. ΔT u AT/U v tabulce není uvedeno (u A300 je v tomtéž katalogu ∆T 30 K, sem se nepřebírá)."
  };
  const SRC_DISTRI = {
    url: "https://www.oez.cz/files/editor_source/Dokumenty/Katalogy/Distri/OEZ-Katalog-Distri-CZ.pdf",
    text: "OEZ katalog Distri DI01-2024-CZ, DistriTon."
  };
  const SRC_MINIA = "OEZ Katalog Minia KAT-2026-01-MI-CZ, tabulky „Vnitřní impedance Z, ztrátové výkony P“ (přepis katalogu dodaný k aplikaci). Pv = W/pól × počet pólů, pokud tabulka udává W/pól. U LMF a LMB se sčítá P pólu L a N. U OLI je v tabulce jedna hodnota P [W/pól], která odpovídá I²·Z pólu L; N-pól má jen Z a výrazně menší ztrátu, proto se uvedená hodnota nenásobí.";

  function r2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function uid() { return "c" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function num(v) {
    if (v == null || v === "") return null;
    const n = parseFloat(String(v).replace(",", "."));
    return isFinite(n) ? n : null;
  }

  function enc(o) {
    const rows = o.rows, per = o.modulesPerRow;
    return {
      builtin: true,
      ik: o.ik || "",
      deltaT: o.deltaT || "",
      note: o.note || "",
      mount: o.mount || "",
      modules: o.modules != null ? o.modules : (rows && per ? rows * per : null),
      maker: o.maker, series: o.series, type: o.type, id: o.id,
      rows: rows, modulesPerRow: per, ip: o.ip || "", pvMax: o.pvMax == null ? null : o.pvMax,
      source: o.source, sourceUrl: o.sourceUrl || ""
    };
  }

  const M = SRC_MISTRAL, U = SRC_UK, A = SRC_ATU, D = SRC_DISTRI;

  function mistral(series, ip, ik, sizes) {
    return sizes.map(function (s) {
      return enc({
        id: s.id, maker: "ABB", series: series, type: s.type, rows: s.rows, modulesPerRow: s.per,
        ip: ip, ik: ik, pvMax: s.pv, mount: s.mount, deltaT: "", source: M.text, sourceUrl: M.url,
        note: s.note || ""
      });
    });
  }

  const builtinEnclosures = []
    .concat(mistral("Mistral 41F", "IP41", "IK08", [
      { id: "abb-m41f-1x4", type: "1×4", rows: 1, per: 4, pv: 11, mount: "zapuštěný" },
      { id: "abb-m41f-1x6", type: "1×6", rows: 1, per: 6, pv: 14, mount: "zapuštěný" },
      { id: "abb-m41f-1x8", type: "1×8", rows: 1, per: 8, pv: 18, mount: "zapuštěný" },
      { id: "abb-m41f-1x12", type: "1×12", rows: 1, per: 12, pv: 22, mount: "zapuštěný" },
      { id: "abb-m41f-1x18", type: "1×18", rows: 1, per: 18, pv: 27, mount: "zapuštěný" },
      { id: "abb-m41f-2x12", type: "2×12", rows: 2, per: 12, pv: 41, mount: "zapuštěný" },
      { id: "abb-m41f-2x18", type: "2×18", rows: 2, per: 18, pv: 47, mount: "zapuštěný" },
      { id: "abb-m41f-3x12", type: "3×12", rows: 3, per: 12, pv: 50, mount: "zapuštěný" },
      { id: "abb-m41f-4x12", type: "4×12", rows: 4, per: 12, pv: 59, mount: "zapuštěný" },
      { id: "abb-m41f-3x18", type: "3×18", rows: 3, per: 18, pv: 59, mount: "zapuštěný" },
      { id: "abb-m41f-4x18", type: "4×18", rows: 4, per: 18, pv: 82, mount: "zapuštěný" }
    ]))
    .concat(mistral("Mistral 41W", "IP41", "IK08", [
      { id: "abb-m41w-1x2", type: "1×2", rows: 1, per: 2, pv: 9.2, mount: "nástěnný" },
      { id: "abb-m41w-1x4", type: "1×4", rows: 1, per: 4, pv: 9.3, mount: "nástěnný" },
      { id: "abb-m41w-1x8", type: "1×8", rows: 1, per: 8, pv: 17.7, mount: "nástěnný" },
      { id: "abb-m41w-1x12", type: "1×12", rows: 1, per: 12, pv: 23.8, mount: "nástěnný" },
      { id: "abb-m41w-1x18", type: "1×18", rows: 1, per: 18, pv: 29.8, mount: "nástěnný" },
      { id: "abb-m41w-2x12", type: "2×12", rows: 2, per: 12, pv: 30.2, mount: "nástěnný" },
      { id: "abb-m41w-2x18", type: "2×18", rows: 2, per: 18, pv: 37.5, mount: "nástěnný" },
      { id: "abb-m41w-3x12", type: "3×12", rows: 3, per: 12, pv: 36.8, mount: "nástěnný" },
      { id: "abb-m41w-4x12", type: "4×12", rows: 4, per: 12, pv: 44.8, mount: "nástěnný" },
      { id: "abb-m41w-3x18", type: "3×18", rows: 3, per: 18, pv: 45.2, mount: "nástěnný" },
      { id: "abb-m41w-4x18", type: "4×18", rows: 4, per: 18, pv: 54.4, mount: "nástěnný" }
    ]))
    .concat(mistral("Mistral 65", "IP65", "IK09", [
      { id: "abb-m65-1x4", type: "1×4", rows: 1, per: 4, pv: 12, mount: "nástěnný" },
      { id: "abb-m65-1x8", type: "1×8", rows: 1, per: 8, pv: 20, mount: "nástěnný" },
      { id: "abb-m65-1x12", type: "1×12", rows: 1, per: 12, pv: 27, mount: "nástěnný" },
      { id: "abb-m65-1x18", type: "1×18", rows: 1, per: 18, pv: 32, mount: "nástěnný" },
      { id: "abb-m65-2x12", type: "2×12", rows: 2, per: 12, pv: 34, mount: "nástěnný" },
      { id: "abb-m65-2x18", type: "2×18", rows: 2, per: 18, pv: 43, mount: "nástěnný" },
      { id: "abb-m65-3x12", type: "3×12", rows: 3, per: 12, pv: 51, mount: "nástěnný", note: "36M 3F, objednací kód 1SL1106A00." },
      { id: "abb-m65-4x12", type: "4×12", rows: 4, per: 12, pv: 64, mount: "nástěnný" },
      { id: "abb-m65-3x18", type: "3×18", rows: 3, per: 18, pv: 63, mount: "nástěnný" },
      { id: "abb-m65-4x18", type: "4×18", rows: 4, per: 18, pv: 81, mount: "nástěnný" }
    ]))
    .concat([
      enc({ id: "abb-uk61", maker: "ABB", series: "UK600", type: "UK61", rows: 1, modulesPerRow: 12, ip: "IP30", ik: "IK07", pvMax: 31, mount: "zapuštěný", deltaT: "30 K", source: U.text, sourceUrl: U.url }),
      enc({ id: "abb-uk62", maker: "ABB", series: "UK600", type: "UK62", rows: 2, modulesPerRow: 12, ip: "IP30", ik: "IK07", pvMax: 45, mount: "zapuštěný", deltaT: "30 K", source: U.text, sourceUrl: U.url }),
      enc({ id: "abb-uk63", maker: "ABB", series: "UK600", type: "UK63", rows: 3, modulesPerRow: 12, ip: "IP30", ik: "IK07", pvMax: 54, mount: "zapuštěný", deltaT: "30 K", source: U.text, sourceUrl: U.url }),
      enc({ id: "abb-uk64", maker: "ABB", series: "UK600", type: "UK64", rows: 4, modulesPerRow: 12, ip: "IP30", ik: "IK07", pvMax: 62, mount: "zapuštěný", deltaT: "30 K", source: U.text, sourceUrl: U.url }),
      enc({ id: "abb-uk66", maker: "ABB", series: "UK600", type: "UK66", rows: 5, modulesPerRow: 12, ip: "IP30", ik: "IK07", pvMax: 69, mount: "zapuštěný", deltaT: "30 K", source: U.text, sourceUrl: U.url, note: "UK65 má v tabulce Pde stejných 69 W." })
    ])
    .concat([
      ["AT22E", 2, 24, 47, "nástěnný", "IP43"],
      ["AT32", 3, 24, 60, "nástěnný", "IP43"],
      ["U32", 3, 24, 50, "zapuštěný", "IP31"],
      ["AT41", 4, 12, 48, "nástěnný", "IP43"],
      ["U41", 4, 12, 36, "zapuštěný", "IP31"],
      ["AT42", 4, 24, 73, "nástěnný", "IP43"],
      ["U42", 4, 24, 60, "zapuštěný", "IP31"],
      ["AT43", 4, 36, 96, "nástěnný", "IP43"],
      ["U43", 4, 36, 80, "zapuštěný", "IP31"],
      ["AT51", 5, 12, 58, "nástěnný", "IP43"],
      ["U51", 5, 12, 43, "zapuštěný", "IP31"],
      ["AT52", 5, 24, 85, "nástěnný", "IP43"],
      ["U52", 5, 24, 69, "zapuštěný", "IP31"],
      ["AT53", 5, 36, 120, "nástěnný", "IP43"],
      ["U53", 5, 36, 93, "zapuštěný", "IP31"],
      ["AT54E", 5, 48, 140, "nástěnný", "IP43"],
      ["U54E", 5, 48, 120, "zapuštěný", "IP31"],
      ["AT61", 6, 12, 68, "nástěnný", "IP43"],
      ["U61", 6, 12, 50, "zapuštěný", "IP31"],
      ["AT62", 6, 24, 100, "nástěnný", "IP43"],
      ["U62", 6, 24, 80, "zapuštěný", "IP31"],
      ["AT63E", 6, 36, 130, "nástěnný", "IP43"],
      ["U63E", 6, 36, 110, "zapuštěný", "IP31"],
      ["AT72", 7, 24, 111, "nástěnný", "IP43"],
      ["U72", 7, 24, 89, "zapuštěný", "IP31"]
    ].map(function (x) {
      return enc({
        id: "abb-atu-" + x[0].toLowerCase(), maker: "ABB", series: "AT/U", type: x[0],
        rows: x[1], modulesPerRow: x[2], pvMax: x[3], mount: x[4], ip: x[5], ik: "",
        deltaT: "", source: A.text, sourceUrl: A.url,
        note: "Varianta s plnými dvířky. Průhledná dvířka stejného typu mají v katalogu stejnou výkonovou ztrátu. IK katalog u AT/U neuvádí."
      });
    }))
    .concat([
      ["RZA-Z-1S14", 1, 14, 16],
      ["RZA-Z-2S28", 2, 14, 22],
      ["RZA-Z-3S42", 3, 14, 29],
      ["RZA-Z-4S56", 4, 14, 34]
    ].map(function (x) {
      return enc({
        id: "oez-" + x[0].toLowerCase(), maker: "OEZ", series: "DistriTon RZA", type: x[0],
        rows: x[1], modulesPerRow: x[2], pvMax: x[3], ip: "IP30", ik: "IK07", mount: "zapuštěný",
        deltaT: "22 K", source: D.text + " RZA: ztrátový výkon pro ΔT = 22 K dle ČSN IEC 890 + A1. Provedení -H má stejné watty.", sourceUrl: D.url
      });
    }))
    .concat([
      ["RZB-Z-3S72", 3, 24, 80, "zapuštěný"],
      ["RZB-Z-4S96", 4, 24, 92, "zapuštěný"],
      ["RZB-Z-5S120", 5, 24, 107, "zapuštěný"],
      ["RZB-Z-6S144", 6, 24, 121, "zapuštěný"],
      ["RZB-Z-4S132", 4, 33, 117, "zapuštěný"],
      ["RZB-Z-5S165", 5, 33, 133, "zapuštěný"],
      ["RZB-Z-6S198", 6, 33, 140, "zapuštěný"],
      ["RZB-N-3S72", 3, 24, 86, "nástěnný"],
      ["RZB-N-4S96", 4, 24, 101, "nástěnný"],
      ["RZB-N-5S120", 5, 24, 115, "nástěnný"],
      ["RZB-N-6S144", 6, 24, 130, "nástěnný"],
      ["RZB-N-4S132", 4, 33, 127, "nástěnný"],
      ["RZB-N-5S165", 5, 33, 137, "nástěnný"],
      ["RZB-N-6S198", 6, 33, 153, "nástěnný"]
    ].map(function (x) {
      return enc({
        id: "oez-" + x[0].toLowerCase(), maker: "OEZ", series: "DistriTon RZB", type: x[0],
        rows: x[1], modulesPerRow: x[2], pvMax: x[3], mount: x[4], ip: "IP30", ik: "IK09",
        deltaT: "15 K", source: D.text + " RZB: ztrátový výkon pro ΔT = 15 K dle ČSN IEC 890 + A1.", sourceUrl: D.url
      });
    }));

  const devices = [];

  function addMcb(family, polesList, modFn, poleFn, chars, page) {
    Object.keys(chars).forEach(function (ch) {
      chars[ch].forEach(function (row) {
        const inA = row[0], w = row[1];
        if (w == null) return;
        polesList.forEach(function (poles) {
          const id = "oez-" + family.toLowerCase() + "-" + String(inA).replace(".", "_") + ch.toLowerCase() + "-" + poles;
          devices.push({
            builtin: true, id: id, maker: "OEZ", family: family, kind: "mcb",
            label: family + "-" + inA + ch + "-" + poles,
            char: ch, inA: inA, poles: poles, poleText: poleFn(poles),
            modules: modFn(poles), sensitivityMa: null, sensitivityType: "",
            pvPerPole: w, pvW: r2(w * poles),
            source: SRC_MINIA + " " + page,
            note: "Průměrné W/pól z katalogu, Pv = W/pól × póly."
          });
        });
      });
    });
  }

  /* LTE, str. B7. 8 A jen charakteristika C. */
  addMcb("LTE", [1, 2, 3], function (p) { return p; }, function (p) { return p + "P"; }, {
    B: [[2, 1.5], [4, 1.5], [6, 2.1], [10, 1.3], [13, 1.7], [16, 1.8], [20, 2.2], [25, 2.4], [32, 2.6], [40, 3.6], [50, 4.3], [63, 6.0]],
    C: [[2, 1.2], [4, 1.3], [6, 1.6], [8, 0.9], [10, 1.0], [13, 1.4], [16, 1.6], [20, 1.7], [25, 2.2], [32, 2.6], [40, 3.5], [50, 3.8], [63, 4.9]]
  }, "Jističe LTE, str. B7.");

  /* LTN, str. B16. 4 póly = 3+N (4 moduly). 80 A nemá charakteristiku D. */
  addMcb("LTN", [1, 2, 3, 4], function (p) { return p; }, function (p) { return p === 4 ? "3+N" : p + "P"; }, {
    B: [[1, 1.4], [1.6, 1.7], [2, 1.5], [4, 1.5], [6, 2.1], [8, 1.9], [10, 1.3], [13, 1.7], [16, 1.8], [20, 2.2], [25, 2.4], [32, 2.6], [40, 3.6], [50, 4.3], [63, 6.0], [80, 6.7]],
    C: [[0.3, 0.9], [0.5, 0.8], [1, 1.2], [1.6, 1.2], [2, 1.2], [4, 1.3], [6, 1.6], [8, 0.9], [10, 1.0], [13, 1.4], [16, 1.6], [20, 1.7], [25, 2.2], [32, 2.6], [40, 3.5], [50, 3.8], [63, 4.9], [80, 6.7]],
    D: [[0.3, 1.0], [0.5, 0.8], [1, 1.1], [1.6, 1.0], [2, 1.2], [4, 1.2], [6, 1.6], [8, 0.8], [10, 0.9], [13, 1.4], [16, 1.6], [20, 1.6], [25, 2.1], [32, 2.1], [40, 3.0], [50, 3.7], [63, 5.0]]
  }, "Jističe LTN, str. B16.");

  /* LVN, str. B46. 1 pól = 1,5 modulu, 3 póly = 4,5, 4 póly = 6. 125 A nemá D. */
  addMcb("LVN", [1, 3, 4], function (p) { return p === 1 ? 1.5 : p === 3 ? 4.5 : 6; }, function (p) { return p + "P"; }, {
    B: [[80, 7.0], [100, 8.0], [125, 10.1]],
    C: [[80, 6.7], [100, 8.0], [125, 10.8]],
    D: [[80, 6.7], [100, 8.0]]
  }, "Jističe LVN, str. B46. LVN-XC (DC) není v katalogu střídavých vývodů.");

  function addSplit(family, kind, rows, modules, page, note) {
    rows.forEach(function (row) {
      const ch = row[0], inA = row[1], pL = row[2], pN = row[3];
      if (pL == null && pN == null) return;
      const pv = r2((pL || 0) + (pN || 0));
      devices.push({
        builtin: true, id: "oez-" + family.toLowerCase() + "-" + inA + ch.toLowerCase() + "-1n",
        maker: "OEZ", family: family, kind: kind,
        label: family + "-" + inA + ch + "-1N",
        char: ch, inA: inA, poles: 2, poleText: "1+N", modules: modules,
        sensitivityMa: 30, sensitivityType: "A",
        pvPerPole: null, pvW: pv,
        source: SRC_MINIA + " " + page,
        note: note + " P(L)=" + pL + " W, P(N)=" + pN + " W."
      });
    });
  }

  addSplit("LMF", "rcbo", [
    ["C", 2, 1.3, 0.02], ["C", 4, 2.2, 0.07],
    ["B", 6, 1.2, 0.2], ["C", 6, 1.0, 0.2],
    ["B", 10, 1.8, 0.4], ["C", 10, 1.5, 0.4],
    ["B", 13, 1.9, 0.7], ["C", 13, 1.8, 0.7],
    ["B", 16, 2.6, 1.1], ["C", 16, 2.3, 1.1]
  ], 1, "Jističochrániče LMF, str. C4. IΔn 30 mA, typ A.", "Součet ztrát pólu L a N, 1 modul.");

  /* OLI, str. C10. Jedna hodnota P [W/pól] u obou impedancí; nenásobí se. */
  [
    ["B", 6, 2.7], ["C", 6, 1.9],
    ["B", 10, 1.8], ["C", 10, 1.6],
    ["B", 16, 3.0], ["C", 16, 2.8],
    ["B", 20, 3.7], ["C", 20, 3.3],
    ["B", 25, 5.1], ["C", 25, 5.1],
    ["B", 32, 5.7], ["C", 32, 5.7],
    ["B", 40, 7.8], ["C", 40, 7.8]
  ].forEach(function (row) {
    devices.push({
      builtin: true, id: "oez-oli-" + row[1] + row[0].toLowerCase() + "-1n",
      maker: "OEZ", family: "OLI", kind: "rcbo",
      label: "OLI-" + row[1] + row[0] + "-1N",
      char: row[0], inA: row[1], poles: 2, poleText: "1+N", modules: 2,
      sensitivityMa: null, sensitivityType: "",
      pvPerPole: row[2], pvW: row[2],
      source: SRC_MINIA + " Jističochrániče OLI, str. C10. Tabulka P nerozlišuje IΔn.",
      note: "Katalog uvádí P [W/pól] jednou hodnotou (odpovídá pólu L). Do výpočtu se bere tato hodnota, bez násobení druhým pólem."
    });
  });

  function addRccb(family, poles, inA, sens, type, wPole, modules, page) {
    const id = "oez-" + family.toLowerCase() + "-" + poles + "-" + inA + "-" + sens + "-" + type.toLowerCase().replace(/[^a-z0-9]+/g, "");
    devices.push({
      builtin: true, id: id, maker: "OEZ", family: family, kind: "rccb",
      label: family + "-" + inA + "-" + poles + "-" + (sens < 1000 ? sens : sens) + "mA " + type,
      char: "", inA: inA, poles: poles, poleText: poles + "P", modules: modules,
      sensitivityMa: sens, sensitivityType: type,
      pvPerPole: wPole, pvW: r2(wPole * poles),
      source: SRC_MINIA + " " + page,
      note: "Pv = " + String(wPole).replace(".", ",") + " W/pól × " + poles + " póly."
    });
  }

  /* LFE, str. D5. 2P = 2 moduly (35,8 mm), 4P = 4 moduly (71,6 mm). */
  [
    [2, 25, 30, 1.0], [2, 25, 300, 0.6], [2, 40, 30, 2.6], [2, 40, 300, 1.6],
    [4, 25, 30, 1.3], [4, 25, 300, 0.7], [4, 40, 30, 3.9], [4, 40, 300, 2.0],
    [4, 63, 30, 3.9], [4, 63, 300, 3.9], [4, 80, 30, 4.1], [4, 80, 300, 4.1]
  ].forEach(function (x) {
    addRccb("LFE", x[0], x[1], x[2], "A", x[3], x[0], "Proudové chrániče LFE, str. D5.");
  });

  /* LFN typ A a příbuzné, str. D14. 9 sloupců IΔn/provedení. 2P A/F = 2 moduly, 4P = 4. */
  const LFN_A_COLS = [[10, "A"], [30, "A"], [30, "A-G/F-G"], [100, "A"], [100, "A-G"], [300, "A"], [300, "F-G"], [300, "A-S/F-S"], [500, "A"]];
  const LFN_A = {
    "2-16": [0.7, null, null, null, null, null, null, null, null],
    "2-25": [null, 1.0, 0.8, 0.6, null, 0.6, 0.5, null, null],
    "2-40": [null, 2.6, 1.5, 1.6, null, 1.6, 1.0, 1.0, null],
    "2-63": [null, 5.3, 5.3, 2.7, null, 2.7, 2.7, null, null],
    "2-80": [null, null, 5.6, null, null, null, 3.9, 3.9, null],
    "4-25": [null, 1.3, 0.8, 0.7, 0.8, 0.7, 0.8, null, null],
    "4-40": [null, 3.9, 1.8, 2.0, 1.8, 2.0, 1.8, 1.8, 1.8],
    "4-63": [null, 3.9, 3.9, 3.9, 3.9, 3.9, 3.9, 3.9, 3.9],
    "4-80": [null, 4.1, 4.1, null, 4.1, 4.1, 4.1, 4.1, null]
  };
  Object.keys(LFN_A).forEach(function (key) {
    const parts = key.split("-"), poles = +parts[0], inA = +parts[1];
    LFN_A[key].forEach(function (w, i) {
      if (w == null) return;
      const col = LFN_A_COLS[i];
      addRccb("LFN", poles, inA, col[0], col[1], w, poles, "Proudové chrániče LFN, str. D14, tabulka typů A/F/S.");
    });
  });

  /* LFN typ B. 2P typ B má šířku 71,8 mm ≈ 4 moduly. 4P typ B katalog na výkresu šířku jednoznačně neodděluje. */
  const LFN_B_COLS = [[30, "B-G/BP-G"], [300, "B-G/BP-G"], [300, "B-S/BP-S"], [500, "B-G"], [500, "B-S"]];
  const LFN_B = {
    "2-16": [0.5, 0.5, null, null, null],
    "2-25": [1.2, 1.2, null, null, null],
    "2-40": [2.5, 2.5, null, null, null],
    "2-63": [5.0, 5.0, null, null, null],
    "4-25": [1.2, 1.2, null, 1.2, null],
    "4-40": [2.5, 2.5, null, 2.5, null],
    "4-63": [5.0, 5.0, 5.0, 5.0, 5.0],
    "4-80": [7.5, 7.5, 7.5, 7.5, 7.5]
  };
  Object.keys(LFN_B).forEach(function (key) {
    const parts = key.split("-"), poles = +parts[0], inA = +parts[1];
    LFN_B[key].forEach(function (w, i) {
      if (w == null) return;
      const col = LFN_B_COLS[i];
      const mod = poles === 2 ? 4 : null;
      addRccb("LFN", poles, inA, col[0], col[1], w, mod, "Proudové chrániče LFN, str. D14, tabulka typů B.");
      const last = devices[devices.length - 1];
      if (mod == null) last.note += " Počet modulů 4P typ B z výkresu není jednoznačný — doplň z katalogového listu.";
      else last.note += " 2P typ B: šířka 71,8 mm, počítáno 4 moduly.";
    });
  });

  let custom = { enclosures: [], devices: [] };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function normCustomEnclosure(e) {
    if (!e || typeof e !== "object") return null;
    const pv = num(e.pvMax);
    return {
      builtin: false,
      id: e.id || uid(),
      maker: String(e.maker || "").trim(),
      series: String(e.series || "").trim(),
      type: String(e.type || "").trim(),
      rows: num(e.rows),
      modulesPerRow: num(e.modulesPerRow),
      modules: num(e.modules),
      ip: String(e.ip || "").trim(),
      ik: String(e.ik || "").trim(),
      pvMax: pv,
      deltaT: String(e.deltaT || "").trim(),
      mount: String(e.mount || "").trim(),
      source: String(e.source || "Vlastní položka").trim(),
      sourceUrl: String(e.sourceUrl || "").trim(),
      note: String(e.note || "").trim()
    };
  }
  function normCustomDevice(e) {
    if (!e || typeof e !== "object") return null;
    const per = num(e.pvPerPole);
    const poles = num(e.poles);
    let pv = num(e.pvW);
    if (pv == null && per != null && poles != null) pv = r2(per * poles);
    return {
      builtin: false,
      id: e.id || uid(),
      maker: String(e.maker || "").trim(),
      family: String(e.family || "Vlastní").trim(),
      kind: ["mcb", "rccb", "rcbo", "other"].indexOf(e.kind) >= 0 ? e.kind : "other",
      label: String(e.label || e.type || "Vlastní přístroj").trim(),
      char: String(e.char || "").trim(),
      inA: num(e.inA),
      poles: poles,
      poleText: String(e.poleText || (poles ? poles + "P" : "")).trim(),
      modules: num(e.modules),
      sensitivityMa: num(e.sensitivityMa),
      sensitivityType: String(e.sensitivityType || "").trim(),
      pvPerPole: per,
      pvW: pv,
      source: String(e.source || "Vlastní položka — doplň z katalogového listu").trim(),
      note: String(e.note || "").trim()
    };
  }

  function allEnclosures() {
    const out = builtinEnclosures.map(clone);
    custom.enclosures.forEach(function (e) { if (e) out.push(clone(e)); });
    return out;
  }
  function allDevices() {
    const out = devices.map(clone);
    custom.devices.forEach(function (e) { if (e) out.push(clone(e)); });
    return out;
  }
  function enclosureById(id) { return allEnclosures().find(function (e) { return e.id === id; }) || null; }
  function deviceById(id) { return allDevices().find(function (d) { return d.id === id; }) || null; }

  function enclosureLabel(e) {
    if (!e) return "";
    const mod = e.rows && e.modulesPerRow ? (e.rows + "×" + e.modulesPerRow) : (e.modules != null ? (String(e.modules).replace(".", ",") + " M") : "");
    const pv = e.pvMax == null ? "Pv,max: doplň z katalogového listu" : (String(e.pvMax).replace(".", ",") + " W");
    return [e.maker, e.series, e.type, mod, e.ip, pv].filter(Boolean).join(" · ");
  }
  function deviceLabel(d) {
    if (!d) return "";
    const bits = [d.label];
    if (d.modules != null) bits.push(String(d.modules).replace(".", ",") + "M");
    if (d.pvW == null) bits.push("Pv doplň z katalogového listu");
    else bits.push(String(d.pvW).replace(".", ",") + " W");
    return bits.join(" · ");
  }

  async function load() {
    let raw = null;
    try { if (global.GCHZLib) raw = await global.GCHZLib.getKv(KEY); } catch (e) { raw = null; }
    if (!raw) {
      try { raw = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e2) { raw = null; }
    }
    custom = { enclosures: [], devices: [] };
    if (raw && typeof raw === "object") {
      custom.enclosures = (Array.isArray(raw.enclosures) ? raw.enclosures : []).map(normCustomEnclosure).filter(Boolean);
      custom.devices = (Array.isArray(raw.devices) ? raw.devices : []).map(normCustomDevice).filter(Boolean);
    }
    return custom;
  }
  async function persist() {
    const payload = { enclosures: custom.enclosures, devices: custom.devices, savedAt: new Date().toISOString() };
    try { localStorage.setItem(LS_KEY, JSON.stringify(payload)); } catch (e) {}
    if (global.GCHZLib) await global.GCHZLib.setKv(KEY, payload);
    return payload;
  }
  async function saveEnclosure(data) {
    const e = normCustomEnclosure(data);
    if (!e || !e.type) throw new Error("Vyplň typ skříně.");
    const i = custom.enclosures.findIndex(function (x) { return x.id === e.id; });
    if (i >= 0) custom.enclosures[i] = e; else custom.enclosures.push(e);
    await persist();
    return e;
  }
  async function deleteEnclosure(id) {
    custom.enclosures = custom.enclosures.filter(function (x) { return x.id !== id; });
    await persist();
  }
  async function saveDevice(data) {
    const e = normCustomDevice(data);
    if (!e || !e.label) throw new Error("Vyplň označení přístroje.");
    const i = custom.devices.findIndex(function (x) { return x.id === e.id; });
    if (i >= 0) custom.devices[i] = e; else custom.devices.push(e);
    await persist();
    return e;
  }
  async function deleteDevice(id) {
    custom.devices = custom.devices.filter(function (x) { return x.id !== id; });
    await persist();
  }
  function exportPayload() {
    return { enclosures: clone(custom.enclosures), devices: clone(custom.devices) };
  }
  async function importPayload(raw) {
    if (!raw || typeof raw !== "object") return;
    const encs = (Array.isArray(raw.enclosures) ? raw.enclosures : []).map(normCustomEnclosure).filter(Boolean);
    const devs = (Array.isArray(raw.devices) ? raw.devices : []).map(normCustomDevice).filter(Boolean);
    encs.forEach(function (e) {
      const i = custom.enclosures.findIndex(function (x) { return x.id === e.id; });
      if (i >= 0) custom.enclosures[i] = e; else custom.enclosures.push(e);
    });
    devs.forEach(function (e) {
      const i = custom.devices.findIndex(function (x) { return x.id === e.id; });
      if (i >= 0) custom.devices[i] = e; else custom.devices.push(e);
    });
    await persist();
  }

  const CHECKS = [
    ["kryti", "Krytí a neporušenost krytů"],
    ["vzdalenosti", "Vzdušné a povrchové vzdálenosti"],
    ["ochrana", "Ochrana před úrazem elektrickým proudem"],
    ["pristroje", "Vestavěné přístroje a jejich údaje"],
    ["svorky", "Svorky, dotažení a označení"],
    ["obvody", "Vnitřní obvody a zapojení"],
    ["funkce", "Funkce (včetně testu chráničů)"],
    ["mechanika", "Mechanika, dveře, upevnění"]
  ];

  function normDbo(d) {
    const src = d && typeof d === "object" ? d : {};
    const o = {
      enclosureId: src.enclosureId || "",
      pvMaxManual: src.pvMaxManual == null ? "" : src.pvMaxManual,
      rdfManual: src.rdfManual == null ? "" : src.rdfManual,
      reserveMode: src.reserveMode === "w" ? "w" : "pct",
      reservePct: src.reservePct == null || src.reservePct === "" ? 15 : src.reservePct,
      reserveW: src.reserveW == null ? "" : src.reserveW,
      peOhm: src.peOhm || "",
      risoMohm: src.risoMohm || "",
      meter: src.meter || "",
      verifyDate: src.verifyDate || "",
      signature: src.signature || "",
      un: src.un || "",
      freq: src.freq || "50 Hz",
      system: src.system || "TN-C-S",
      icc: src.icc || "",
      icw: src.icw || "",
      uimp: src.uimp || "",
      connection: src.connection || "pevné připojení vodičů Cu do svorek přístrojů a svorkovnic N/PE",
      pollution: src.pollution || "2",
      environment: src.environment || "vnitřní",
      manual: Object.assign({}, src.manual || {}),
      checks: {}
    };
    CHECKS.forEach(function (c) {
      const k = c[0];
      if (src.checks && Object.prototype.hasOwnProperty.call(src.checks, k)) o.checks[k] = src.checks[k];
      else o.checks[k] = "ok";
    });
    return o;
  }

  function rdfAuto(n) {
    n = n | 0;
    if (n <= 1) return 1;
    if (n <= 3) return 0.8;
    if (n <= 5) return 0.7;
    if (n <= 9) return 0.6;
    return 0.5;
  }

  function sensMa(s) {
    if (s == null || s === "") return null;
    const n = parseFloat(String(s).replace(",", "."));
    if (!isFinite(n)) return null;
    return Math.round(n * 1000);
  }

  function findDevice(spec) {
    const list = allDevices();
    const hits = list.filter(function (d) {
      if (spec.kind && d.kind !== spec.kind) return false;
      if (spec.family && d.family !== spec.family) return false;
      if (spec.inA != null && Number(d.inA) !== Number(spec.inA)) return false;
      if (spec.char && d.char !== spec.char) return false;
      if (spec.poles != null && Number(d.poles) !== Number(spec.poles)) return false;
      if (spec.sensitivityMa != null && d.sensitivityMa != null && Number(d.sensitivityMa) !== Number(spec.sensitivityMa)) return false;
      if (spec.sensitivityType && d.sensitivityType && d.sensitivityType !== spec.sensitivityType) return false;
      return true;
    });
    if (spec.sensitivityType) {
      const exact = hits.find(function (d) { return d.sensitivityType === spec.sensitivityType; });
      if (exact) return exact;
    }
    return hits[0] || null;
  }

  function suggestCircuit(c) {
    const kind = c.kind === "světelný" ? 10 : 16;
    const In = c.ratedCurrent || kind;
    const ch = c.characteristic || "B";
    if (c.protection === "rcbo" && String(c.phase) !== "3") {
      const family = (c.modules | 0) === 1 ? "LMF" : "OLI";
      return findDevice({ kind: "rcbo", family: family, inA: In, char: ch })
        || findDevice({ kind: "rcbo", inA: In, char: ch });
    }
    const poles = String(c.phase) === "3" ? 3 : 1;
    return findDevice({ kind: "mcb", family: "LTN", inA: In, char: ch, poles: poles })
      || findDevice({ kind: "mcb", family: "LTE", inA: In, char: ch, poles: poles });
  }
  function suggestGroup(g) {
    const In = g.ratedCurrent || 40;
    const poles = String(g.phase) === "3" ? 4 : 2;
    const sens = sensMa(g.sensitivity || "0,03");
    return findDevice({ kind: "rccb", family: "LFN", inA: In, poles: poles, sensitivityMa: sens, sensitivityType: "A" })
      || findDevice({ kind: "rccb", family: "LFE", inA: In, poles: poles, sensitivityMa: sens, sensitivityType: "A" })
      || findDevice({ kind: "rccb", family: "LFN", inA: In, poles: poles, sensitivityMa: sens });
  }
  function suggestMain(p) {
    const In = num(p.mainRatedCurrent);
    if (In == null) return null;
    const poles = String(p.phases) === "3" ? 3 : 1;
    return findDevice({ kind: "mcb", family: "LTN", inA: In, char: "B", poles: poles })
      || findDevice({ kind: "mcb", family: "LTE", inA: In, char: "B", poles: poles });
  }
  function applySuggestions(p) {
    let n = 0;
    if (p && !p.mainDeviceId) {
      const d = suggestMain(p);
      if (d) { p.mainDeviceId = d.id; n++; }
    }
    (p.groups || []).forEach(function (g) {
      if (!g.deviceId) { const d = suggestGroup(g); if (d) { g.deviceId = d.id; n++; } }
    });
    (p.circuits || []).forEach(function (c) {
      if (!c.deviceId) { const d = suggestCircuit(c); if (d) { c.deviceId = d.id; n++; } }
    });
    return n;
  }

  function itemPv(deviceId, manualRaw) {
    const manual = num(manualRaw);
    if (manual != null) return { pv: r2(manual), from: "manual", device: deviceById(deviceId) };
    const d = deviceById(deviceId);
    if (d && d.pvW != null) return { pv: r2(d.pvW), from: "catalog", device: d };
    return { pv: null, from: "", device: d };
  }

  function compute(p) {
    const dbo = normDbo(p && p.dbo);
    const enclosure = dbo.enclosureId ? enclosureById(dbo.enclosureId) : null;
    const manualPvMax = num(dbo.pvMaxManual);
    const pvMax = manualPvMax != null ? r2(manualPvMax) : (enclosure && enclosure.pvMax != null ? r2(enclosure.pvMax) : null);
    const items = [];
    function pushItem(it) {
      const got = itemPv(it.deviceId, dbo.manual[it.key]);
      it.pv = got.pv;
      it.device = got.device;
      it.deviceText = got.device ? deviceLabel(got.device) : "";
      it.missing = got.pv == null;
      items.push(it);
    }
    if ((p.mainModules | 0) > 0 || p.mainDeviceId || num(dbo.manual.main) != null) {
      pushItem({ key: "main", ref: "main", role: "in", fixedRole: true, name: "Hlavní vypínač / jistič", deviceId: p.mainDeviceId || "" });
    }
    if (p.spdDeviceId || num(dbo.manual.spd) != null) {
      pushItem({ key: "spd", ref: "spd", role: "in", fixedRole: true, name: "Přepěťová ochrana", deviceId: p.spdDeviceId || "" });
    }
    (p.groups || []).forEach(function (g) {
      pushItem({
        key: "g:" + g.id, ref: g.id, refKind: "group", role: g.dboInlet ? "in" : "out", fixedRole: false,
        name: g.name || "Chránič", deviceId: g.deviceId || ""
      });
    });
    (p.circuits || []).forEach(function (c) {
      pushItem({
        key: "c:" + c.id, ref: c.id, refKind: "circuit", role: c.dboInlet ? "in" : "out", fixedRole: false,
        name: c.name || "Okruh", deviceId: c.deviceId || ""
      });
    });
    const outCircuits = items.filter(function (it) { return it.refKind === "circuit" && it.role === "out"; });
    const outCount = outCircuits.length;
    const auto = rdfAuto(outCount);
    const manualRdf = num(dbo.rdfManual);
    const rdf = manualRdf != null ? manualRdf : auto;
    let sumOut = 0, sumIn = 0, missing = 0;
    items.forEach(function (it) {
      it.rdf = it.role === "in" ? 1 : rdf;
      if (it.pv == null) { it.contribution = null; missing++; return; }
      it.contribution = it.role === "in" ? r2(it.pv) : r2(it.pv * rdf);
      if (it.role === "in") sumIn = r2(sumIn + it.pv);
      else sumOut = r2(sumOut + it.pv);
    });
    const base = r2(sumOut * rdf + sumIn);
    const pct = num(dbo.reservePct);
    const reservePct = pct == null ? 15 : pct;
    const reserveW = num(dbo.reserveW);
    let reserveAdd, total;
    if (dbo.reserveMode === "w") {
      reserveAdd = r2(reserveW || 0);
      total = r2(base + reserveAdd);
    } else {
      total = r2(base * (1 + reservePct / 100));
      reserveAdd = r2(total - base);
    }
    const reasons = [];
    if (!items.length) reasons.push("Ve výpočtu není žádný přístroj.");
    if (missing) reasons.push("U " + missing + " přístrojů chybí ztrátový výkon Pv. Vyber položku z katalogu, nebo watts doplň ručně.");
    if (!enclosure && manualPvMax == null) reasons.push("Není vybraná skříň.");
    if (pvMax == null) reasons.push("U skříně chybí Pv,max. Doplň ho z katalogového listu.");
    let status = "incomplete";
    if (!reasons.length) status = total <= pvMax + 1e-9 ? "ok" : "bad";
    return {
      dbo: dbo, enclosure: enclosure, pvMax: pvMax, items: items,
      outCount: outCount, rdf: rdf, rdfAuto: auto, rdfIsManual: manualRdf != null,
      sumOut: sumOut, sumIn: sumIn, base: base,
      reserveMode: dbo.reserveMode, reservePct: reservePct, reserveW: reserveW || 0, reserveAdd: reserveAdd,
      total: total, status: status, reasons: reasons, missing: missing
    };
  }

  function fmtW(n) {
    if (n == null || n === "") return "—";
    return String(r2(n)).replace(".", ",") + " W";
  }

  global.GCHZDbo = {
    KEY: KEY,
    DISCLAIMER: DISCLAIMER,
    CHECKS: CHECKS,
    SRC_MINIA: SRC_MINIA,
    load: load,
    allEnclosures: allEnclosures,
    allDevices: allDevices,
    enclosureById: enclosureById,
    deviceById: deviceById,
    enclosureLabel: enclosureLabel,
    deviceLabel: deviceLabel,
    saveEnclosure: saveEnclosure,
    deleteEnclosure: deleteEnclosure,
    saveDevice: saveDevice,
    deleteDevice: deleteDevice,
    exportPayload: exportPayload,
    importPayload: importPayload,
    normDbo: normDbo,
    rdfAuto: rdfAuto,
    suggestCircuit: suggestCircuit,
    suggestGroup: suggestGroup,
    suggestMain: suggestMain,
    applySuggestions: applySuggestions,
    compute: compute,
    fmtW: fmtW,
    builtinCount: function () { return { enclosures: builtinEnclosures.length, devices: devices.length }; }
  };
})(window);
