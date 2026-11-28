// Lernstand-Eintrag pro Inhalt fortschreiben (rein rechnerisch; Speichern übernimmt js/speicher.js).
(function (PFA) {
  const tag = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

  function leer(id, karte, jetzt) {
    return { id, fsrs: karte, bewertungen: 0, letzteNote: null, erfolgsTage: [], erstmalsGefestigt: null, vorgezogen: null, angelegt: jetzt.toISOString(), korrigiert: false };
  }

  // Wendet eine Bewertung an. note 1 = Nochmal, 2 = Schwer, 3 = Gut, 4 = Leicht.
  function wendeAn(lern, neueKarte, note, jetzt) {
    const n = { ...lern, fsrs: neueKarte, bewertungen: (lern.bewertungen ?? 0) + 1, letzteNote: note, vorgezogen: null, korrigiert: false };
    if (note >= 2) n.erfolgsTage = [...new Set([...(lern.erfolgsTage ?? []), tag(jetzt)])];
    if (!n.erstmalsGefestigt && PFA.fortschritt.stufe(n, true) === 'gefestigt') n.erstmalsGefestigt = jetzt.toISOString();
    return n;
  }

  PFA.lernstand = { leer, wendeAn, tag };
})(globalThis.PFA = globalThis.PFA || {});
