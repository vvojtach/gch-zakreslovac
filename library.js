/* Společné uložiště půdorysů a rozvaděčů (IndexedDB).
   Starý localStorage se nemaže — po ověřeném přenosu zůstává jako původní kopie. */
(function (global) {
  "use strict";
  const DB_NAME = "gchz-library";
  const DB_VER = 1;

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) { reject(new Error("no-idb")); return; }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("plans")) db.createObjectStore("plans", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb"));
    });
  }

  function done(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb"));
    });
  }

  async function withStore(name, mode, fn) {
    const db = await openDb();
    try {
      const tx = db.transaction(name, mode);
      const out = await fn(tx.objectStore(name));
      await new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("idb"));
        tx.onabort = () => reject(tx.error || new Error("idb-abort"));
      });
      return out;
    } finally {
      db.close();
    }
  }

  function boardScore(d) {
    if (!d || !Array.isArray(d.panels)) return { n: -1, t: "" };
    let t = d.savedAt || "";
    for (const p of d.panels) {
      if (p && p.updatedAt && String(p.updatedAt) > t) t = String(p.updatedAt);
    }
    return { n: d.panels.length, t };
  }

  /* Když existuje IndexedDB i starý localStorage, vezme se úplnější a novější kopie. */
  function pickBoardDb(a, b) {
    const sa = boardScore(a), sb = boardScore(b);
    if (sa.n < 0 && sb.n < 0) return a || b || null;
    if (sa.n <= 0 && sb.n > 0) return b;
    if (sb.n <= 0 && sa.n > 0) return a;
    if (sa.t !== sb.t) return sa.t >= sb.t ? a : b;
    return sa.n >= sb.n ? a : b;
  }

  const api = {
    boardScore,
    pickBoardDb,
    async putPlan(rec) {
      if (!rec || !rec.id) throw new Error("plan");
      await withStore("plans", "readwrite", (store) => done(store.put(rec)));
      const back = await api.getPlan(rec.id);
      if (!back || back.id !== rec.id) throw new Error("plan-verify");
      const imgs = rec.images || {};
      const backImgs = back.images || {};
      for (const k of Object.keys(imgs)) {
        if ((imgs[k] || null) !== (backImgs[k] || null)) throw new Error("plan-verify-img");
      }
      return back;
    },
    async getPlan(id) {
      return withStore("plans", "readonly", (store) => done(store.get(id)));
    },
    async allPlans() {
      const rows = await withStore("plans", "readonly", (store) => done(store.getAll()));
      return Array.isArray(rows) ? rows : [];
    },
    async deletePlan(id) {
      await withStore("plans", "readwrite", (store) => done(store.delete(id)));
    },
    async getKv(key) {
      return withStore("kv", "readonly", (store) => done(store.get(key)));
    },
    async setKv(key, value) {
      await withStore("kv", "readwrite", (store) => done(store.put(value, key)));
      const back = await api.getKv(key);
      if (key === "board-db") {
        const want = JSON.stringify(value == null ? null : value);
        const got = JSON.stringify(back == null ? null : back);
        if (want !== got) throw new Error("board-verify");
      }
      return back;
    }
  };

  global.GCHZLib = api;
})(window);
