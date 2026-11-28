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
  'js/kern/fortschritt.js', 'js/kern/lernstand.js', 'js/kern/meilensteine.js', 'js/kern/sitzung.js', 'platzhalter/platzhalter-inhalt.js'])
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

console.log(`\n${ok} bestanden, ${schlecht} fehlgeschlagen`);
process.exit(schlecht ? 1 : 0);
