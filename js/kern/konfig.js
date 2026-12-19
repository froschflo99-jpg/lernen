// Feste Einstellungen der App-Logik. Alle Schwellen sind Vorschläge (Konzept Abschnitt 5) und hier änderbar,
// ohne dass gespeicherte Lernstände verloren gehen (sie werden bei jeder Anzeige neu berechnet).
(function (PFA) {
  PFA.KONFIG = {
    appVersion: '0.2.2',
    // 13.12.2026 (Wünsche der Schülerin, Doc 5): Anzeigenamen überschreiben, ohne das Inhaltspaket neu zu bauen
    themenNamen: { 'PT2-waermekaelte': 'Wärme- und Kälteanwendung', 'medPT2-unterricht-diabetes': 'Diabetes mellitus (Unterricht med. PT 2)' },
    titelErsatz: [['was nur die DGKP darf', 'Was nur eine DGKP darf']],
    nurGrundlagen: ['kompetenz', 'terminologie', 'waermekaelte'], // erscheinen nur unter „Grundlagen“
    medEigene: ['pharmakologie', 'praxis'], // eigene med.-PT-2-Einheiten (im Paket technisch unter PT2 abgelegt)
    // haupt = eigene med.-PT-2-Einheit (Kachel mit Balken); thema = Inhalte stecken (auch) in einem PT-2-Thema
    // Bereiche laut med.-PT-2-Themenübersicht (Stand Landkarte 12.12.). thema = dort stecken Inhalte schon drin.
    // Reihenfolge und Namen wie in der offiziellen med.-PT-2-Themenübersicht (Stand August 2025), 12 Themen.
    medBereiche: [
      { titel: 'Pharmakologie', haupt: 'PT2-pharmakologie' },
      { titel: 'Der medizinische Notfall', haupt: 'medPT2-notfall', thema: 'PT2-02', teil: true }, // thema = Rückfall für ältere Pakete
      { titel: 'Respirationstrakt', thema: 'PT2-03' },
      { titel: 'ZNS und Sinnesorgane', thema: 'PT2-04', teil: true },
      { titel: 'Bewegungsapparat' },
      { titel: 'Haut und chronische Wunden', thema: 'PT2-06' },
      { titel: 'Körperbildstörungen' },
      { titel: 'Verdauungstrakt und Stoffwechsel', haupt: 'medPT2-verdauung', thema: 'PT2-08', teil: true, auch: 'Diabetes: PT-2-Thema 08 · Obstipation, Diarrhö, Stoma: PT-2-Thema 09' },
      { titel: 'Niere und Harnwege', thema: 'PT2-09', teil: true },
      { titel: 'Onkologische Erkrankungen' },
      { titel: 'Hygiene und Infektionslehre, Grundzüge der Chirurgie' },
      { titel: 'Psychische und kognitive Beeinträchtigungen' },
    ],
    speicherSchema: 2, // Version des IndexedDB-Aufbaus (Migrationen in js/speicher.js)
    sicherungsFormat: 1,
    paketFormate: [2, 3], // unterstützte formatVersion des Inhaltspakets
    lernbareTypen: ['karte', 'frage', 'begriff'], // werden in FSRS abgefragt
    abfragbarerStatus: ['belegt', 'ergaenzung'], // 06.12.2026: 🟣 Ergänzungen der Schülerin auf ihren Wunsch mit abfragen (sichtbar markiert)
    nurGezielt: ['terminologie', 'waermekaelte'], // nur über „Grundlagen“ lernen, nicht in „Weiterlernen“ (157 Begriffe würden sonst die neuen Karten verdrängen)
    ohneFortschritt: ['waermekaelte'], // 12.12.2026: nur zum Anschauen und Üben – Bewertungen werden NICHT gespeichert (Wunsch der Schülerin, Partner-OK)
    // 🟠 unklar / 🟣 ki-erstellt werden gelesen, aber nicht abgefragt
    gefestigt: { minStabilitaetTage: 21, minErfolgsTage: 2 },
    sitzung: { wiederholungen: 20, neu: 8, nachschlag: 10 },
    fsrsZustand: { neu: 0, lernen: 1, wiederholen: 2, neuLernen: 3 },
    sicherung: { abstandTage: 7, internBehalten: 4 },
    hauptpruefung: 'PT2',
  };
})(globalThis.PFA = globalThis.PFA || {});
