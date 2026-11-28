// Meilensteine und Bär-Stufe. E2 (27.11.2026): Der Bär entwickelt sich NUR anhand erreichter Meilensteine.
// Ein erreichter Meilenstein wird gespeichert und nie zurückgenommen → die Stufe kann nicht sinken.
(function (PFA) {
  // stufe: ab welcher Bär-Stufe der Meilenstein zählt (0 = keine Stufenänderung)
  const LISTE = [
    { id: 'erste-karte', titel: 'erste Karte beantwortet', stufe: 1, wenn: (s) => s.bewertungen >= 1 },
    { id: 'erster-abschnitt', titel: 'ersten Abschnitt durchgearbeitet', stufe: 2, wenn: (s) => s.abschnitteGelesen >= 1 },
    { id: 'gefestigt-10', titel: '10 Karten gefestigt', stufe: 2, wenn: (s) => s.gefestigt >= 10 },
    { id: 'gefestigt-50', titel: '50 Karten gefestigt', stufe: 3, wenn: (s) => s.gefestigt >= 50 },
    { id: 'erster-fall', titel: 'ersten Fall geübt', stufe: 3, wenn: (s) => s.faelleGeuebt >= 1 },
    { id: 'gefestigt-100', titel: '100 Karten gefestigt', stufe: 3, wenn: (s) => s.gefestigt >= 100 },
    { id: 'thema-ueberwiegend', titel: 'ein Thema überwiegend gefestigt', stufe: 4, wenn: (s) => s.themenUeberwiegend >= 1 },
    { id: 'faelle-5', titel: '5 Fälle geübt', stufe: 4, wenn: (s) => s.faelleGeuebt >= 5 },
    { id: 'gefestigt-250', titel: '250 Karten gefestigt', stufe: 5, wenn: (s) => s.gefestigt >= 250 },
    { id: 'lerntage-10', titel: '10 Lerntage', stufe: 0, wenn: (s) => s.lerntage >= 10 },
    { id: 'lerntage-25', titel: '25 Lerntage', stufe: 0, wenn: (s) => s.lerntage >= 25 },
  ];

  // Liefert die NEU erreichten Meilensteine (bereits erreichte bleiben unberührt).
  function neuErreicht(statistik, erreichtIds) {
    const schon = new Set(erreichtIds);
    return LISTE.filter((m) => !schon.has(m.id) && m.wenn(statistik));
  }

  function baerStufe(erreichtIds) {
    const schon = new Set(erreichtIds);
    return Math.max(1, ...LISTE.filter((m) => schon.has(m.id)).map((m) => m.stufe));
  }

  // Statistik aus dem aktuellen Stand. „gefestigt“ zählt Inhalte, die jemals gefestigt waren (nur aufsteigend).
  function statistik({ lernEintraege, abschnitteGelesen, faelleGeuebt, lerntage, themen }) {
    return {
      bewertungen: lernEintraege.reduce((s, l) => s + (l.bewertungen ?? 0), 0),
      gefestigt: lernEintraege.filter((l) => l.erstmalsGefestigt).length,
      abschnitteGelesen, faelleGeuebt, lerntage,
      themenUeberwiegend: (themen ?? []).filter((t) => t.zahlen.gesamt >= 10 && t.zahlen.gefestigt / t.zahlen.gesamt >= 0.6).length,
    };
  }

  PFA.meilensteine = { LISTE, neuErreicht, baerStufe, statistik };
})(globalThis.PFA = globalThis.PFA || {});
