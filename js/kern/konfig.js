// Feste Einstellungen der App-Logik. Alle Schwellen sind Vorschläge (Konzept Abschnitt 5) und hier änderbar,
// ohne dass gespeicherte Lernstände verloren gehen (sie werden bei jeder Anzeige neu berechnet).
(function (PFA) {
  PFA.KONFIG = {
    appVersion: '0.1.3-geruest',
    speicherSchema: 1, // Version des IndexedDB-Aufbaus (Migrationen in js/speicher.js)
    sicherungsFormat: 1,
    paketFormate: [2, 3], // unterstützte formatVersion des Inhaltspakets
    lernbareTypen: ['karte', 'frage', 'begriff'], // werden in FSRS abgefragt
    abfragbarerStatus: ['belegt'], // 🟠 unklar / 🟣 ki-erstellt werden gelesen, aber nicht abgefragt
    gefestigt: { minStabilitaetTage: 21, minErfolgsTage: 2 },
    sitzung: { wiederholungen: 20, neu: 8, nachschlag: 10 },
    fsrsZustand: { neu: 0, lernen: 1, wiederholen: 2, neuLernen: 3 },
    sicherung: { abstandTage: 7, internBehalten: 4 },
    hauptpruefung: 'PT2',
  };
})(globalThis.PFA = globalThis.PFA || {});
