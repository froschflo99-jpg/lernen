// Eigene Bearbeitungen der Schülerin (Vorschlag „Inhalte bearbeiten“, Abschnitt 0; seit App 0.1.4).
// Das Inhaltspaket wird NIE verändert. Eine Bearbeitung liegt als eigene Schicht darüber (Speicherbereich „bearbeitungen“),
// hängt an der festen ID des Inhalts und lässt den Lernstand (FSRS) unberührt.
(function (PFA) {
  // Welches Feld ist „die Antwort“? Nur diese Typen sind bearbeitbar.
  const FELD = { karte: 'rueckseite', begriff: 'erklaerung', lernabschnitt: 'text' };

  const feld = (d) => (d ? FELD[d.typ] ?? null : null);
  const bearbeitbar = (d) => !!feld(d) && typeof (d.inhalt ?? {})[feld(d)] === 'string';

  // Neue oder geänderte Bearbeitung. „basis“ = Text im Inhaltspaket zum Zeitpunkt der Bearbeitung
  // (damit die App merkt, wenn ein späteres Paket die Originalantwort ändert).
  function erstelle(d, text, jetzt, alt) {
    const f = feld(d);
    if (!f) throw new Error('Dieser Inhalt kann nicht bearbeitet werden.');
    const sauber = String(text ?? '').trim();
    if (!sauber) throw new Error('Die Antwort darf nicht leer sein.');
    return { id: d.id, feld: f, text: sauber, basis: d.inhalt[f], erstellt: alt?.erstellt ?? jetzt.toISOString(), datum: jetzt.toISOString() };
  }

  // Inhalt so, wie er angezeigt wird: Paket + eigene Bearbeitung darüber.
  function inhalt(d, b) {
    const i = d?.inhalt ?? {};
    if (!b || b.feld !== feld(d)) return i;
    return { ...i, [b.feld]: b.text };
  }

  // Hat das Inhaltspaket die Originalantwort geändert, seit sie bearbeitet wurde?
  const paketGeaendert = (d, b) => !!(b && d && (d.inhalt ?? {})[b.feld] !== b.basis);

  // Ist die Bearbeitung identisch mit dem Original? Dann ist sie überflüssig (wird nicht gespeichert).
  const ohneSterne = (s) => String(s ?? '').replace(/\*\*([^*]+?)\*\*/g, '$1').trim();
  const gleichWieOriginal = (d, text) => ohneSterne(text) === ohneSterne((d?.inhalt ?? {})[feld(d)]);

  PFA.bearbeitung = { FELD, feld, bearbeitbar, erstelle, inhalt, paketGeaendert, gleichWieOriginal, ohneSterne };
})(globalThis.PFA = globalThis.PFA || {});
