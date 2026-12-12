// Feste Einstellungen der App-Logik. Alle Schwellen sind Vorschläge (Konzept Abschnitt 5) und hier änderbar,
// ohne dass gespeicherte Lernstände verloren gehen (sie werden bei jeder Anzeige neu berechnet).
(function (PFA) {
  PFA.KONFIG = {
    appVersion: '0.1.8',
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
