// Verbindung zu ts-fsrs 6.0.1 (FSRS-7, DefaultScheduler). Keine eigene Änderung am Algorithmus.
// Einzige Konfiguration: maximumInterval = verbleibende Tage bis zur jeweiligen Prüfung (Übergabe Abschnitt 11).
(function (PFA) {
  const TAG = 86400000;
  const cache = new Map();

  function bib() {
    const F = globalThis.FSRS;
    if (!F || typeof F.DefaultScheduler !== 'function') throw new Error('ts-fsrs ist nicht geladen (vendor/ts-fsrs-6.0.1.umd.js)');
    return F;
  }

  // Tage bis zur Prüfung (mindestens 1). Nach dem Prüfungstag: keine Begrenzung (Standard der Bibliothek).
  function maxIntervall(pruefDatum, jetzt) {
    if (!pruefDatum) return 36500;
    const ende = new Date(pruefDatum + 'T00:00:00');
    const tage = Math.floor((ende - jetzt) / TAG);
    if (tage < 0) return 36500;
    return Math.max(1, tage);
  }

  async function planer(maxIv) {
    if (!cache.has(maxIv)) cache.set(maxIv, bib().DefaultScheduler({ maximumInterval: maxIv }));
    return cache.get(maxIv);
  }

  // Gespeicherte Karten (aus JSON/Backup) haben Datums-Texte – zurück in Date umwandeln.
  function belebe(karte) {
    if (!karte) return karte;
    const k = { ...karte };
    for (const f of ['dueAt', 'lastReviewAt']) if (k[f] && !(k[f] instanceof Date)) k[f] = new Date(k[f]);
    return k;
  }

  async function neueKarte(jetzt) {
    return (await planer(36500)).newCard({ now: jetzt });
  }

  async function bewerte(karte, note, jetzt, pruefDatum) {
    if (![1, 2, 3, 4].includes(note)) throw new Error('Note muss 1–4 sein');
    const p = await planer(maxIntervall(pruefDatum, jetzt));
    const r = p.review({ card: belebe(karte), grade: note, now: jetzt });
    return { karte: r.card, protokoll: r.revlog };
  }

  function faellig(karte, jetzt) {
    const k = belebe(karte);
    return !!k && k.dueAt <= jetzt;
  }

  // Geschätzte Erinnerungswahrscheinlichkeit (0–1) zu einem Zeitpunkt. Nur für spätere Anzeigen vorgesehen.
  async function erinnerung(karte, zeitpunkt) {
    const k = belebe(karte);
    if (!k || !k.lastReviewAt) return null;
    const p = await planer(36500);
    return p.model.forgettingCurve(k, p.chrono.difference(k.lastReviewAt, zeitpunkt));
  }

  PFA.fsrs = { maxIntervall, neueKarte, bewerte, faellig, erinnerung, belebe };
})(globalThis.PFA = globalThis.PFA || {});
