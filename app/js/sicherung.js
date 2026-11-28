// Datensicherung (Übergabe 9.5): Export als Datei, Import mit Vorschau, automatische Sicherung vor jedem Import,
// wöchentliche interne Sicherung (die letzten 4 bleiben). Android erlaubt kein unbemerktes Schreiben von Dateien,
// deshalb wird die Datei mit einem Tipp gespeichert oder geteilt.
(function (PFA) {
  const S = () => PFA.speicher;

  async function erstelle(db, anlass) {
    const daten = {};
    for (const s of [...S().LERNSTAND, 'paket']) daten[s] = await db.alle(s);
    const paket = daten.paket.find((x) => x.k === 'aktuell')?.wert;
    return {
      format: 'pfa-sicherung', formatVersion: PFA.KONFIG.sicherungsFormat, appVersion: PFA.KONFIG.appVersion,
      erstellt: new Date().toISOString(), anlass, datenbank: db.name,
      info: { karten: daten.karten.length, wiederholungen: daten.revlog.length, paketErstellt: paket?.erstellt ?? null, platzhalter: paket?.platzhalter === true },
      daten,
    };
  }

  function pruefe(s) {
    if (!s || s.format !== 'pfa-sicherung') return 'Das ist keine Sicherungsdatei der Lern-App.';
    if (s.formatVersion > PFA.KONFIG.sicherungsFormat) return 'Diese Sicherung stammt aus einer neueren App-Version.';
    if (!s.daten || !Array.isArray(s.daten.karten)) return 'Die Sicherung ist unvollständig.';
    return null;
  }

  async function intern(db, anlass) {
    const s = await erstelle(db, anlass);
    await db.add('sicherungen', s);
    const keys = await db.schluessel('sicherungen');
    for (const k of keys.slice(0, Math.max(0, keys.length - PFA.KONFIG.sicherung.internBehalten))) await db.del('sicherungen', k);
    await db.put('meta', { k: 'letzteInterneSicherung', wert: s.erstellt });
    return s;
  }

  // Stellt eine Sicherung wieder her. Vorher wird der aktuelle Stand intern gesichert.
  async function wiederherstellen(db, s) {
    const fehler = pruefe(s);
    if (fehler) throw new Error(fehler);
    await intern(db, 'vor Wiederherstellung');
    const stores = [...S().LERNSTAND, 'paket'];
    await db.gemeinsam(stores, (o) => {
      for (const st of stores) {
        o[st].clear();
        for (const v of s.daten[st] ?? []) o[st].add(v);
      }
    });
  }

  function dateiname(s) { return `PFA-Lernapp_Sicherung_${PFA.lernstand.tag(new Date(s.erstellt))}${s.info.platzhalter ? '_PROBEMODUS' : ''}.json`; }

  async function speichereDatei(s) {
    const name = dateiname(s);
    const blob = new Blob([JSON.stringify(s)], { type: 'application/json' });
    const datei = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
    if (datei && navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], title: name }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    await PFA.app?.db?.put('meta', { k: 'letzteDateiSicherung', wert: new Date().toISOString() });
    return 'gespeichert';
  }

  PFA.sicherung = { erstelle, pruefe, intern, wiederherstellen, speichereDatei, dateiname };
})(globalThis.PFA = globalThis.PFA || {});
