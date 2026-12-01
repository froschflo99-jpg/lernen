// IndexedDB. Zwei getrennte Datenbanken:
//   „pfa-lernapp“        – echter Lernstand (nur mit importiertem echten Inhaltspaket)
//   „pfa-lernapp-probe“  – Probemodus mit Platzhaltern; wird nie mit dem echten Lernstand vermischt
// Getrennte Speicherbereiche: „paket“ (Inhalte, wird beim Import ersetzt) und alles andere (Lernstand, wird NIE vom Import überschrieben).
(function (PFA) {
  const STORES = {
    meta: { keyPath: 'k' }, paket: { keyPath: 'k' }, einstellungen: { keyPath: 'k' },
    karten: { keyPath: 'id' }, archiv: { keyPath: 'id' }, gelesen: { keyPath: 'id' },
    meilensteine: { keyPath: 'id' }, lerntage: { keyPath: 'tag' },
    revlog: { autoIncrement: true }, sicherungen: { autoIncrement: true }, faelle: { autoIncrement: true },
    bearbeitungen: { keyPath: 'id' }, // seit Schema 2 (App 0.1.4): eigene Fassungen der Schülerin
  };
  const LERNSTAND = ['karten', 'archiv', 'gelesen', 'meilensteine', 'lerntage', 'revlog', 'faelle', 'einstellungen', 'bearbeitungen'];

  // Migrationen: nur hinzufügen, nie Speicherbereiche löschen. Index = Zielversion.
  const MIGRATIONEN = {
    1: (db) => { for (const [n, o] of Object.entries(STORES)) if (n !== 'bearbeitungen' && !db.objectStoreNames.contains(n)) db.createObjectStore(n, o); },
    // 2: nur NEU anlegen – alle bestehenden Bereiche (Lernstand) bleiben unberührt.
    2: (db) => { if (!db.objectStoreNames.contains('bearbeitungen')) db.createObjectStore('bearbeitungen', STORES.bearbeitungen); },
  };

  function oeffne(name) {
    return new Promise((ok, fehl) => {
      const r = indexedDB.open(name, PFA.KONFIG.speicherSchema);
      r.onupgradeneeded = (e) => { for (let v = e.oldVersion + 1; v <= PFA.KONFIG.speicherSchema; v++) MIGRATIONEN[v](r.result); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fehl(r.error);
      r.onblocked = () => fehl(new Error('Die App ist in einem anderen Tab geöffnet. Bitte dort schließen.'));
    });
  }

  const p = (req) => new Promise((ok, fehl) => { req.onsuccess = () => ok(req.result); req.onerror = () => fehl(req.error); });

  function db(dbh) {
    // Schreibvorgänge mit durability 'strict': der Browser meldet „fertig“ erst, wenn die Daten auf dem Datenträger sind
    // (Schutz bei leerem Akku oder abruptem Schließen). Ältere Browser ignorieren die Option.
    const tx = (stores, modus = 'readonly') => (modus === 'readwrite' ? dbh.transaction(stores, modus, { durability: 'strict' }) : dbh.transaction(stores, modus));
    return {
      name: dbh.name,
      get: (s, k) => p(tx(s).objectStore(s).get(k)),
      alle: (s) => p(tx(s).objectStore(s).getAll()),
      schluessel: (s) => p(tx(s).objectStore(s).getAllKeys()),
      put: (s, v) => p(tx(s, 'readwrite').objectStore(s).put(v)),
      add: (s, v) => p(tx(s, 'readwrite').objectStore(s).add(v)),
      del: (s, k) => p(tx(s, 'readwrite').objectStore(s).delete(k)),
      // Mehrere Änderungen in EINER Transaktion: alles oder nichts.
      gemeinsam: (stores, fn) => new Promise((ok, fehl) => {
        const t = tx(stores, 'readwrite');
        const o = Object.fromEntries(stores.map((s) => [s, t.objectStore(s)]));
        try { fn(o); } catch (e) { t.abort(); fehl(e); return; }
        t.oncomplete = () => ok(); t.onerror = () => fehl(t.error); t.onabort = () => fehl(t.error ?? new Error('abgebrochen'));
      }),
      schliessen: () => dbh.close(),
    };
  }

  PFA.speicher = {
    STORES, LERNSTAND,
    async oeffne(name) { return db(await oeffne(name)); },
    NAME_ECHT: 'pfa-lernapp', NAME_PROBE: 'pfa-lernapp-probe',
  };
})(globalThis.PFA = globalThis.PFA || {});
