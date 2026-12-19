// Oberfläche der Lern-App. Klassisches Skript (läuft auch per Doppelklick ohne Server, ohne Service Worker).
(function (PFA) {
  const T = PFA.TEXTE, K = PFA.KONFIG;
  const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel) => document.querySelector(sel);
  // Anzeige von Inhaltstexten: **fett** wird fett statt Sternchen (gemeldet 13.12.2026), Zeilenumbrüche bleiben.
  const md = (s) => h(s).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>')
    // [[id|Text]] = antippbarer Verweis: öffnet ein Fenster darüber, „Schließen“ führt genau an die Stelle zurück.
    .replace(/\[\[([\w-]+)\|([^\]]+)\]\]/g, (_, id, text) => `<button class="sprung" data-aktion="nachsehen" data-id="${id}">${text} ↗</button>`);
  const titelText = (s) => (K.titelErsatz ?? []).reduce((x, [a, b]) => x.replace(a, b), String(s ?? ''));
  const ERG_TEXT = 'deine Ergänzung – noch ohne Unterlage';
  // Nur der Punkt; die Erklärung erscheint beim Antippen und verschwindet beim zweiten Tippen.
  const ergPunkt = () => `<button class="info-punkt" data-aktion="info" aria-expanded="false" aria-label="${ERG_TEXT}">🟣<span class="info-text" hidden> ${ERG_TEXT}</span></button>`;
  const QUELLENART = { offizielle_vorgabe: '📘 Offizielle Vorgabe', unterricht: '📙 Unterricht', lehreruebung: '📗 Lehrerübung', fruehere_pruefung: '📕 Frühere Prüfung', rechtsquelle: '⚖️ Rechtsquelle', eigene_ki_unterstuetzt: '📓 Eigene Unterlage (KI-unterstützt)' };
  const STATUS = { belegt: '✅ Quellenbelegt', unklar: '🟠 Unklar', 'ki-erstellt': '🟣 KI-erstellt', ergaenzung: '🟣 Deine Ergänzung (ohne Unterlage)' };
  const UNKLAR = { widerspruechlich: 'widersprüchlich', unlesbar: 'unlesbar', unvollstaendig: 'unvollständig' };
  const SIMULATION_STUFEN = ['Fall ziehen', 'Ausgangssituation', 'Krankheitsbild und Zusammenhänge', 'Pflegeinterventionen mit Begründung', 'Prophylaxen, Beobachtung, Dokumentation', 'Praxis: passende Maßnahme', 'Auswertung: das lief gut / zum Nacharbeiten'];

  const A = (PFA.app = { modus: null, db: null, paket: null, ix: null, lernMap: new Map(), gelesen: new Set(), erreicht: [], einstellungen: {}, lerntage: 0, faelle: 0, sitzung: null, korrigiert: new Set(), feierInDieserSitzung: false });

  // ------------------------------------------------------------ Laden
  async function lade() {
    const echt = await PFA.speicher.oeffne(PFA.speicher.NAME_ECHT);
    if (await echt.get('paket', 'aktuell')) { A.db = echt; A.modus = 'echt'; }
    else {
      echt.schliessen();
      A.db = await PFA.speicher.oeffne(PFA.speicher.NAME_PROBE); A.modus = 'probe';
      if (!(await A.db.get('paket', 'aktuell'))) await A.db.put('paket', { k: 'aktuell', wert: PFA.PLATZHALTER_PAKET, importiert: new Date().toISOString() });
    }
    await ladeStand();
    try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (_) { /* nicht überall verfügbar */ }
    await woechentlicheSicherung();
  }

  async function ladeStand() {
    A.paket = (await A.db.get('paket', 'aktuell')).wert;
    A.ix = PFA.paket.index(A.paket);
    A.lernMap = new Map((await A.db.alle('karten')).map((l) => [l.id, l]));
    A.gelesen = new Set((await A.db.alle('gelesen')).map((g) => g.id));
    A.erreicht = (await A.db.alle('meilensteine')).map((m) => m.id);
    A.einstellungen = Object.fromEntries((await A.db.alle('einstellungen')).map((e) => [e.k, e.wert]));
    A.lerntage = (await A.db.schluessel('lerntage')).length;
    A.faelle = (await A.db.schluessel('faelle')).length;
    A.korrigiert = new Set((await A.db.get('meta', 'korrigiert'))?.wert ?? []);
    A.bearb = new Map((await A.db.alle('bearbeitungen')).map((b) => [b.id, b]));
    const ls = (await A.db.get('meta', 'laufendeSitzung'))?.wert;
    A.laufend = ls ? { ...ls, karten: ls.karten.filter((k) => A.ix.nachId.has(k.id)) } : null;
  }

  const einst = (k, standard) => A.einstellungen[k] ?? standard;
  async function setzeEinst(k, wert) { A.einstellungen[k] = wert; await gesichert(() => A.db.put('einstellungen', { k, wert })); }

  // ------------------------------------------------------------ Automatisches Speichern
  // Jede Änderung am Lernstand wird SOFORT in IndexedDB geschrieben (durability 'strict'), bevor die App weitergeht.
  // Die Anzeige erscheint erst NACH der Bestätigung durch den Browser.
  async function gesichert(fn) {
    try { const r = await fn(); A.letzteSpeicherung = new Date(); meldeGespeichert(true); return r; }
    catch (e) { meldeGespeichert(false); throw e; }
  }
  function meldeGespeichert(ok) {
    const el = $('#gespeichert'); if (!el) return;
    if (ok && document.body.dataset.seite === 'lernen') { el.className = ''; return; }
    el.textContent = ok ? T.gespeichert : T.nichtGespeichert;
    el.className = ok ? 'sichtbar' : 'sichtbar fehler';
    clearTimeout(meldeGespeichert.t);
    if (ok) meldeGespeichert.t = setTimeout(() => { el.className = ''; }, 1800);
  }
  async function merkeSitzung() {
    const S = A.sitzung;
    if (!S || S.i >= S.karten.length) { A.laufend = null; return A.db.del('meta', 'laufendeSitzung'); }
    const wert = { karten: S.karten, i: S.i, erledigt: S.erledigt, herkunft: S.herkunft, opt: { ...S.opt, nurIds: S.opt?.nurIds ? [...S.opt.nurIds] : null } };
    A.laufend = wert;
    return A.db.put('meta', { k: 'laufendeSitzung', wert });
  }

  async function woechentlicheSicherung() {
    if (!A.lernMap.size) return;
    const letzte = (await A.db.get('meta', 'letzteInterneSicherung'))?.wert;
    if (!letzte) { await PFA.sicherung.intern(A.db, 'erste'); return; } // erste Sicherung still anlegen, kein Hinweis am ersten Tag
    if (Date.now() - new Date(letzte) > K.sicherung.abstandTage * 86400000) {
      A.bereiteSicherung = await PFA.sicherung.intern(A.db, 'wöchentlich');
    }
  }

  // ------------------------------------------------------------ Hilfen
  const themen = () => PFA.fortschritt.themen(A.ix, A.lernMap, A.gelesen);
  const sitzungsGrenzen = () => ({ neu: einst('neuProSitzung', K.sitzung.neu), wiederholungen: einst('wiederholungenProSitzung', K.sitzung.wiederholungen) });
  const offenerPunkt = (id) => (A.paket.offene_punkte ?? []).find((p) => p.id === id);

  function balken(z) {
    if (!z || !z.gesamt) return '';
    const pc = (n) => (100 * n / z.gesamt).toFixed(1) + '%';
    return `<div class="balken" role="img" aria-label="${z.gefestigt} gefestigt, ${z.aufbau} im Aufbau, ${z.angeschaut} angeschaut, ${z.offen} offen">
      <span class="s-gefestigt" style="width:${pc(z.gefestigt)}"></span><span class="s-aufbau" style="width:${pc(z.aufbau)}"></span><span class="s-angeschaut" style="width:${pc(z.angeschaut)}"></span></div>`;
  }
  const legende = () => `<div class="legende"><span><i class="s-gefestigt"></i>gefestigt</span><span><i class="s-aufbau"></i>im Aufbau</span><span><i class="s-angeschaut"></i>angeschaut</span><span><i class="s-offen"></i>offen</span></div>`;

  function themaKachel(t) {
    if (t.status === 'in_vorbereitung') return `<a class="kachel leise" href="#/thema/${t.schluessel}">${/^\d+$/.test(t.nr) ? `<span class="nr">${h(t.nr)}</span>` : ''}<span class="titel">${h(t.bezeichnung)}</span><span class="vorb">🛠 ${T.inVorbereitung}</span></a>`;
    const z = t.zahlen;
    const geplant = t.geplant ? `${z.gesamt} von ca. ${t.geplant} Lerninhalten aufbereitet` : `${z.gesamt} Lerninhalte`;
    return `<a class="kachel" href="#/thema/${t.schluessel}">${/^\d+$/.test(t.nr) ? `<span class="nr">${h(t.nr)}</span>` : ''}<span class="titel">${h(t.bezeichnung)}</span>${balken(z)}<span class="klein">${z.gefestigt} gefestigt · ${geplant}</span></a>`;
  }

  const banner = () => A.paket.platzhalter ? `<div class="banner">🧪 ${T.platzhalterBanner}</div>` : '';

  // ------------------------------------------------------------ Ansichten
  function start() {
    const th = themen().filter((t) => !K.nurGrundlagen.includes(t.nr));
    const s = PFA.sitzung.stelleZusammen({ ix: A.ix, lernMap: A.lernMap, jetzt: new Date(), grenzen: sitzungsGrenzen() });
    const stufe = PFA.meilensteine.baerStufe(A.erreicht);
    const aktiv = th.filter((t) => t.status === 'aktiv').sort((a, b) => (b.begonnen - a.begonnen)).slice(0, 3);
    const gefJemals = [...A.lernMap.values()].filter((l) => l.erstmalsGefestigt).length;
    const gruss = T.begruessung[new Date().getDate() % T.begruessung.length];
    const offen = A.laufend ? A.laufend.karten.length - A.laufend.i : 0;
    const fortsetzen = offen > 0 ? `<button class="haupt" data-aktion="fortsetzen">${h(T.rundeFortsetzen(offen))}</button>` : '';
    const inhalt = fortsetzen ? fortsetzen + `<p class="unter">Dein Stand ist gespeichert. Du kannst genau dort weitermachen.</p>` : s.karten.length
      ? `<button class="haupt" data-aktion="weiterlernen">Weiterlernen</button><p class="unter">ca. ${s.minuten} Min · ${Math.min(s.bereit, sitzungsGrenzen().wiederholungen)} zum Auffrischen · ${Math.min(s.neuVerfuegbar, sitzungsGrenzen().neu)} neue</p>`
      : `<p class="unter">Gerade ist nichts zum Wiederholen bereit. Du kannst in den Fächern lesen oder einfach Pause machen. 🙂</p><a class="knopf" href="#/themen">Zu den Fächern</a>`;
    const sicherungKarte = A.bereiteSicherung && !A.sicherungErledigt
      ? `<div class="karte hinweis"><p>💾 ${T.sicherungTipp}</p><div class="reihe"><button data-aktion="sicherung-speichern">Sicherung speichern</button><button class="leise" data-aktion="sicherung-spaeter">Später</button></div></div>` : '';
    return `${banner()}<div class="start-raster"><div>
      <section class="start-oben"><div class="baer-platz" data-aktion="baer">${PFA.baer.svg(stufe, { groesse: 132, schlafenErlaubt: true, interaktiv: true })}</div><div><h1>${h(gruss)}</h1></div></section>
      <section class="karte">${inhalt}</section>
      ${sicherungKarte}
      <section><h2>Das hast du geschafft</h2><div class="zahlen">
        <div><b>${gefJemals}</b><span>gefestigt</span></div><div><b>${A.faelle}</b><span>Fälle geübt</span></div><div><b>${A.lerntage}</b><span>Lerntage</span></div></div></section></div>
      <div><section><h2>Deine Themen</h2>
        ${aktiv.length ? aktiv.map(themaKachel).join('') : '<p class="unter">Noch kein Thema mit Inhalten.</p>'}
        <a class="link" href="#/themen">Alle Fächer ansehen</a>${legende()}</section></div></div>`;
  }

  const istPt2Thema = (t) => t.pruefung === K.hauptpruefung && !K.nurGrundlagen.includes(t.nr) && !K.medEigene.includes(t.nr);
  const istMedThema = (t) => !K.nurGrundlagen.includes(t.nr) && (K.medEigene.includes(t.nr) || t.pruefung !== K.hauptpruefung);
  // 0.2.0 (Wunsch 13.12.): Fortschritt eines ganzen Fachs = alle Inhalte seiner Themen zusammengezählt
  function summe(liste) {
    const z = { offen: 0, angeschaut: 0, aufbau: 0, gefestigt: 0, gesamt: 0 };
    for (const t of liste) if (t.status === 'aktiv') for (const k in z) z[k] += t.zahlen[k];
    return z;
  }
  const fachKopf = (titel, unter, liste, vonAlle = false, zaehl = null) => {
    const z = summe(liste);
    return `<div class="fachkopf"><h2>${h(titel)}</h2><p class="klein">${h(unter)}</p>${balken(z)}<p class="klein">${z.gesamt ? `<b>${Math.round(100 * z.gefestigt / z.gesamt)} %</b> gefestigt · ${z.gesamt} Lerninhalte · ` : ''}${zaehl ? `${zaehl.aktiv} von ${zaehl.von}` : `${liste.filter((t) => t.status === 'aktiv').length}${vonAlle ? ` von ${liste.length}` : ''}`} Themen in der App</p></div>`;
  };
  // 0.2.2: med. PT 2 wie PT 2 – nummeriert in der Reihenfolge der offiziellen Themenübersicht
  const medNr = (i) => String(i + 1).padStart(2, '0');
  const medNrSpan = (i) => `<span class="nr">${medNr(i)}</span>`;
  function medHaupt(b, th) { return b.haupt && th.find((x) => x.schluessel === b.haupt && x.status === 'aktiv'); }
  function medImApp(b, th) { const t = b.thema && th.find((x) => x.schluessel === b.thema); return !!(medHaupt(b, th) || (t && t.status === 'aktiv')); }
  function medKachel(b, th, i) {
    const haupt = medHaupt(b, th);
    if (haupt) return themaKachel({ ...haupt, bezeichnung: b.titel, nr: medNr(i) }).replace('</a>', b.auch ? `<span class="klein">${h(b.auch)}</span></a>` : '</a>');
    const t = b.thema && th.find((x) => x.schluessel === b.thema);
    if (!t || t.status !== 'aktiv') return `<div class="kachel leise">${medNrSpan(i)}<span class="titel">${h(b.titel)}</span><span class="vorb">🛠 ${T.inVorbereitung}</span></div>`;
    const wo = K.medEigene.includes(t.nr) ? 'med. PT 2 – Praxis' : `PT-2-Thema ${t.nr}`;
    return `<a class="kachel" href="#/thema/${t.schluessel}">${medNrSpan(i)}<span class="titel">${h(b.titel)}</span><span class="klein">${b.teil ? 'Ein Teil davon steckt' : 'Steckt'} in ${h(wo)}${b.teil ? ' · Rest in Vorbereitung' : ''}</span></a>`;
  }
  function themenAnsicht() {
    const th = themen();
    const pt2 = th.filter(istPt2Thema);
    const med = th.filter(istMedThema);
    const inBereich = new Set(K.medBereiche.map((b) => b.haupt).filter(Boolean));
    const eigene = med.filter((t) => t.status === 'aktiv' && !inBereich.has(t.schluessel));
    const zaehl = { aktiv: K.medBereiche.filter((b) => medImApp(b, th)).length, von: K.medBereiche.length };
    return `${banner()}<h1>Fächer</h1>
      <p class="klein">${T.fortschrittHinweis}</p>${legende()}
      ${fachKopf('Alles zusammen', 'PT 2 und med. PT 2', [...pt2, ...med])}
      <section class="fach">${fachKopf('PT 2 – Pflegetechnik Teil 2', 'Prüfung 05.02.2027', pt2, true)}
      <div class="raster">${pt2.map(themaKachel).join('')}</div></section>
      <section class="fach">${fachKopf('med. PT 2 – Medizinische Pflegetechnik Teil 2', 'Prüfung 12.02.2027', med, false, zaehl)}
      <div class="raster">${K.medBereiche.map((b, i) => medKachel(b, th, i)).join('')}</div>
      ${eigene.length ? `<p class="klein">Weitere Inhalte (nicht als eigenes Thema in der Übersicht)</p><div class="raster">${eigene.map(themaKachel).join('')}</div>` : ''}</section>`;
  }

  function themaAnsicht(schluessel, teil = 'theorie') {
    const t = themen().find((x) => x.schluessel === schluessel);
    if (!t) return '<p>Thema nicht gefunden.</p>';
    const e = t.einheit;
    const teilListe = e?.teile?.[teil] ?? [];
    const abschnitte = teilListe.map((a) => {
      const ids = (a.inhalte ?? []).filter((id) => A.ix.nachId.has(id));
      const z = PFA.fortschritt.zaehle(ids.filter((id) => t.abfragbar.includes(id)), A.lernMap, () => A.gelesen.has(a.id));
      const luecken = (a.luecken ?? []).length;
      const offen = (a.luecken ?? []).filter((l) => l.offener_punkt).length;
      return `<a class="zeile" href="#/abschnitt/${a.id}"><span class="titel">${A.gelesen.has(a.id) ? '✔︎ ' : ''}${h(titelText(a.titel))}</span>
        <span class="klein">${ids.length ? `${ids.length} Inhalte` : 'noch keine Inhalte'}${luecken ? ` · ${luecken} Lücke${luecken > 1 ? 'n' : ''}` : ''}${offen ? ` · 🟡 ${offen}` : ''}</span>${balken(z)}</a>`;
    }).join('');
    const ohne = t.datensaetze.filter((id) => !A.ix.abschnittVon.has(id));
    return `${banner()}<a class="zurueck" href="#/${K.nurGrundlagen.includes(t.nr) ? 'grundlagen">‹ Grundlagen' : 'themen">‹ Fächer'}</a><h1>${h(t.bezeichnung)}</h1>
      ${(K.ohneFortschritt ?? []).includes(t.nr) ? '<p class="klein">🎯 Nur zum Anschauen und Üben – das zählt nicht zu deinem Fortschritt.</p>' : t.status === 'aktiv' ? balken(t.zahlen) + `<p class="klein">${t.zahlen.gefestigt} gefestigt · ${t.zahlen.aufbau} im Aufbau · ${t.zahlen.angeschaut} angeschaut · ${t.zahlen.offen} offen</p>` : `<p class="vorb">🛠 ${T.inVorbereitung}</p>`}
      ${t.abfragbar.length ? `<button class="haupt" data-aktion="thema-lernen" data-thema="${t.schluessel}">Dieses Thema lernen und auffrischen</button>` : ''}
      ${e ? `<div class="umschalter" role="tablist"><a role="tab" aria-selected="${teil === 'theorie'}" href="#/thema/${t.schluessel}/theorie">Theorie</a><a role="tab" aria-selected="${teil === 'praxis'}" href="#/thema/${t.schluessel}/praxis">Praxis</a></div>
        ${e.entwurf ? '<p class="klein">Gliederung: Entwurf</p>' : ''}<div class="liste">${abschnitte || '<p class="unter">Hier gibt es noch keine Abschnitte.</p>'}</div>` : '<p class="unter">Für dieses Thema gibt es noch keine Lerneinheit.</p>'}
      ${ohne.length ? `<h2>Weitere Inhalte</h2>${ohne.map((id) => block(A.ix.nachId.get(id))).join('')}` : ''}`;
  }

  // Eigene Fassung der Schülerin (liegt über dem Inhaltspaket, das Paket selbst bleibt unverändert)
  const anzeige = (d) => PFA.bearbeitung.inhalt(d, A.bearb?.get(d.id));
  function bearbKnoepfe(d) {
    if (!PFA.bearbeitung.bearbeitbar(d)) return '';
    return `<div class="bearb-reihe"><button class="bearb-knopf" data-aktion="bearbeiten" data-id="${h(d.id)}">✏️ Bearbeiten</button></div>`;
  }
  function quellenKnopf(d) { return (d.quellen ?? []).length ? `<button class="quelle-knopf" data-aktion="quelle" data-id="${h(d.id)}">Quelle</button>` : ''; }
  function statusChip(d) {
    let s = STATUS[d.status] ?? d.status;
    // früher „✏️“ für umformuliert – sah aus wie der Bearbeiten-Stift und reagierte nicht (gemeldet 03.12.2026); Hinweis steht unter „Quelle“
    if (d.status === 'unklar' && d.unklar_grund) s += ` (${UNKLAR[d.unklar_grund] ?? d.unklar_grund})`;
    return `${d.status === 'ergaenzung' ? ergPunkt() : `<span class="chip chip-${h(d.status)}">${h(s)}</span>`}${A.korrigiert.has(d.id) ? '<span class="chip">✨ korrigiert – einmal neu ansehen</span>' : ''}${d.ueberschneidung_teil1 ? '<span class="chip">auch in PT 1</span>' : ''}${d.ueberarbeitung || A.bearb?.has(d.id) ? '<span class="eigen-zeichen" title="persönlich überarbeitet" aria-label="persönlich überarbeitet">✍️</span>' : ''}`;
  }

  // Tabelle in einem Lernabschnitt (inhalt.tabelle = { spalten: [...], zeilen: [[...], ...] }); breite Tabellen scrollen seitlich.
  function tabelle(t) {
    if (!t || !Array.isArray(t.zeilen) || !t.zeilen.length) return '';
    const kopf = Array.isArray(t.spalten) && t.spalten.length ? `<thead><tr>${t.spalten.map((x) => `<th>${md(titelText(x))}</th>`).join('')}</tr></thead>` : '';
    return `<div class="tabelle-rahmen"><table class="lern-tabelle">${kopf}<tbody>${t.zeilen.map((z) => z.length === 1 && t.spalten?.length > 1 ? `<tr class="zwischen-zeile"><th colspan="${t.spalten.length}"><span>${md(z[0])}</span></th></tr>` : `<tr>${(Array.isArray(z) ? z : [z]).map((x, k) => k === 0 ? `<th scope="row">${md(x)}</th>` : `<td>${md(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function block(d) {
    if (!d) return '';
    const i = anzeige(d);
    let kern = '';
    if (d.typ === 'lernabschnitt') kern = `${i.titel ? `<h3 class="la-titel">${h(titelText(i.titel))}</h3>` : ''}${i.text ? `<p>${md(i.text)}</p>` : ''}${tabelle(i.tabelle)}`;
    else if (d.typ === 'karte') kern = `<p class="frage">${md(i.vorderseite)}</p><p>${md(i.rueckseite)}</p>`;
    else if (d.typ === 'begriff') kern = `<p class="frage">${md(i.begriff)}</p><p>${md(i.erklaerung)}</p>`;
    else if (d.typ === 'frage') kern = `<p class="frage">${md(i.frage)}</p>${Array.isArray(i.optionen) ? `<ul>${i.optionen.map((o, k) => `<li>${k === i.richtig ? '✔︎ ' : ''}${h(o)}</li>`).join('')}</ul>` : ''}`;
    else if (d.typ === 'praxismassnahme') kern = `<p class="frage">${h(i.name)}</p>${['vorbereitung', 'durchfuehrung', 'nachbereitung', 'dokumentation'].map((t) => `<h4>${{ vorbereitung: 'Vorbereitung', durchfuehrung: 'Durchführung', nachbereitung: 'Nachbereitung', dokumentation: 'Dokumentation' }[t]}</h4><ol>${(i[t] ?? []).map((s) => `<li>${h(s.text)}</li>`).join('')}</ol>`).join('')}`;
    else kern = `<p>${h(JSON.stringify(i))}</p>`;
    const widerspruch = d.status === 'unklar' && d.unklar_grund === 'widerspruechlich'
      ? `<div class="widerspruch"><b>⚠️ Widerspruch – die App entscheidet nicht.</b><div class="nebeneinander">${(d.quellen ?? []).map(quelleBlock).join('')}</div></div>` : '';
    return `<article class="block typ-${h(d.typ)} status-${h(d.status)}">${statusChip(d)}${kern}${widerspruch}${widerspruch ? '' : quellenKnopf(d)}${bearbKnoepfe(d)}</article>`;
  }

  function quelleBlock(q) {
    return `<div class="quelle"><blockquote>„${h(q.originalstelle)}“</blockquote>
      <p class="klein"><b>${h(q.datei)}</b> · ${h(q.seite)} · ${h(QUELLENART[q.quellenart] ?? q.quellenart)}${q.paragraf ? ' · ' + h(q.paragraf) : ''}${q.abgleich === 'manuell' ? ' · manuell abgeglichen' : ''}</p></div>`;
  }

  function luecke(l) {
    const op = l.offener_punkt ? offenerPunkt(l.offener_punkt) : null;
    const kopf = l.art === 'klaerung' ? `🟡 <b>Noch nicht geklärt</b>` : `📭 <b>${T.quelleFehlt}</b>`;
    return `<div class="luecke"><p>${kopf}</p><p>${h(l.text)}</p>${l.offener_punkt ? `<p class="offen">${T.offenKlaerung} (${h(l.offener_punkt)})${op ? ': ' + h(op.frage) : ''}</p>` : ''}</div>`;
  }

  // 📖 Grundlagen (Wunsch der Schülerin 05.12.2026): Wer darf was? · Arzneimittel · Terminologie
  function grundlagenAnsicht() {
    const th = themen();
    const kompetenz = th.find((t) => t.nr === 'kompetenz');
    let arznei = null;
    for (const [aid, a] of A.ix.abschnitte) if (!arznei && (a.inhalte ?? []).some((x) => { const d = A.ix.nachId.get(x); return d?.typ === 'lernabschnitt' && d.inhalt?.tabelle && /arzneimittel/i.test(d.inhalt?.titel ?? ''); })) arznei = aid;
    const term = th.find((t) => t.nr === 'terminologie');
    const wk = th.find((t) => t.nr === 'waermekaelte');
    const kachel = (href, sym, titel, text) => `<a class="karte grund-kachel" href="${href}"><span class="grund-sym" aria-hidden="true">${sym}</span><span><b>${h(titel)}</b><br><span class="klein">${h(text)}</span></span></a>`;
    return `${banner()}<h1>Grundlagen</h1><p class="unter">Das brauchst du in jedem Thema.</p><div class="grund-liste">
      ${kompetenz ? kachel(`#/thema/${kompetenz.schluessel}/theorie`, '⚖️', 'Wer darf was?', 'PA · PFA · DGKP · ärztliche Anordnung – Tabelle und Quiz') : ''}
      ${arznei ? kachel(`#/abschnitt/${arznei}`, '💊', 'Arzneimittel', 'Übersicht der Arzneimittelgruppen') : ''}
      ${wk ? kachel(`#/thema/${wk.schluessel}/theorie`, '🔥', wk.bezeichnung, 'Kirschkernsackerl, Rotlicht, Kälte, Topfenwickel – zum Anschauen und Üben, ohne Fortschritt') : ''}
      ${term ? kachel('#/terminologie', '🔤', 'Terminologie', `${term.abfragbar.length} Fachbegriffe zum Auf- und Zuklappen`) : '<p class="unter">Terminologie: kommt mit dem nächsten Inhaltspaket.</p>'}
      </div>`;
  }
  function terminologieAnsicht() {
    const t = themen().find((x) => x.nr === 'terminologie');
    if (!t || !t.einheit) return `${banner()}<a class="zurueck" href="#/grundlagen">‹ Grundlagen</a><h1>Terminologie</h1><p class="unter">Kommt mit dem nächsten Inhaltspaket.</p>`;
    const modus = A.termModus ?? 'alles';
    const zelle = (text, verdeckt, id, seite) => verdeckt && !A.termOffen?.has(`${id}:${seite}`)
      ? `<td><button class="verdeckt" data-aktion="term-zeigen" data-id="${h(id)}" data-seite="${seite}">antippen</button></td>` : `<td>${md(text)}</td>`;
    const gruppen = (t.einheit.teile?.theorie ?? []).map((a) => {
      const zeilen = (a.inhalte ?? []).map((id) => A.ix.nachId.get(id)).filter(Boolean).map((d) => { const i = anzeige(d);
        return `<tr>${zelle(i.begriff, modus === 'fach', d.id, 'f')}${zelle(i.erklaerung, modus === 'deutsch', d.id, 'd')}</tr>`; }).join('');
      return `<details class="term-gruppe"${A.termAuf?.has(a.id) ? ' open' : ''} data-gruppe="${h(a.id)}"><summary>${h(a.titel)} <span class="klein">(${(a.inhalte ?? []).length})</span></summary>
        <div class="tabelle-rahmen"><table class="lern-tabelle term-tabelle"><thead><tr><th>Fachbegriff</th><th>Deutsch</th></tr></thead><tbody>${zeilen}</tbody></table></div></details>`;
    }).join('');
    const knopf = (m, text) => `<a role="tab" aria-selected="${modus === m}" href="#/terminologie" data-aktion="term-modus" data-modus="${m}">${text}</a>`;
    return `${banner()}<a class="zurueck" href="#/grundlagen">‹ Grundlagen</a><h1>Terminologie</h1>
      <p class="klein">Aus deiner „LERNHILFE: Fachausdrücke“. Tippe auf ein Thema zum Aufklappen. Zum Üben eine Spalte verdecken und antippen.</p>
      <div class="umschalter" role="tablist">${knopf('alles', 'Alles zeigen')}${knopf('deutsch', 'Deutsch verdecken')}${knopf('fach', 'Fachbegriff verdecken')}</div>
      <div class="reihe"><button class="leise" data-aktion="term-alle" data-auf="1">Alle aufklappen</button><button class="leise" data-aktion="term-alle" data-auf="0">Alle zuklappen</button></div>
      ${gruppen}
      ${t.abfragbar.length ? `<button class="haupt" data-aktion="thema-lernen" data-thema="${t.schluessel}">Begriffe als Karteikarten lernen</button>` : ''}`;
  }

  function abschnittAnsicht(id) {
    const a = A.ix.abschnitte.get(id);
    if (!a) return '<p>Abschnitt nicht gefunden.</p>';
    const ids = (a.inhalte ?? []).filter((x) => A.ix.nachId.has(x));
    const t = A.ix.themen.find((x) => x.schluessel === a.thema);
    const abfragbar = ids.filter((x) => t?.abfragbar.includes(x));
    return `${banner()}<a class="zurueck" href="#/thema/${a.thema}/${a.teil}">‹ ${h(t?.bezeichnung ?? 'Thema')}</a>
      <p class="klein">${a.teil === 'praxis' ? 'Praxis' : 'Theorie'}</p><h1>${h(titelText(a.titel))}</h1>
      ${ids.map((x) => block(A.ix.nachId.get(x))).join('') || '<p class="unter">Hier stehen noch keine Inhalte.</p>'}
      ${(a.luecken ?? []).map(luecke).join('')}
      ${abfragbar.length ? `<button class="haupt" data-aktion="abschnitt-lernen" data-abschnitt="${h(a.id)}">Karten zu diesem Abschnitt üben (${abfragbar.length})</button>` : ''}`;
  }

  // ------------------------------------------------------------ Abfragen (der Bär ist hier bewusst NICHT zu sehen)
  async function starteSitzung(opt) {
    const s = PFA.sitzung.stelleZusammen({ ix: A.ix, lernMap: A.lernMap, jetzt: new Date(), grenzen: opt.grenzen ?? sitzungsGrenzen(), nurThema: opt.nurThema, nurIds: opt.nurIds, auffuellen: opt.auffuellen ?? 0 });
    if (!s.karten.length) { toast('Hier gibt es gerade keine Karten zum Üben.'); return; }
    A.sitzung = { karten: s.karten, i: 0, gezeigt: false, gewaehlt: null, erledigt: 0, herkunft: opt.herkunft, opt };
    A.feierInDieserSitzung = false;
    await merkeSitzung();
    location.hash = '#/lernen';
    zeige();
  }

  // Ruhige Anzeige „automatisch gespeichert“: steht dauerhaft im Kopf der Runde, das Häkchen pulsiert nur kurz
  // nach einer bestätigten Speicherung (kein Aufpoppen). Fehler zeigt weiterhin das auffällige Hinweisfeld.
  function speicherChip() {
    const zuletzt = A.letzteSpeicherung, frisch = zuletzt && Date.now() - zuletzt < 1500;
    return `<span class="speicher-chip${frisch ? ' frisch' : ''}" role="status" title="${zuletzt ? 'Zuletzt gespeichert um ' + zuletzt.toLocaleTimeString('de-AT') : ''}"><span class="haken" aria-hidden="true">✓</span> ${h(zuletzt ? T.chipGespeichert : T.chipAutomatisch)}</span>`;
  }
  function setzeRundeFort() {
    const L = A.laufend;
    A.sitzung = { karten: L.karten, i: L.i, gezeigt: false, gewaehlt: null, erledigt: L.erledigt, herkunft: L.herkunft, opt: { ...L.opt, nurIds: L.opt?.nurIds ? new Set(L.opt.nurIds) : null } };
  }
  function lernAnsicht() {
    // Neu geladen mitten in einer Runde (z. B. App aus dem Hintergrund geholt): gespeicherte Runde direkt fortsetzen
    if (!A.sitzung && A.laufend && A.laufend.i < A.laufend.karten.length) setzeRundeFort();
    const S = A.sitzung;
    if (!S) return '<p>Keine Sitzung. <a href="#/start">Zur Startseite</a></p>';
    if (S.i >= S.karten.length) return sitzungsEnde();
    const { id, grund } = S.karten[S.i];
    const d = A.ix.nachId.get(id), i = anzeige(d);
    const vorne = d.typ === 'karte' ? i.vorderseite : d.typ === 'begriff' ? i.begriff : i.frage;
    const hinten = d.typ === 'karte' ? i.rueckseite : d.typ === 'begriff' ? i.erklaerung : null;
    const mc = d.typ === 'frage' && Array.isArray(i.optionen);
    let unten = '';
    if (mc) {
      if (S.gewaehlt === null) unten = `<div class="optionen">${i.optionen.map((o, k) => `<button data-aktion="option" data-k="${k}">${h(o)}</button>`).join('')}</div>`;
      else {
        const richtig = S.gewaehlt === i.richtig;
        unten = `<div class="optionen">${i.optionen.map((o, k) => `<div class="option ${k === i.richtig ? 'ist-richtig' : k === S.gewaehlt ? 'ist-gewaehlt' : ''}">${k === i.richtig ? '✔︎ ' : ''}${h(o)}</div>`).join('')}</div>
          ${richtig ? `<p class="unter">Richtig. Wie sicher warst du?</p>${noten([2, 3, 4])}` : `<p class="unter">${T.nachFalsch}</p><button class="haupt" data-aktion="weiter">Weiter</button>`}${quellenKnopf(d)}`;
      }
    } else if (!S.gezeigt) unten = `<button class="haupt" data-aktion="zeigen">Antwort zeigen</button>`;
    else unten = `<div class="antwort">${d.status === 'ergaenzung' ? ergPunkt() : ''}${A.bearb?.has(d.id) ? '<span class="eigen-zeichen" title="deine Fassung" aria-label="deine Fassung">✍️</span>' : ''}<p>${md(hinten ?? '')}</p></div><div class="reihe">${quellenKnopf(d)}${bearbKnoepfe(d)}</div>${noten([1, 2, 3, 4])}`;
    return `<div class="lernen"><div class="lernen-kopf"><span class="klein">${S.i + 1} von ${S.karten.length}</span>${(K.ohneFortschritt ?? []).includes(A.ix.themaVon.get(S.karten[S.i]?.id)?.nr) ? '<span class="speicher-chip" role="status">🎯 ohne Fortschritt</span>' : speicherChip()}<button class="leise" data-aktion="pause">Pause</button></div>
      <p class="grund">${h(grund.text)}</p>${banner()}
      <div class="lernkarte"><p class="frage gross">${md(vorne)}</p>${unten}</div></div>`;
  }

  function noten(welche) {
    return `<div class="noten">${T.bewertung.filter((b) => welche.includes(b.note)).map((b) => `<button class="note note-${b.schluessel}" data-aktion="note" data-note="${b.note}"><b>${h(b.titel)}</b><span>${h(b.hilfe)}</span></button>`).join('')}</div>`;
  }

  // Speichert eine Bewertung sofort und vollständig (Karte, Protokoll, Lerntag, Position in der Runde) in EINER Transaktion.
  async function speichereBewertung(note) {
    const S = A.sitzung, { id } = S.karten[S.i];
    const jetzt = new Date();
    const thema = A.ix.themaVon.get(id);
    if ((PFA.KONFIG.ohneFortschritt ?? []).includes(thema?.nr)) {
      // Üben ohne Fortschritt: nichts speichern (kein Lernstand, kein Protokoll, kein Lerntag, keine Meilensteine); nur die Runde läuft weiter.
      if (note === 1) S.karten = PFA.sitzung.haengeNochmalAn(S.karten, id);
      return;
    }
    const alt = A.lernMap.get(id) ?? PFA.lernstand.leer(id, await PFA.fsrs.neueKarte(jetzt), jetzt);
    const stufeVorher = PFA.fortschritt.stufe(alt, true);
    const r = await PFA.fsrs.bewerte(alt.fsrs, note, jetzt, thema?.pruefDatum);
    const neu = PFA.lernstand.wendeAn(alt, r.karte, note, jetzt);
    if (note === 1) S.karten = PFA.sitzung.haengeNochmalAn(S.karten, id);
    const naechste = S.i + 1;
    const laufend = naechste < S.karten.length ? { karten: S.karten, i: naechste, erledigt: S.erledigt + 1, herkunft: S.herkunft, opt: { ...S.opt, nurIds: S.opt?.nurIds ? [...S.opt.nurIds] : null } } : null;
    await gesichert(() => A.db.gemeinsam(['karten', 'revlog', 'lerntage', 'meta'], (o) => {
      o.karten.put(neu);
      o.revlog.add({ id, note, zeit: jetzt.toISOString(), herkunft: S.herkunft, stufeVorher, stufeNachher: PFA.fortschritt.stufe(neu, true), fsrs: r.protokoll });
      o.lerntage.put({ tag: PFA.lernstand.tag(jetzt) });
      if (laufend) o.meta.put({ k: 'laufendeSitzung', wert: laufend }); else o.meta.delete('laufendeSitzung');
    }));
    A.laufend = laufend;
    A.lernMap.set(id, neu);
    A.lerntage = (await A.db.schluessel('lerntage')).length;
  }
  function naechsteKarte() { const S = A.sitzung; S.erledigt++; S.i++; S.gezeigt = false; S.gewaehlt = null; S.gespeichert = false; zeige(); }
  async function bewerte(note) { await speichereBewertung(note); naechsteKarte(); }

  async function pruefeMeilensteine() {
    const stat = PFA.meilensteine.statistik({ lernEintraege: [...A.lernMap.values()], abschnitteGelesen: A.gelesen.size, faelleGeuebt: A.faelle, lerntage: A.lerntage, themen: themen() });
    const neu = PFA.meilensteine.neuErreicht(stat, A.erreicht);
    for (const m of neu) { await A.db.put('meilensteine', { id: m.id, am: new Date().toISOString() }); A.erreicht.push(m.id); }
    return neu;
  }

  function sitzungsEnde() {
    const S = A.sitzung;
    const feiern = einst('feiern', 'an');
    const m = S.neueMeilensteine?.[0];
    const zeigeFeier = m && feiern !== 'aus';
    return `<div class="ende ${zeigeFeier && feiern === 'an' ? 'feiern' : ''}"><span class="baer-platz" data-aktion="baer">${PFA.baer.svg(PFA.meilensteine.baerStufe(A.erreicht), { groesse: 150, interaktiv: true })}</span>
      <h1>${h(T.sitzungsende(S.erledigt))}</h1>${zeigeFeier ? `<p class="feier">${h(T.meilenstein(m.titel))}</p>` : ''}
      <p class="klein speicher-ende">${S.karten?.[0] && (K.ohneFortschritt ?? []).includes(A.ix.themaVon.get(S.karten[0].id)?.nr) ? '🎯 Nur geübt – das zählt nicht zu deinem Fortschritt.' : '✓ ' + h(T.endeGespeichert)}</p><div class="reihe">${S.opt?.herkunft === 'abschnitt' ? `<button data-aktion="nachschlag">Abschnitt nochmal üben</button><a class="knopf" href="#/abschnitt/${h(S.opt.abschnitt)}">Zurück zum Abschnitt</a>` : S.opt?.herkunft === 'thema' ? `<button data-aktion="nachschlag">Noch ${K.sitzung.nachschlag} Karten aus diesem Thema</button><a class="knopf" href="#/thema/${h(S.opt.nurThema)}">Zurück zum Thema</a>` : `<button data-aktion="nachschlag">Noch ${K.sitzung.nachschlag} Karten</button>`}<a class="knopf haupt-klein" href="#/start">Zur Startseite</a></div></div>`;
  }

  // ------------------------------------------------------------ Fall üben (geplant – E4/E5)
  function fallAnsicht() {
    const faelle = [...A.ix.nachId.values()].filter((d) => d.typ === 'fallbeispiel');
    return `${banner()}<h1>Fall üben</h1><div class="banner entwurf">${T.entwurfSimulation}</div>
      <p>Freigegebene Fälle im Inhaltspaket: <b>${faelle.length}</b></p>
      <div class="karte"><h2>Prüfungssimulation – geplanter Ablauf (Entwurf)</h2><ol>${SIMULATION_STUFEN.map((s) => `<li>${h(s)}</li>`).join('')}</ol>
        <p class="klein">Offene Antworten (sprechen, tippen, Stichworte) werden mit einer quellenbelegten Checkliste selbst ausgewertet. Keine Note, kein Bestanden/Nicht bestanden. Timer optional, standardmäßig aus.</p></div>
      <div class="raster"><div class="kachel leise"><span class="titel">Geführt</span><span class="vorb">geplant</span></div>
        <div class="kachel leise"><span class="titel">Frei</span><span class="vorb">geplant</span></div>
        <div class="kachel leise"><span class="titel">Prüfer-Modus zu zweit</span><span class="klein">Ein Partner hakt anhand der Checkliste ab, während du erklärst oder vorführst.</span><span class="vorb">geplant</span></div></div>`;
  }

  // ------------------------------------------------------------ Mehr
  function mehrAnsicht() {
    const offen = (A.paket.offene_punkte ?? []).filter((p) => p.status === 'offen_schuelerin');
    const opt = (k, werte, standard) => `<div class="reihe">${werte.map(([w, l]) => `<button class="${einst(k, standard) === w ? 'aktiv' : 'leise'}" data-aktion="einst" data-k="${k}" data-w="${w}">${l}</button>`).join('')}</div>`;
    return `${banner()}<h1>Mehr</h1>
      <section class="karte"><h2>💾 Datensicherung</h2><p class="klein">Dein Lernstand liegt nur auf diesem Gerät. Eine Sicherungsdatei schützt ihn, falls Browserdaten gelöscht werden.</p>
        <div class="reihe"><button data-aktion="sicherung-speichern">Sicherung speichern</button><button data-aktion="datei-waehlen">Sicherung oder Inhalte laden</button></div>
        <input type="file" id="datei" accept=".json,application/json" hidden></section>
      <section class="karte"><h2>✓ Automatisches Speichern</h2><p class="klein">Jede Antwort und jede Bewertung wird sofort auf diesem Gerät gespeichert. Nach dem Schließen oder bei leerem Akku geht es beim nächsten Öffnen an derselben Stelle weiter. Das ersetzt nicht die Sicherungsdatei oben: Die schützt, falls das Tablet verloren geht oder die Browserdaten gelöscht werden.</p>
        <p class="klein">Dauerhafter Speicher vom Browser bestätigt: <b id="persist">wird geprüft …</b>${A.letzteSpeicherung ? ` · zuletzt gespeichert um ${A.letzteSpeicherung.toLocaleTimeString('de-AT')}` : ''}</p></section>
      <div id="vorschau"></div>
      <section class="karte"><h2>Einstellungen</h2>
        <p>Feiern bei Meilensteinen</p>${opt('feiern', [['an', 'an'], ['leise', 'leise'], ['aus', 'aus']], 'an')}
        <p>Neue Karten pro Runde</p>${opt('neuProSitzung', [[5, '5'], [8, '8'], [12, '12']], K.sitzung.neu)}
        <p>Wiederholungen pro Runde (höchstens)</p>${opt('wiederholungenProSitzung', [[10, '10'], [20, '20'], [30, '30']], K.sitzung.wiederholungen)}</section>
      ${offen.length ? `<section class="karte"><h2>🟡 Offene Punkte</h2><ul>${offen.map((p) => `<li><b>${h(p.id)}</b>: ${h(p.frage_kurz ?? p.frage)}</li>`).join('')}</ul></section>` : ''}
      <section class="karte"><h2>Über die App</h2><p class="klein">App ${K.appVersion} · Modus: ${A.modus === 'probe' ? 'Probemodus (Platzhalter, getrennt vom echten Lernstand)' : 'echt'} · Inhaltspaket vom ${h(A.paket.erstellt ?? '?')} · ${A.ix.nachId.size} Datensätze · FSRS: ts-fsrs 6.0.1 (FSRS-7)</p>
        ${A.modus === 'probe' ? '<button class="leise" data-aktion="probe-zuruecksetzen">Probemodus zurücksetzen</button>' : ''}</section>`;
  }

  async function dateiGeladen(text) {
    let j;
    try { j = JSON.parse(text); } catch (_) { return vorschau('<p>Die Datei ist kein gültiges JSON.</p>'); }
    if (j.format === 'pfa-inhaltspaket') {
      const pr = PFA.paket.pruefePaket(j);
      if (!pr.ok) return vorschau(`<p>Dieses Inhaltspaket kann nicht geladen werden:</p><ul>${pr.fehler.map((f) => `<li>${h(f)}</li>`).join('')}</ul>`);
      if (j.platzhalter && A.modus === 'echt') return vorschau('<p>Das ist ein Platzhalter-Paket. Es wird nicht in deinen echten Lernstand geladen.</p>');
      A.wartend = { art: 'paket', daten: j };
      return vorschau(`<h2>Inhalte laden?</h2><p>Paket vom ${h(j.erstellt ?? '?')} · ${pr.info.anzahl} Datensätze · ${pr.info.einheiten} Lerneinheiten${pr.info.platzhalter ? ' · <b>Platzhalter</b>' : ''}</p>
        <p class="klein">Dein Lernstand bleibt erhalten. Vorher wird automatisch eine Sicherung angelegt.</p><div class="reihe"><button data-aktion="bestaetigen">Laden</button><button class="leise" data-aktion="abbrechen">Abbrechen</button></div>`);
    }
    if (j.format === 'pfa-sicherung') {
      const f = PFA.sicherung.pruefe(j);
      if (f) return vorschau(`<p>${h(f)}</p>`);
      if (j.info.platzhalter && A.modus === 'echt') return vorschau('<p>Das ist eine Sicherung aus dem Probemodus (Platzhalter). Sie wird nicht in deinen echten Lernstand geladen.</p>');
      A.wartend = { art: 'sicherung', daten: j };
      return vorschau(`<h2>Sicherung wiederherstellen?</h2><p>Stand vom ${h(new Date(j.erstellt).toLocaleString('de-AT'))} · ${j.info.karten} Karten · ${j.info.wiederholungen} Wiederholungen${j.info.platzhalter ? ' · Probemodus' : ''}</p>
        <p class="klein">Der aktuelle Stand wird ersetzt. Vorher wird er automatisch intern gesichert.</p><div class="reihe"><button data-aktion="bestaetigen">Wiederherstellen</button><button class="leise" data-aktion="abbrechen">Abbrechen</button></div>`);
    }
    vorschau('<p>Diese Datei gehört nicht zur Lern-App.</p>');
  }
  function vorschau(html) { const v = $('#vorschau'); if (v) v.innerHTML = `<section class="karte">${html}</section>`; }

  // Neues Inhaltspaket übernehmen – der Lernstand wird nie überschrieben (siehe js/kern/paket.js).
  async function uebernehmePaket(p) {
    if (!p.platzhalter && A.modus === 'probe') { A.db.schliessen(); A.db = await PFA.speicher.oeffne(PFA.speicher.NAME_ECHT); A.modus = 'echt'; }
    const db = A.db;
    if ((await db.schluessel('karten')).length) await PFA.sicherung.intern(db, 'vor Inhalts-Import');
    const karten = new Map((await db.alle('karten')).map((l) => [l.id, l]));
    const archiv = new Map((await db.alle('archiv')).map((a) => [a.id, a]));
    const plan = PFA.paket.planeUebernahme([...karten.keys()], [...archiv.keys()], p);
    const jetzt = new Date().toISOString();
    const korr = new Set((await db.get('meta', 'korrigiert'))?.wert ?? []);
    for (const k of plan.korrigiert) korr.add(k.neu);
    await db.gemeinsam(['paket', 'karten', 'archiv', 'meta'], (o) => {
      o.paket.put({ k: 'aktuell', wert: p, importiert: jetzt });
      for (const id of plan.archivieren) { o.archiv.put({ id, eintrag: karten.get(id), archiviertAm: jetzt, grund: plan.korrigiert.some((k) => k.alt === id) ? 'fachlich korrigiert' : 'nicht mehr im Inhaltspaket' }); o.karten.delete(id); }
      for (const id of plan.wiederherstellen) { o.karten.put(archiv.get(id).eintrag); o.archiv.delete(id); }
      o.meta.put({ k: 'korrigiert', wert: [...korr] });
      o.meta.put({ k: 'letzterImport', wert: { am: jetzt, plan: { archiviert: plan.archivieren.length, wiederhergestellt: plan.wiederherstellen.length, korrigiert: plan.korrigiert.length } } });
    });
    await ladeStand();
    return plan;
  }

  // ------------------------------------------------------------ Quelle anzeigen (Blatt)
  function zeigeQuelle(id) {
    const d = A.ix.nachId.get(id);
    const t = A.ix.themaVon.get(id);
    const pb = (d.pruefungsbezug ?? []).map((b) => `${b.pruefung} · ${A.ix.themen.find((x) => x.pruefung === b.pruefung && x.nr === b.themenbereich)?.bezeichnung ?? b.themenbereich}${b.unterpunkt ? ' – ' + b.unterpunkt : ''}`).join('; ');
    $('#blatt').innerHTML = `<div class="blatt-hinten" data-aktion="blatt-zu"></div><div class="blatt" role="dialog" aria-label="Quellen">
      <div class="reihe zwischen"><h2>Quellen</h2><button class="leise" data-aktion="blatt-zu">Schließen</button></div>
      ${(d.quellen ?? []).map(quelleBlock).join('')}
      <p class="klein">Prüfungsbezug: ${h(pb || t?.bezeichnung || '–')} · Status: ${h(STATUS[d.status] ?? d.status)}</p>
      ${d.umformuliert ? '<p class="klein">✏️ Der Text in der App ist umformuliert. Maßgeblich ist die Originalstelle.</p>' : ''}
      ${d.ueberarbeitung ? `<p class="klein">✍️ <b>Persönlich überarbeitet</b> am ${h(new Date(d.ueberarbeitung.datum).toLocaleDateString('de-AT'))}. Ursprüngliche Antwort: „${h(Object.values(d.ueberarbeitung.original).join(' · '))}“</p>` : ''}
      ${eigeneFassungInfo(d)}</div>`;
  }
  function zeigeNachsehen(id) {
    const d = A.ix.nachId.get(id);
    if (!d) return;
    const i = anzeige(d);
    const kern = d.typ === 'karte' ? `<p class="frage">${md(i.vorderseite)}</p><p>${md(i.rueckseite)}</p>` : `<h3 class="la-titel">${md(i.titel)}</h3>${i.text ? `<p>${md(i.text)}</p>` : ''}${tabelle(i.tabelle)}`;
    $('#blatt').innerHTML = `<div class="blatt-hinten" data-aktion="blatt-zu"></div><div class="blatt blatt-breit" role="dialog" aria-label="Nachsehen">
      <div class="reihe zwischen"><h2>Nachsehen</h2><button class="haupt-klein" data-aktion="blatt-zu">‹ Zurück</button></div>${kern}${(d.quellen ?? []).map(quelleBlock).join('')}</div>`;
  }
  function eigeneFassungInfo(d) {
    const b = A.bearb?.get(d.id);
    if (!b) return '';
    return `<p class="klein">✍️ <b>Persönlich überarbeitet</b> am ${h(new Date(b.datum).toLocaleDateString('de-AT'))} (in der App). Ursprüngliche Antwort: „${md((d.inhalt ?? {})[b.feld])}“</p>
      ${PFA.bearbeitung.paketGeaendert(d, b) ? '<p class="klein">🆕 Die ursprüngliche Antwort wurde inzwischen neu geliefert. Mit „Original wiederherstellen“ siehst du die neue Fassung.</p>' : ''}
      <p class="klein">Die Quelle bezieht sich auf die ursprüngliche Antwort.</p>`;
  }

  // ------------------------------------------------------------ Bearbeiten (Blatt)
  function zeigeBearbeiten(id) {
    const d = A.ix.nachId.get(id); if (!PFA.bearbeitung.bearbeitbar(d)) return;
    const text = PFA.bearbeitung.ohneSterne(anzeige(d)[PFA.bearbeitung.feld(d)] ?? '');
    const frage = d.inhalt?.vorderseite ?? d.inhalt?.begriff ?? '';
    $('#blatt').innerHTML = `<div class="blatt-hinten" data-aktion="blatt-zu"></div><div class="blatt" role="dialog" aria-label="Antwort bearbeiten">
      <div class="reihe zwischen"><h2>✏️ Antwort bearbeiten</h2><button class="leise" data-aktion="blatt-zu">Abbrechen</button></div>
      ${frage ? `<p class="frage">${md(frage)}</p>` : ''}
      <label class="klein" for="bearb-text">Deine Fassung:</label>
      <textarea id="bearb-text" rows="7">${h(text)}</textarea>
      <p class="klein" id="bearb-hinweis">Wird sofort auf dem Tablet gespeichert. Dein Lernfortschritt bei dieser Karte bleibt gleich. Das Original bleibt aufgehoben.</p>
      <div class="reihe"><button class="haupt" data-aktion="bearb-speichern" data-id="${h(d.id)}">Speichern</button>
      ${A.bearb?.has(d.id) ? `<button class="original-link" data-aktion="bearb-original" data-id="${h(d.id)}">↩︎ Original wiederherstellen</button>` : ''}</div></div>`;
    $('#bearb-text')?.focus();
  }
  function zeigeOriginalFrage(id) {
    const d = A.ix.nachId.get(id); const b = A.bearb?.get(id); if (!d || !b) return;
    $('#blatt').innerHTML = `<div class="blatt-hinten" data-aktion="blatt-zu"></div><div class="blatt" role="dialog" aria-label="Original wiederherstellen">
      <h2>↩︎ Original wiederherstellen?</h2>
      <p>Dann steht wieder die ursprüngliche Antwort da:</p><blockquote>„${md((d.inhalt ?? {})[b.feld])}“</blockquote>
      <p class="klein">Deine Fassung wird dabei entfernt. Dein Lernfortschritt bleibt gleich.</p>
      <div class="reihe"><button class="haupt" data-aktion="bearb-original-ja" data-id="${h(id)}">Ja, zurücksetzen</button><button class="leise" data-aktion="blatt-zu">Nein, behalten</button></div></div>`;
  }
  async function speichereBearbeitung(id) {
    const d = A.ix.nachId.get(id); const feld = $('#bearb-text'); if (!d || !feld) return;
    const text = feld.value;
    if (!text.trim()) { $('#bearb-hinweis').textContent = 'Bitte schreib eine Antwort hinein (das Feld ist leer).'; return; }
    if (PFA.bearbeitung.gleichWieOriginal(d, text)) {
      if (A.bearb.has(id)) { await gesichert(() => A.db.del('bearbeitungen', id)); A.bearb.delete(id); }
      $('#blatt').innerHTML = ''; toast('Gleich wie das Original – es gilt die ursprüngliche Antwort.'); return zeige();
    }
    const rec = PFA.bearbeitung.erstelle(d, text, new Date(), A.bearb.get(id));
    await gesichert(() => A.db.put('bearbeitungen', rec));
    A.bearb.set(id, rec);
    $('#blatt').innerHTML = ''; toast('✓ Gespeichert – ab jetzt gilt deine Fassung'); return zeige();
  }
  async function stelleOriginalHer(id) {
    await gesichert(() => A.db.del('bearbeitungen', id));
    A.bearb.delete(id);
    $('#blatt').innerHTML = ''; toast('↩︎ Original wiederhergestellt'); return zeige();
  }

  // ------------------------------------------------------------ Steuerung
  function route() { return (location.hash.replace(/^#\/?/, '') || 'start').split('/'); }
  function zeige() {
    const [seite, a, b] = route();
    const inhalt = { start, themen: themenAnsicht, thema: () => themaAnsicht(a, b), abschnitt: () => abschnittAnsicht(a), lernen: lernAnsicht, fall: fallAnsicht, mehr: mehrAnsicht, grundlagen: grundlagenAnsicht, terminologie: terminologieAnsicht }[seite] ?? start;
    $('#inhalt').innerHTML = inhalt();
    document.body.dataset.seite = seite;
    for (const n of document.querySelectorAll('#nav a')) n.setAttribute('aria-current', String(n.dataset.seite === ((seite === 'thema' && K.nurGrundlagen.includes(a?.replace(/^[^-]+-/, ''))) ? 'grundlagen' : seite === 'thema' || seite === 'abschnitt' ? 'themen' : seite === 'terminologie' ? 'grundlagen' : seite)));
    // „Durchgearbeitet“ zählt nur bei Abschnitten mit Inhalten (leere Gerüst-Abschnitte lösen keinen Meilenstein aus)
    if (seite === 'abschnitt' && a && !A.gelesen.has(a) && (A.ix.abschnitte.get(a)?.inhalte ?? []).some((x) => A.ix.nachId.has(x))) markiereGelesen(a);
    if (seite !== 'lernen') window.scrollTo(0, 0);
    if (seite === 'mehr' && navigator.storage?.persisted) navigator.storage.persisted().then((ja) => { const el = $('#persist'); if (el) el.textContent = ja ? 'ja' : 'noch nicht (Browser entscheidet; nach Installation als App meist ja)'; }).catch(() => {});
  }
  async function markiereGelesen(id) {
    A.gelesen.add(id);
    await gesichert(() => A.db.put('gelesen', { id, am: new Date().toISOString() }));
    const neu = await pruefeMeilensteine();
    if (neu.length && einst('feiern', 'an') !== 'aus') toast(T.meilenstein(neu[0].titel));
  }
  function toast(text) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  async function klick(e) {
    const el = e.target.closest('[data-aktion]');
    if (!el) return;
    const ak = el.dataset.aktion;
    if (ak === 'baer') return PFA.baer.reagiere(el);
    if (ak === 'nachsehen') return zeigeNachsehen(el.dataset.id);
    if (ak === 'info') { const x = el.querySelector('.info-text'); x.hidden = !x.hidden; el.setAttribute('aria-expanded', String(!x.hidden)); return; }
    if (ak === 'weiterlernen') return starteSitzung({ herkunft: 'weiterlernen' });
    if (ak === 'term-modus') { e.preventDefault(); A.termModus = el.dataset.modus; A.termOffen = new Set(); return zeige(); }
    if (ak === 'term-zeigen') { // ohne Neuaufbau aufdecken (Bildschirm springt nicht nach oben)
      (A.termOffen ??= new Set()).add(`${el.dataset.id}:${el.dataset.seite}`);
      const d = A.ix.nachId.get(el.dataset.id); const i = d ? anzeige(d) : {};
      el.parentElement.textContent = el.dataset.seite === 'f' ? i.begriff ?? '' : i.erklaerung ?? ''; return;
    }
    if (ak === 'term-alle') { const auf = el.dataset.auf === '1'; A.termAuf = new Set();
      for (const det of document.querySelectorAll('details.term-gruppe')) { det.open = auf; if (auf) A.termAuf.add(det.dataset.gruppe); } return; }
    if (ak === 'thema-lernen') return starteSitzung({ herkunft: 'thema', nurThema: el.dataset.thema, auffuellen: K.sitzung.nachschlag });
    if (ak === 'abschnitt-lernen') return starteSitzung({ herkunft: 'abschnitt', abschnitt: el.dataset.abschnitt, nurThema: (() => { const t = A.ix.themaVon.get((A.ix.abschnitte.get(el.dataset.abschnitt)?.inhalte ?? [])[0]); return t && (K.nurGezielt ?? []).includes(t.nr) ? t.schluessel : null; })(), nurIds: new Set(A.ix.abschnitte.get(el.dataset.abschnitt)?.inhalte ?? []), grenzen: { neu: 50, wiederholungen: 50 }, auffuellen: 50 });
    if (ak === 'zeigen') { A.sitzung.gezeigt = true; return zeige(); }
    if (ak === 'option') {
      const S = A.sitzung, d = A.ix.nachId.get(S.karten[S.i].id);
      S.gewaehlt = +el.dataset.k;
      // Falsche Auswahl wird sofort als „Nochmal“ gespeichert – auch wenn die App danach geschlossen wird.
      if (S.gewaehlt !== d.inhalt.richtig) { await speichereBewertung(1); S.gespeichert = true; }
      return zeige();
    }
    if (ak === 'weiter') { if (!A.sitzung.gespeichert) await speichereBewertung(1); naechsteKarte(); if (A.sitzung.i >= A.sitzung.karten.length) await beende(); return; }
    if (ak === 'fortsetzen' && A.laufend) { setzeRundeFort(); location.hash = '#/lernen'; return zeige(); }
    if (ak === 'note') { el.disabled = true; return PFA.app.bewerteUndPruefe(+el.dataset.note); }
    if (ak === 'pause') { A.sitzung.karten = A.sitzung.karten.slice(0, A.sitzung.i); await merkeSitzung(); return beende(); }
    if (ak === 'nachschlag') return starteSitzung({ ...A.sitzung.opt, grenzen: { neu: K.sitzung.nachschlag, wiederholungen: K.sitzung.nachschlag }, ...(A.sitzung.opt?.herkunft === 'abschnitt' ? { grenzen: { neu: 50, wiederholungen: 50 } } : {}), auffuellen: A.sitzung.opt?.herkunft === 'weiterlernen' || !A.sitzung.opt?.herkunft ? 0 : (A.sitzung.opt.auffuellen ?? 0) });
    if (ak === 'quelle') return zeigeQuelle(el.dataset.id);
    if (ak === 'bearbeiten') return zeigeBearbeiten(el.dataset.id);
    if (ak === 'bearb-speichern') return speichereBearbeitung(el.dataset.id);
    if (ak === 'bearb-original') return zeigeOriginalFrage(el.dataset.id);
    if (ak === 'bearb-original-ja') return stelleOriginalHer(el.dataset.id);
    if (ak === 'blatt-zu') { $('#blatt').innerHTML = ''; return; }
    if (ak === 'einst') { await setzeEinst(el.dataset.k, isNaN(+el.dataset.w) ? el.dataset.w : +el.dataset.w); return zeige(); }
    if (ak === 'sicherung-speichern') { const s = A.bereiteSicherung ?? await PFA.sicherung.erstelle(A.db, 'manuell'); const r = await PFA.sicherung.speichereDatei(s); if (r !== 'abgebrochen') { A.sicherungErledigt = true; toast('Sicherung gespeichert'); } return zeige(); }
    if (ak === 'sicherung-spaeter') { A.sicherungErledigt = true; return zeige(); }
    if (ak === 'datei-waehlen') { const inp = $('#datei'); inp.onchange = async () => { const f = inp.files[0]; inp.value = ''; if (f) dateiGeladen(await f.text()); }; return inp.click(); }
    if (ak === 'abbrechen') { A.wartend = null; return vorschau('<p>Abgebrochen. Nichts wurde geändert.</p>'); }
    if (ak === 'bestaetigen' && A.wartend) {
      const w = A.wartend; A.wartend = null;
      try {
        if (w.art === 'paket') { const plan = await uebernehmePaket(w.daten); toast(`Inhalte geladen. Lernstand erhalten${plan.archivieren.length ? ` (${plan.archivieren.length} archiviert)` : ''}.`); }
        else {
          if (!w.daten.info.platzhalter && A.modus === 'probe') { A.db.schliessen(); A.db = await PFA.speicher.oeffne(PFA.speicher.NAME_ECHT); A.modus = 'echt'; }
          await PFA.sicherung.wiederherstellen(A.db, w.daten); await ladeStand(); toast('Sicherung wiederhergestellt');
        }
      } catch (err) { vorschau(`<p>Das hat nicht geklappt: ${h(err.message)}. Es wurde nichts geändert.</p>`); return; }
      return zeige();
    }
    if (ak === 'probe-zuruecksetzen') { A.db.schliessen(); await new Promise((r) => { const q = indexedDB.deleteDatabase(PFA.speicher.NAME_PROBE); q.onsuccess = q.onerror = r; }); await lade(); toast('Probemodus zurückgesetzt'); return zeige(); }
  }
  async function beende() {
    A.sitzung.neueMeilensteine = await pruefeMeilensteine();
    A.laufend = null; await A.db.del('meta', 'laufendeSitzung');
    A.sitzung.i = A.sitzung.karten.length;
    zeige();
  }
  // Der Bär richtet sich nach Uhrzeit und Monat. Läuft die App lange (oder wird sie nach Stunden wieder
  // hervorgeholt), wird er jede Minute bzw. beim Zurückkehren neu gezeichnet – aber nur, wenn sich die
  // Tageszeit oder der Monat wirklich geändert hat. Eine laufende Reaktion (Antippen) wird nicht unterbrochen.
  let baerSchluessel = '';
  function aktualisiereBaer() {
    const jetzt = new Date(), k = PFA.baer.tageszeit(jetzt) + jetzt.getMonth();
    if (k === baerSchluessel) return;
    baerSchluessel = k;
    for (const platz of document.querySelectorAll('.baer-platz')) {
      const svg = platz.querySelector('svg.baer'); if (!svg || svg.dataset.reagiert) continue;
      const ende = !!platz.closest('.ende');
      platz.innerHTML = PFA.baer.svg(PFA.meilensteine.baerStufe(A.erreicht), { groesse: ende ? 150 : 132, schlafenErlaubt: !ende, interaktiv: true, jetzt });
    }
  }
  async function init() {
    document.addEventListener('click', (e) => { klick(e).catch(fehlerAnzeigen); });
    document.addEventListener('toggle', (e) => { const det = e.target; if (det?.classList?.contains('term-gruppe')) { A.termAuf ??= new Set(); det.open ? A.termAuf.add(det.dataset.gruppe) : A.termAuf.delete(det.dataset.gruppe); } }, true);
    window.addEventListener('hashchange', zeige);
    baerSchluessel = PFA.baer.tageszeit(new Date()) + new Date().getMonth();
    setInterval(aktualisiereBaer, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) aktualisiereBaer(); });
    try { await lade(); zeige(); } catch (e) { fehlerAnzeigen(e); }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  function fehlerAnzeigen(e) { console.error(e); $('#inhalt').insertAdjacentHTML('afterbegin', `<div class="banner">Etwas ist schiefgelaufen: ${h(e.message)}. Dein gespeicherter Lernstand ist davon nicht betroffen.</div>`); }

  // Nach der letzten Bewertung Meilensteine prüfen und Ende zeigen
  const _bewerte = bewerte;
  PFA.app.bewerteUndPruefe = async (n) => { await _bewerte(n); if (A.sitzung && A.sitzung.i >= A.sitzung.karten.length && !A.sitzung.neueMeilensteine) await beende(); };

  A.init = init; A._intern = { zeige, uebernehmePaket, starteSitzung, bewerte: (n) => PFA.app.bewerteUndPruefe(n) };
})(globalThis.PFA = globalThis.PFA || {});
