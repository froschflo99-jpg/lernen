// „Weiterlernen“: stellt eine Sitzung aus Wiederholung und Neuem zusammen und nennt für jede Karte den Grund.
// Keine Rückstände: Was heute nicht drankommt, bleibt einfach bereit. Neue Karten sind begrenzt (Konzept 3).
(function (PFA) {
  const T = () => PFA.TEXTE;

  function stelleZusammen({ ix, lernMap, jetzt, grenzen, nurThema = null, nurIds = null, auffuellen = 0 }) {
    const g = { ...PFA.KONFIG.sitzung, ...(grenzen ?? {}) };
    const gezielt = PFA.KONFIG.nurGezielt ?? [];
    const themen = ix.themen.filter((t) => nurThema ? t.schluessel === nurThema : !gezielt.includes(t.nr));
    const reihenfolge = themen.flatMap((t) => t.abfragbar).filter((id) => !nurIds || nurIds.has(id));
    const wiederholung = [], neu = [];
    for (const id of reihenfolge) {
      const l = lernMap.get(id);
      if (!l || !l.bewertungen) { neu.push(id); continue; }
      const faellig = PFA.fsrs.faellig(l.fsrs, jetzt);
      if (l.vorgezogen || faellig) wiederholung.push({ id, l, faellig });
    }
    wiederholung.sort((a, b) => (b.l.vorgezogen ? 1 : 0) - (a.l.vorgezogen ? 1 : 0) || PFA.fsrs.belebe(a.l.fsrs).dueAt - PFA.fsrs.belebe(b.l.fsrs).dueAt);
    const auswahl = [];
    for (const w of wiederholung.slice(0, g.wiederholungen)) {
      const art = w.l.vorgezogen ? 'aus_fall' : (w.l.letzteNote <= 2 ? 'auffrischen_unsicher' : 'auffrischen_halten');
      auswahl.push({ id: w.id, grund: { art, text: T().grund[art] } });
    }
    for (const id of neu.slice(0, g.neu)) {
      const thema = ix.themaVon.get(id);
      const abschnitt = ix.abschnitte.get(ix.abschnittVon.get(id));
      auswahl.push({ id, grund: { art: 'neu', text: T().grund.neu(thema?.bezeichnung ?? '', abschnitt?.titel) } });
    }
    // Freiwillig üben (Abschnitt/Thema gezielt gewählt): Ist zu wenig fällig, kommen auch Karten dazu, die noch nicht dran wären –
    // sonst endet die Runde sofort mit 0 Karten (Fehler, gemeldet 03.12.2026). Reihenfolge: was am ehesten wieder dran ist, zuerst.
    if (auffuellen > auswahl.length) {
      const schon = new Set(auswahl.map((k) => k.id));
      const rest = reihenfolge.filter((id) => !schon.has(id) && lernMap.get(id)?.bewertungen)
        .sort((a, b) => PFA.fsrs.belebe(lernMap.get(a).fsrs).dueAt - PFA.fsrs.belebe(lernMap.get(b).fsrs).dueAt);
      for (const id of rest.slice(0, auffuellen - auswahl.length)) auswahl.push({ id, grund: { art: 'ueben', text: T().grund.ueben } });
    }
    return {
      karten: auswahl,
      bereit: wiederholung.length, neuVerfuegbar: neu.length,
      // grobe Schätzung für die Anzeige (ca. 30 s pro Wiederholung, 60 s pro neuer Karte)
      minuten: Math.max(1, Math.round((Math.min(wiederholung.length, g.wiederholungen) * 30 + Math.min(neu.length, g.neu) * 60) / 60)),
    };
  }

  // „Nochmal“ (Note 1): Karte kommt am Ende DERSELBEN Runde noch einmal (wie bei Anki).
  // Der FSRS-Algorithmus bleibt unverändert – das ist nur die Reihenfolge in der Runde.
  // Höchstens MAX_NOCHMAL Wiederholungen pro Karte und Runde, damit keine Endlosschleife entsteht.
  const MAX_NOCHMAL = 3;
  function haengeNochmalAn(karten, id) {
    const schon = karten.filter((k) => k.id === id).length - 1;
    if (schon >= MAX_NOCHMAL) return karten;
    return [...karten, { id, grund: { art: 'nochmal', text: T().grund.nochmal } }];
  }

  PFA.sitzung = { stelleZusammen, haengeNochmalAn, MAX_NOCHMAL };
})(globalThis.PFA = globalThis.PFA || {});
