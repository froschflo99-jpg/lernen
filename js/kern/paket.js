// Inhaltspaket: prüfen, aufschlüsseln und eine Übernahme planen, die den Lernstand NIE überschreibt.
(function (PFA) {
  const K = () => PFA.KONFIG;

  function pruefePaket(p) {
    const fehler = [];
    if (!p || typeof p !== 'object') return { ok: false, fehler: ['Datei ist kein Inhaltspaket'] };
    if (p.format !== 'pfa-inhaltspaket') fehler.push('Das ist kein Inhaltspaket der Lern-App (format fehlt).');
    if (!K().paketFormate.includes(p.formatVersion)) fehler.push(`Paketformat ${p.formatVersion} wird von dieser App-Version nicht unterstützt.`);
    if (!Array.isArray(p.datensaetze)) fehler.push('datensaetze fehlt.');
    if (!p.pruefungen || typeof p.pruefungen !== 'object') fehler.push('pruefungen fehlt.');
    const ids = new Set();
    for (const d of p.datensaetze ?? []) {
      if (!d?.id) fehler.push('Datensatz ohne id.');
      else if (ids.has(d.id)) fehler.push(`id doppelt: ${d.id}`);
      else ids.add(d.id);
    }
    for (const e of p.einheiten ?? []) for (const t of ['theorie', 'praxis']) for (const a of e.teile?.[t] ?? []) {
      if (ids.has(a.id)) fehler.push(`Abschnitt-ID gleich wie Datensatz: ${a.id}`);
    }
    return { ok: fehler.length === 0, fehler, info: { anzahl: ids.size, platzhalter: p.platzhalter === true, erstellt: p.erstellt ?? null, einheiten: (p.einheiten ?? []).length } };
  }

  const themaSchluessel = (pruefung, nr) => `${pruefung}-${nr}`;
  const istLernbar = (d) => K().lernbareTypen.includes(d.typ);
  const istAbfragbar = (d, gesperrt) => istLernbar(d) && K().abfragbarerStatus.includes(d.status) && !gesperrt.has(d.id);

  // Baut die Sicht der App auf ein Paket. Gesperrt = Inhalte, deren Quellen an einem 🟡 offenen Punkt hängen.
  function index(p) {
    const nachId = new Map((p.datensaetze ?? []).map((d) => [d.id, d]));
    const abschnittVon = new Map();
    const abschnitte = new Map();
    const einheitVon = new Map();
    for (const e of p.einheiten ?? []) {
      einheitVon.set(themaSchluessel(e.pruefung, e.themenbereich), e);
      for (const teil of ['theorie', 'praxis']) for (const a of e.teile?.[teil] ?? []) {
        abschnitte.set(a.id, { ...a, teil, einheit: e.id, thema: themaSchluessel(e.pruefung, e.themenbereich) });
        for (const id of a.inhalte ?? []) if (!abschnittVon.has(id)) abschnittVon.set(id, a.id);
      }
    }
    const gesperrt = new Set((p.datensaetze ?? []).filter((d) => d.gesperrt_wegen?.length).map((d) => d.id));
    const themen = [];
    for (const [pruefung, info] of Object.entries(p.pruefungen ?? {})) {
      const eintraege = Object.entries(info.themenbereiche ?? {}).sort(([a, x], [b, y]) => (x.position_in_uebersicht ?? 999) - (y.position_in_uebersicht ?? 999) || a.localeCompare(b));
      for (const [nr, tb] of eintraege) {
        const s = themaSchluessel(pruefung, nr);
        const daten = [...nachId.values()].filter((d) => (d.pruefungsbezug ?? []).some((b) => b.pruefung === pruefung && b.themenbereich === nr));
        // Reihenfolge: zuerst in der Reihenfolge der Lerneinheit, dann der Rest
        const einheit = einheitVon.get(s);
        const geordnet = [];
        for (const teil of ['theorie', 'praxis']) for (const a of einheit?.teile?.[teil] ?? []) for (const id of a.inhalte ?? []) if (nachId.has(id) && !geordnet.includes(id)) geordnet.push(id);
        for (const d of daten) if (!geordnet.includes(d.id)) geordnet.push(d.id);
        themen.push({
          schluessel: s, pruefung, nr, bezeichnung: K().themenNamen?.[s] ?? tb.bezeichnung,
          offiziell: info.offiziell_bestaetigt === true, pruefDatum: info.datum ?? null,
          einheit: einheit ?? null, datensaetze: geordnet,
          abfragbar: geordnet.filter((id) => istAbfragbar(nachId.get(id), gesperrt)),
          geplant: einheit?.geplant?.lerninhalte ?? null,
        });
      }
    }
    const themaVon = new Map();
    for (const t of themen) for (const id of t.datensaetze) if (!themaVon.has(id)) themaVon.set(id, t);
    return { paket: p, nachId, abschnitte, abschnittVon, themen, themaVon, gesperrt };
  }

  // Plant die Übernahme eines neuen Pakets. Ergebnis wird von js/speicher.js ausgeführt.
  //  - Lernstand bleibt immer erhalten; Einträge zu entfallenen Inhalten wandern ins Archiv (nicht gelöscht).
  //  - Kehrt ein archivierter Inhalt zurück, wird sein Lernstand wiederhergestellt.
  //  - Datensatz mit "ersetzt": "<alte-id>" (fachliche Korrektur): alter Lernstand ins Archiv, neuer Inhalt als „korrigiert“ markiert.
  function planeUebernahme(lernIds, archivIds, neuesPaket) {
    const neu = new Map((neuesPaket.datensaetze ?? []).map((d) => [d.id, d]));
    const lern = new Set(lernIds), archiv = new Set(archivIds);
    const plan = { archivieren: [], wiederherstellen: [], korrigiert: [], unveraendert: [] };
    for (const id of lern) (neu.has(id) ? plan.unveraendert : plan.archivieren).push(id);
    for (const id of archiv) if (neu.has(id) && !lern.has(id)) plan.wiederherstellen.push(id);
    for (const d of neu.values()) {
      if (d.ersetzt && lern.has(d.ersetzt)) {
        plan.korrigiert.push({ alt: d.ersetzt, neu: d.id });
        if (!plan.archivieren.includes(d.ersetzt)) plan.archivieren.push(d.ersetzt);
        plan.unveraendert = plan.unveraendert.filter((x) => x !== d.ersetzt);
      }
    }
    return plan;
  }

  PFA.paket = { pruefePaket, index, planeUebernahme, themaSchluessel };
})(globalThis.PFA = globalThis.PFA || {});
