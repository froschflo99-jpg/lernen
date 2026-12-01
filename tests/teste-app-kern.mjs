#!/usr/bin/env node
// Selbsttest der App-Logik (ohne Oberfläche). Lädt die Dateien wie der Browser (klassische Skripte).
// Aufruf: node app/tests/teste-app-kern.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console, Date, Math, JSON, Promise, setTimeout, Map, Set, Error, Array, Object, Number, String };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['vendor/ts-fsrs-6.0.1.umd.js', 'js/texte.js', 'js/kern/konfig.js', 'js/kern/fsrs-adapter.js', 'js/kern/paket.js',
  'js/kern/fortschritt.js', 'js/kern/lernstand.js', 'js/kern/meilensteine.js', 'js/kern/sitzung.js', 'js/kern/bearbeitung.js', 'js/baer.js', 'platzhalter/platzhalter-inhalt.js'])
  vm.runInContext(readFileSync(join(APP, f), 'utf8'), ctx, { filename: f });
const P = ctx.PFA;

let ok = 0, schlecht = 0;
const p = (gut, text, extra = '') => { console.log(`${gut ? 'OK    ' : 'FEHLER'}  ${text}${gut ? '' : '  ' + extra}`); gut ? ok++ : schlecht++; };
const D = (s) => new Date(s);
const TAG = 86400000;

// ---------- FSRS-Begrenzung auf das Prüfungsdatum
p(P.fsrs.maxIntervall('2027-01-29', D('2027-01-28T10:00:00')) === 1, 'Max. Intervall am Tag vor der Prüfung = 1');
p(P.fsrs.maxIntervall('2027-01-29', D('2027-03-01T10:00:00')) === 36500, 'Nach der Prüfung keine Begrenzung');
{
  let karte = await P.fsrs.neueKarte(D('2026-11-28T10:00:00'));
  let jetzt = D('2026-11-28T10:00:00'), ueber = 0;
  for (let i = 0; i < 12; i++) {
    const r = await P.fsrs.bewerte(karte, 4, jetzt, '2027-01-29');
    karte = r.karte;
    if (karte.dueAt > D('2027-01-29T23:59:59')) ueber++;
    jetzt = new Date(Math.max(+karte.dueAt, +jetzt + 60000));
    if (jetzt > D('2027-01-29')) break;
  }
  p(ueber === 0, 'Auch bei „Leicht“ liegt keine Wiederholung nach dem Prüfungstag (PT 2)');
}

// ---------- Stufen und „gefestigt“
async function lerne(noten, start = '2026-11-28T09:00:00') {
  let jetzt = D(start);
  let l = P.lernstand.leer('x', await P.fsrs.neueKarte(jetzt), jetzt);
  for (const n of noten) {
    const r = await P.fsrs.bewerte(l.fsrs, n, jetzt, '2027-01-29');
    l = P.lernstand.wendeAn(l, r.karte, n, jetzt);
    jetzt = new Date(Math.max(+P.fsrs.belebe(r.karte).dueAt, +jetzt + TAG));
  }
  return l;
}
p(P.fortschritt.stufe(undefined, false) === 'offen', 'Nie gesehen = offen');
p(P.fortschritt.stufe(undefined, true) === 'angeschaut', 'Abschnitt gelesen = angeschaut');
const einmal = await lerne([3]);
p(P.fortschritt.stufe(einmal, true) === 'aufbau', 'Einmal richtig ist NICHT gefestigt (im Aufbau)');
const oft = await lerne([3, 3, 3, 3, 3]);
p(P.fortschritt.stufe(oft, true) === 'gefestigt', 'Mehrmals an verschiedenen Tagen „Gut“ = gefestigt', JSON.stringify({ s: oft.fsrs.stability, tage: oft.erfolgsTage }));
p(!!oft.erstmalsGefestigt, 'Zeitpunkt „erstmals gefestigt“ wird gespeichert');
const vergessen = await lerne([3, 3, 3, 3, 3, 1]);
p(P.fortschritt.stufe(vergessen, true) === 'aufbau' && !!vergessen.erstmalsGefestigt, 'Nach „Nochmal“ zurück im Aufbau, „erstmals gefestigt“ bleibt (für Meilensteine)');
p(P.fortschritt.stufe(oft, true) === P.fortschritt.stufe(JSON.parse(JSON.stringify(oft)), true), 'Pause ändert die Stufe nicht (Stufe hängt nicht an der Uhrzeit)');

// ---------- Meilensteine / Bär
{
  const leerStat = { bewertungen: 0, gefestigt: 0, abschnitteGelesen: 0, faelleGeuebt: 0, lerntage: 0, themenUeberwiegend: 0 };
  const a = P.meilensteine.neuErreicht({ ...leerStat, bewertungen: 5, abschnitteGelesen: 1, gefestigt: 60 }, []).map((m) => m.id);
  p(a.includes('erster-abschnitt') && a.includes('gefestigt-50'), 'Meilensteine werden erkannt');
  const stufe = P.meilensteine.baerStufe(a);
  p(stufe === 3, 'Bär-Stufe aus Meilensteinen (3)', String(stufe));
  const spaeter = P.meilensteine.neuErreicht({ ...leerStat }, a);
  p(spaeter.length === 0 && P.meilensteine.baerStufe(a) === 3, 'Schlechtere Statistik (Pause, falsche Antworten) senkt die Bär-Stufe nie');
  p(P.meilensteine.baerStufe([]) === 1, 'Bär startet freundlich auf Stufe 1');
}

// ---------- Platzhalter-Paket, Themen „in Vorbereitung“
const pk = P.PLATZHALTER_PAKET;
const pr = P.paket.pruefePaket(pk);
p(pr.ok && pr.info.platzhalter, 'Platzhalter-Paket ist gültig und als Platzhalter gekennzeichnet', pr.fehler.join('; '));
const texte = JSON.stringify(pk.datensaetze.map((d) => d.inhalt));
p(pk.datensaetze.every((d) => JSON.stringify(d.inhalt).includes('Platzhalter')), 'Jeder Platzhalter-Datensatz ist im Text als Platzhalter erkennbar');
const ix = P.paket.index(pk);
const th = P.fortschritt.themen(ix, new Map(), new Set());
const pt2 = th.filter((t) => t.pruefung === 'PT2');
p(pt2.length === 14, 'Alle 14 PT-2-Themen sind angelegt', String(pt2.length));
p(pt2.map((t) => t.nr).join(',') === '01,02,03,04,05,06,07,08,09,10,11,12,13,14', 'Themen in der Reihenfolge der offiziellen Übersicht');
p(pt2.filter((t) => t.status === 'in_vorbereitung').length === 12, 'Themen ohne Inhalte stehen auf „in Vorbereitung“ (nicht 0 %)');
const g = P.fortschritt.gesamt(th, 'PT2');
p(g.themenMitInhalt === 2 && g.themenGesamt === 14, 'Gesamt: „2 von 14 Themen in der App“');
const dm = pt2.find((t) => t.nr === '08');
p(!dm.abfragbar.includes('ph-0301') && !dm.abfragbar.includes('ph-0001'), 'Unklare Inhalte (🟠) und Lesetexte werden nicht abgefragt');
p(dm.geplant === 40, 'Geplante Anzahl wird übernommen (für „x von ca. y“)');

// ---------- Sitzung „Weiterlernen“
{
  const jetzt = D('2026-12-01T10:00:00');
  const s = P.sitzung.stelleZusammen({ ix, lernMap: new Map(), jetzt, grenzen: { neu: 5 } });
  p(s.karten.length === 5 && s.karten.every((k) => k.grund.art === 'neu'), 'Neue Karten sind begrenzt und tragen den Grund „Neu“');
  p(s.karten[0].grund.text.includes('Themenbereich'), 'Grund nennt das Thema', s.karten[0].grund.text);
  const lernMap = new Map();
  const alt = await lerne([2], '2026-11-25T10:00:00'); alt.id = 'ph-0101'; lernMap.set('ph-0101', alt);
  const vor = await lerne([3, 3], '2026-11-30T10:00:00'); vor.id = 'ph-0102'; vor.vorgezogen = { grund: 'aus_fall' }; lernMap.set('ph-0102', vor);
  const s2 = P.sitzung.stelleZusammen({ ix, lernMap, jetzt });
  p(s2.karten[0].id === 'ph-0102' && s2.karten[0].grund.art === 'aus_fall', 'Aus der Fallübung vorgemerkte Karte kommt zuerst');
  p(s2.karten.some((k) => k.id === 'ph-0101' && k.grund.art === 'auffrischen_unsicher'), 'Zuletzt „Schwer“ → „Auffrischen – letztes Mal unsicher“');
  const nur = P.sitzung.stelleZusammen({ ix, lernMap: new Map(), jetzt, nurThema: 'PT2-01' });
  p(nur.karten.every((k) => k.id.startsWith('ph-1')), 'Thema-gezieltes Auffrischen enthält nur dieses Thema');
}

// ---------- Paket-Übernahme: Lernstand wird nie überschrieben
{
  const neu = { datensaetze: [{ id: 'a' }, { id: 'c' }, { id: 'd', ersetzt: 'b' }] };
  const plan = P.paket.planeUebernahme(['a', 'b'], ['c'], neu);
  p(plan.unveraendert.includes('a'), 'Unveränderter Inhalt behält seinen Lernstand');
  p(plan.archivieren.includes('b') && plan.korrigiert.some((k) => k.alt === 'b' && k.neu === 'd'), 'Fachliche Korrektur: alter Lernstand ins Archiv, neuer Inhalt „korrigiert“');
  p(plan.wiederherstellen.includes('c'), 'Zurückgekehrter Inhalt bekommt seinen archivierten Lernstand zurück');
  const weg = P.paket.planeUebernahme(['a'], [], { datensaetze: [] });
  p(weg.archivieren.includes('a'), 'Entfallener Inhalt: Lernstand wird archiviert, nicht gelöscht');
  p(!P.paket.pruefePaket({ format: 'x' }).ok, 'Fremde Datei wird als Inhaltspaket abgelehnt');
  p(!P.paket.pruefePaket({ ...pk, datensaetze: [...pk.datensaetze, pk.datensaetze[0]] }).ok, 'Doppelte IDs im Paket werden abgelehnt');
  p(!P.paket.pruefePaket({ ...pk, formatVersion: 99 }).ok, 'Unbekannte Paketversion wird abgelehnt');
}

// ---------- Texte: kein Druck, keine Schuld
{
  const T = P.TEXTE;
  const alle = [...T.begruessung, T.sitzungsende(3), T.nachFalsch, T.fortschrittHinweis, T.sicherungTipp, T.meilenstein('x'), T.gespeichert, T.nichtGespeichert, T.rundeFortsetzen(3), ...T.bewertung.map((b) => b.titel + b.hilfe)].join(' ').toLowerCase();
  const treffer = P.VERBOTENE_WOERTER.filter((w) => alle.includes(w));
  p(treffer.length === 0, 'Keine Druck- oder Schuldwörter in den Texten', treffer.join(', '));
  p(T.bewertung.map((b) => b.titel).join('|') === 'Nochmal|Mit Mühe|Gewusst|Sofort gewusst', 'Vier Bewertungen (E1, Beschriftung 27.11.): Nochmal · Mit Mühe · Gewusst · Sofort gewusst');
  p(T.bewertung.map((b) => b.note).join('') === '1234', 'Knöpfe entsprechen den FSRS-Noten 1–4 (Again, Hard, Good, Easy)');
}

// ---------- Bär: Tageszeit, Schlafen, nie traurig (0.1.3)
{
  const B = P.baer, um = (h, m = 0, monat = 10) => new Date(2026, monat, 29, h, m);
  p(B.tageszeit(um(5, 59)) === 'nacht' && B.tageszeit(um(6)) === 'morgen' && B.tageszeit(um(10)) === 'tag' && B.tageszeit(um(19)) === 'abend' && B.tageszeit(um(22)) === 'nacht', 'Tageszeiten: Nacht 22–6, Morgen 6–10, Tag, Abend 19–22');
  p(B.svg(3, { jetzt: um(23), schlafenErlaubt: true }).includes('baer-schlaeft'), 'Bär schläft nachts auf der Startseite');
  p(!B.svg(3, { jetzt: um(23) }).includes('baer-schlaeft'), 'Bär schläft nur, wo es erlaubt ist (z. B. nicht bei der Meilenstein-Feier)');
  p(!B.svg(3, { jetzt: um(14), schlafenErlaubt: true }).includes('baer-schlaeft'), 'Tagsüber ist der Bär wach');
  p(B.svg(1, { jetzt: um(8) }).includes('baer-tasse') && B.svg(1, { jetzt: um(20) }).includes('baer-brille'), 'Morgen: Tasse · Abend: Lesebrille');
  p(B.svg(1, { jetzt: um(14, 0, 11) }).includes('C8463C') && !B.svg(1, { jetzt: um(14, 0, 10) }).includes('C8463C'), 'Weihnachtsmütze nur im Dezember');
  const alle = [1, 2, 3, 4, 5].flatMap((st) => [3, 8, 14, 20, 23].map((h) => B.svg(st, { jetzt: um(h), schlafenErlaubt: true }))).join('');
  const muender = [...alle.matchAll(/<path d="M4[2-6] (?:59|60|61|63) q(\d+) (-?\d+)/g)];
  p(muender.length >= 15 && muender.every((m) => Number(m[2]) > 0), 'Kein trauriger Mund: alle Mundbögen zeigen nach oben (lächelnd)', `${muender.length} Münder, Bögen: ${[...new Set(muender.map((m) => m[2]))]}`);
}

// ---------- „Nochmal“ in derselben Runde (0.1.3)
{
  const S = P.sitzung, k0 = [{ id: 'a' }, { id: 'b' }];
  const k1 = S.haengeNochmalAn(k0, 'a');
  p(k1.length === 3 && k1[2].id === 'a' && k1[2].grund.art === 'nochmal' && k0.length === 2, '„Nochmal“: Karte kommt am Ende derselben Runde wieder (Original-Liste unverändert)');
  let k = k0; for (let i = 0; i < 10; i++) k = S.haengeNochmalAn(k, 'a');
  p(k.filter((x) => x.id === 'a').length === 1 + S.MAX_NOCHMAL, `Höchstens ${S.MAX_NOCHMAL} Wiederholungen pro Karte und Runde (keine Endlosschleife)`);
  p(!P.TEXTE.grund.nochmal.toLowerCase().match(new RegExp(P.VERBOTENE_WOERTER.join('|'))), 'Grund-Text „Nochmal“ ohne Druck-Wörter');
}

// ---------- Eigene Bearbeitungen (0.1.4)
{
  const B = P.bearbeitung, jetzt = D('2026-12-01T21:00:00');
  const karte = { id: 'k1', typ: 'karte', inhalt: { vorderseite: 'Frage?', rueckseite: 'Original' } };
  const kopie = JSON.stringify(karte);
  const b = B.erstelle(karte, '  Meine Fassung  ', jetzt);
  p(b.id === 'k1' && b.feld === 'rueckseite' && b.text === 'Meine Fassung' && b.basis === 'Original', 'Bearbeitung: Feld, Text (ohne Leerzeichen am Rand) und Basis werden gemerkt');
  p(B.inhalt(karte, b).rueckseite === 'Meine Fassung' && B.inhalt(karte, b).vorderseite === 'Frage?', 'Anzeige: eigene Fassung liegt über der Antwort, Frage bleibt');
  p(JSON.stringify(karte) === kopie, 'Das Inhaltspaket wird beim Bearbeiten NICHT verändert');
  p(B.inhalt(karte, null).rueckseite === 'Original', 'Ohne Bearbeitung (bzw. nach „Original wiederherstellen“) gilt wieder das Original');
  p(!B.paketGeaendert(karte, b) && B.paketGeaendert({ ...karte, inhalt: { ...karte.inhalt, rueckseite: 'Neu geliefert' } }, b), 'Neues Paket mit geänderter Originalantwort wird erkannt');
  let leer = false; try { B.erstelle(karte, '   ', jetzt); } catch (_) { leer = true; }
  p(leer, 'Leere Antwort wird nicht gespeichert');
  p(B.gleichWieOriginal(karte, ' Original ') && !B.gleichWieOriginal(karte, 'Anders'), 'Gleicher Text wie das Original wird erkannt (dann keine eigene Fassung)');
  p(B.bearbeitbar(karte) && B.bearbeitbar({ id: 'b', typ: 'begriff', inhalt: { begriff: 'x', erklaerung: 'y' } }) && !B.bearbeitbar({ id: 'f', typ: 'frage', inhalt: { frage: 'x', optionen: [] } }) && !B.bearbeitbar({ id: 'p', typ: 'praxismassnahme', inhalt: {} }), 'Bearbeitbar: Karten, Begriffe, Lernabschnitte – nicht Auswahlfragen und Praxisabläufe');
  const b2 = B.erstelle(karte, 'Zweite Fassung', D('2026-12-02T08:00:00'), b);
  p(b2.erstellt === b.erstellt && b2.datum !== b.datum, 'Erneutes Bearbeiten: erstes Datum bleibt, letztes Datum wird aktualisiert');
  p(P.KONFIG.speicherSchema === 2, 'Speicher-Schema 2 (neuer Bereich „bearbeitungen“)');
}

console.log(`\n${ok} bestanden, ${schlecht} fehlgeschlagen`);
process.exit(schlecht ? 1 : 0);
