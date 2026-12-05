// Alle Texte der Oberfläche an EINER Stelle. Änderungen an Beschriftungen nur hier.
// Regel: keine Schuld-, Druck- oder Verlust-Sätze (wird in tests/teste-app-kern.mjs geprüft).
(function (PFA) {
  PFA.TEXTE = {
    // E1 (27.11.2026): vier FSRS-Bewertungen (Again/Hard/Good/Easy). Beschriftung am 27.11.2026 vom Partner festgelegt
    // (Konzept 4.5). Änderung hier wirkt sich nicht auf gespeicherte Daten aus (gespeichert wird nur die Note 1–4).
    bewertung: [
      { note: 1, schluessel: 'nochmal', titel: 'Nochmal', hilfe: 'Nicht gewusst oder Wichtiges falsch' },
      { note: 2, schluessel: 'schwer', titel: 'Mit Mühe', hilfe: 'Richtig, aber unsicher oder mit Mühe' },
      { note: 3, schluessel: 'gut', titel: 'Gewusst', hilfe: 'Sicher gewusst' },
      { note: 4, schluessel: 'leicht', titel: 'Sofort gewusst', hilfe: 'Sofort und ohne Mühe gewusst' },
    ],
    stufen: { offen: 'offen', angeschaut: 'angeschaut', aufbau: 'im Aufbau', gefestigt: 'gefestigt' },
    grund: {
      auffrischen_unsicher: 'Auffrischen – letztes Mal unsicher',
      auffrischen_halten: 'Auffrischen – damit es bis zur Prüfung hält',
      aus_fall: 'Aus deiner Fallübung',
      nochmal: 'Nochmal – gleich noch einmal üben',
      ueben: 'Freiwillig üben – wäre noch nicht dran',
      neu: (thema, abschnitt) => `Neu – ${thema}${abschnitt ? ', ' + abschnitt : ''}`,
    },
    begruessung: ['Schön, dass du da bist!', 'Hallo! Schön, dich zu sehen.', 'Willkommen zurück!', 'Hallo, wir machen in deinem Tempo weiter.'],
    sitzungsende: (n) => (n === 1 ? 'Heute geschafft: 1 Karte' : `Heute geschafft: ${n} Karten`),
    nachFalsch: 'Gut, dass du das jetzt weißt. Die Karte kommt am Ende dieser Runde nochmal.',
    fortschrittHinweis: 'Zeigt, wie gut du die Inhalte dieser App kannst, nicht, wie die Prüfung ausgeht.',
    inVorbereitung: 'in Vorbereitung',
    platzhalterBanner: 'Platzhalter-Daten: Das sind keine Lerninhalte. Die echten Inhalte kommen erst nach der Quellenprüfung und deiner Freigabe.',
    entwurfSimulation: 'Entwurf: Dieser Ablauf ist ein Übungsvorschlag, kein bestätigter Prüfungsablauf. Er wird mit den Schulvorgaben abgeglichen.',
    offenKlaerung: '🟡 Noch offen – Klärung mit der Schülerin erforderlich',
    quelleFehlt: 'Für diesen Teil liegt noch keine Unterlage vor.',
    sicherungTipp: 'Eine neue Sicherung ist bereit. Mit einem Tipp speicherst du sie als Datei.',
    meilenstein: (titel) => `Geschafft: ${titel} 🎉`,
    gespeichert: '✓ Fortschritt gespeichert',
    chipAutomatisch: 'speichert automatisch',
    chipGespeichert: 'automatisch gespeichert',
    endeGespeichert: 'Alles ist automatisch gespeichert.',
    nichtGespeichert: 'Speichern hat gerade nicht geklappt. Bitte die App neu laden und unter „Mehr“ eine Sicherung speichern.',
    rundeFortsetzen: (n) => `Runde fortsetzen (noch ${n} ${n === 1 ? 'Karte' : 'Karten'})`,
  };
  // Wörter, die in keinem Bär-/Hinweistext vorkommen dürfen (Test)
  PFA.VERBOTENE_WOERTER = ['verpasst', 'leider', 'schade', 'enttäusch', 'rückstand', 'überfällig', 'streak', 'verloren', 'schon wieder', 'endlich', 'musst', 'pflicht', 'versäumt', 'faul'];
})(globalThis.PFA = globalThis.PFA || {});
