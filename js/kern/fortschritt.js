// Fortschritt: vier Stufen pro Inhalt, Balken pro Thema, Gesamtüberblick. Keine „Prüfungsreife“.
// Pausen senken keine Stufe: „gefestigt“ hängt an der FSRS-Stabilität, die sich nur durch eine Bewertung ändert.
(function (PFA) {
  const K = () => PFA.KONFIG;

  // lern: Lernstand-Eintrag (oder undefined); gelesen: wurde der zugehörige Abschnitt geöffnet?
  function stufe(lern, gelesen) {
    if (!lern || !lern.bewertungen) return gelesen ? 'angeschaut' : 'offen';
    const k = lern.fsrs ?? {};
    const g = K().gefestigt;
    if (k.state === K().fsrsZustand.wiederholen && (k.stability ?? 0) >= g.minStabilitaetTage
        && (lern.erfolgsTage?.length ?? 0) >= g.minErfolgsTage && lern.letzteNote !== 1) return 'gefestigt';
    return 'aufbau';
  }

  function zaehle(ids, lernMap, gelesenFn) {
    const z = { offen: 0, angeschaut: 0, aufbau: 0, gefestigt: 0, gesamt: ids.length };
    for (const id of ids) z[stufe(lernMap.get(id), gelesenFn(id))]++;
    return z;
  }

  // Ein Thema ohne abfragbare Inhalte ist „in Vorbereitung“ – nie 0 %.
  function themen(ix, lernMap, gelesenAbschnitte) {
    const gelesenFn = (id) => gelesenAbschnitte.has(ix.abschnittVon.get(id));
    return ix.themen.map((t) => {
      const z = zaehle(t.abfragbar, lernMap, gelesenFn);
      return { ...t, zahlen: z, status: z.gesamt === 0 ? 'in_vorbereitung' : 'aktiv', begonnen: z.gesamt > 0 && z.offen < z.gesamt };
    });
  }

  // Gesamt: jedes Thema mit Inhalten zählt gleich viel (Annahme, nicht bestätigt – Konzept 5.3).
  function gesamt(themenListe, pruefung) {
    const alle = themenListe.filter((t) => !pruefung || t.pruefung === pruefung);
    const aktiv = alle.filter((t) => t.status === 'aktiv');
    const anteil = aktiv.length ? aktiv.reduce((s, t) => s + t.zahlen.gefestigt / t.zahlen.gesamt, 0) / aktiv.length : 0;
    return { themenGesamt: alle.length, themenMitInhalt: aktiv.length, anteilGefestigt: anteil };
  }

  PFA.fortschritt = { stufe, zaehle, themen, gesamt };
})(globalThis.PFA = globalThis.PFA || {});
