// Der Bär 🐻 – eigene, gezeichnete Figur (SVG). Immer gleich: runde Silhouette, honigbraunes Fell,
// cremefarbene Schnauze, türkises Halstuch, kleines Herz auf dem Bauch. Es ändern sich nur Ausdruck,
// Haltung und Accessoires – und nur nach OBEN (Stufe aus Meilensteinen, js/kern/meilensteine.js).
// Einen traurigen oder enttäuschten Ausdruck gibt es im Code gar nicht.
//
// Seit 0.1.3: Tageszeit und Jahreszeit (nur Deko, kein Einfluss auf Lernen oder Stufe):
//   Nacht 22–6 Uhr: schläft auf der Startseite (Schlafmütze, Mond, „Zzz“) – antippen weckt ihn kurz.
//   Morgen 6–10 Uhr: Tasse mit Dampf · Abend 19–22 Uhr: runde Lesebrille · Dezember: Weihnachtsmütze.
//   Ruhige Dauer-Animationen (Blinzeln, Atmen, Ohrwackeln) und Reaktionen beim Antippen.
//   „Bewegung reduzieren“ (prefers-reduced-motion) schaltet alle Animationen ab (css/app.css).
(function (PFA) {
  const FELL = '#B9772F', FELL_DUNKEL = '#8A5420', HELL = '#F6E3C6', AUGE = '#3B2412', TUCH = '#1D9E75', WANGE = '#F0997B';

  function tageszeit(jetzt = new Date()) {
    const s = jetzt.getHours();
    if (s >= 22 || s < 6) return 'nacht';
    if (s < 10) return 'morgen';
    if (s >= 19) return 'abend';
    return 'tag';
  }

  function mund(stufe, schlaeft) {
    if (schlaeft) return `<ellipse cx="50" cy="62" rx="2.4" ry="1.8" fill="${AUGE}" opacity=".8"/>`;
    if (stufe <= 1) return '<path d="M45 61 q5 3 10 0" stroke="' + AUGE + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (stufe === 2) return '<path d="M43 60 q7 6 14 0" stroke="' + AUGE + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    return '<path d="M42 59 q8 10 16 0 z" fill="' + AUGE + '"/><path d="M46 63 q4 3 8 0" fill="#E0726A"/>';
  }
  function augenOffen(stufe) {
    if (stufe >= 5) return '<path d="M35 45 q4 -4 8 0" stroke="' + AUGE + '" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M57 45 q4 -4 8 0" stroke="' + AUGE + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    return `<circle cx="39" cy="45" r="3.4" fill="${AUGE}"/><circle cx="61" cy="45" r="3.4" fill="${AUGE}"/><circle cx="40.2" cy="43.8" r="1" fill="#fff"/><circle cx="62.2" cy="43.8" r="1" fill="#fff"/>`;
  }
  // geschlossene, zufriedene Schlafaugen (Bogen nach unten)
  const augenZu = `<path d="M35 45 q4 3.5 8 0" stroke="${AUGE}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M57 45 q4 3.5 8 0" stroke="${AUGE}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

  const brille = `<g class="baer-brille" fill="none" stroke="#5F5E5A" stroke-width="1.6"><circle cx="39" cy="45" r="7"/><circle cx="61" cy="45" r="7"/><path d="M46 44 q4 -2 8 0"/><path d="M32 44 l-6 -3"/><path d="M68 44 l6 -3"/></g>`;
  const tasse = `<g class="baer-tasse"><path d="M80 82 h13 v10 q0 5 -6.5 5 q-6.5 0 -6.5 -5 z" fill="#FFFFFF" stroke="#B4B2A9" stroke-width="1.2"/><path d="M93 85 q4 0 4 3.5 q0 3.5 -4 3.5" fill="none" stroke="#B4B2A9" stroke-width="1.4"/>
<g class="baer-dampf" stroke="#B4B2A9" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M84 78 q-2 -3 0 -6 q2 -3 0 -6"/><path d="M89 78 q-2 -3 0 -6 q2 -3 0 -6"/></g></g>`;
  const schlafmuetze = `<g class="baer-muetze"><path d="M28 24 q20 -22 46 -4 q8 8 14 22 q-6 -4 -12 -2 q-6 -12 -14 -14 q-18 -6 -34 2 z" fill="#5B6FB5"/><path d="M27 25 q22 -10 47 -2" stroke="#F1EFE8" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="88" cy="42" r="4.5" fill="#F1EFE8"/></g>`;
  const weihnachtsmuetze = `<g class="baer-muetze"><path d="M28 24 q20 -24 44 -6 q10 6 16 20 q-7 -3 -13 0 q-5 -10 -13 -12 q-18 -6 -34 0 z" fill="#C8463C"/><path d="M27 25 q22 -10 47 -2" stroke="#FFFFFF" stroke-width="5.5" fill="none" stroke-linecap="round"/><circle cx="88" cy="40" r="4.8" fill="#FFFFFF"/></g>`;
  const mond = `<g class="baer-mond"><path d="M10 14 a9 9 0 1 0 10 12 a7 7 0 1 1 -10 -12 z" fill="#EF9F27" opacity=".85"/></g>`;
  const zzz = `<g class="baer-zzz" fill="#5B6FB5" font-family="system-ui, sans-serif" font-weight="700"><text class="z1" x="80" y="20" font-size="9">z</text><text class="z2" x="86" y="12" font-size="11">z</text><text class="z3" x="93" y="4" font-size="13">Z</text></g>`;
  const herz = `<path class="baer-herz" d="M50 6 a4 4 0 0 1 6 -1 a4 4 0 0 1 1 6 l-7 7 l-7 -7 a4 4 0 0 1 1 -6 a4 4 0 0 1 6 1 z" fill="#E0726A"/>`;

  // zustand: { zeit: 'morgen'|'tag'|'abend'|'nacht', schlafenErlaubt: bool, monat: 0–11 }
  function svg(stufe = 1, { groesse = 120, titel = 'Dein Lernbär', jetzt = new Date(), schlafenErlaubt = false, interaktiv = false } = {}) {
    stufe = Math.min(5, Math.max(1, stufe | 0));
    const zeit = tageszeit(jetzt);
    const schlaeft = schlafenErlaubt && zeit === 'nacht';
    const dezember = jetzt.getMonth() === 11;
    const winkt = stufe >= 3 && !schlaeft;
    const aufrecht = stufe >= 4 && !schlaeft ? -3 : 0;
    const arme = winkt
      ? `<ellipse cx="25" cy="84" rx="7" ry="10" fill="${FELL}" transform="rotate(25 25 84)"/><g class="baer-arm"><ellipse cx="79" cy="72" rx="7" ry="11" fill="${FELL}" transform="rotate(-35 79 72)"/></g>`
      : `<ellipse cx="26" cy="86" rx="7" ry="10" fill="${FELL}" transform="rotate(20 26 86)"/><g class="baer-arm"><ellipse cx="74" cy="86" rx="7" ry="10" fill="${FELL}" transform="rotate(-20 74 86)"/></g>`;
    const stethoskop = stufe >= 4 ? `<path d="M40 73 q-6 14 4 20 q10 4 12 -6" stroke="#5F5E5A" stroke-width="2" fill="none"/><circle cx="56" cy="86" r="3.2" fill="#888780"/>` : '';
    const sterne = stufe >= 5 ? `<g fill="#EF9F27"><path d="M12 22 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z"/><path d="M86 14 l1.5 4 4 0 -3 2.4 1.5 4 -4 -2.4 -4 2.4 1.5 -4 -3 -2.4 4 0z"/></g>` : '';
    // Mit Mütze schauen die Ohren seitlich unter der Mütze hervor (Ohren nach der Mütze zeichnen)
    const ohren = `<g class="baer-ohr baer-ohr-l"><circle cx="24" cy="24" r="12" fill="${FELL}"/><circle cx="24" cy="24" r="6" fill="${FELL_DUNKEL}"/></g>
<g class="baer-ohr baer-ohr-r"><circle cx="76" cy="24" r="12" fill="${FELL}"/><circle cx="76" cy="24" r="6" fill="${FELL_DUNKEL}"/></g>`;
    const muetze = zeit === 'nacht' ? schlafmuetze : dezember ? weihnachtsmuetze : '';
    const augen = schlaeft
      ? `<g class="baer-augen-zu">${augenZu}</g><g class="baer-augen baer-augen-auf">${augenOffen(stufe)}</g>`
      : `<g class="baer-augen">${augenOffen(stufe)}</g>`;
    const klassen = ['baer', `baer-stufe-${stufe}`, `baer-${zeit}`, schlaeft ? 'baer-schlaeft' : 'baer-wach', interaktiv ? 'baer-interaktiv' : ''].join(' ').trim();
    const name = schlaeft ? `${titel} schläft gerade` : titel;
    return `<svg class="${klassen}" width="${groesse}" height="${groesse}" viewBox="0 -8 104 118" role="img" aria-label="${name}">
<title>${name}</title>${zeit === 'nacht' && schlaeft ? mond : sterne}${schlaeft ? zzz : ''}${herz}
<g class="baer-atmen"><g transform="translate(0 ${aufrecht})">
<ellipse cx="50" cy="90" rx="27" ry="19" fill="${FELL}"/>
<path d="M44 90 a4.5 4.5 0 0 1 6 -4 a4.5 4.5 0 0 1 6 4 l-6 7 z" fill="${HELL}"/>
${arme}
${muetze ? '' : ohren}
<circle cx="50" cy="48" r="30" fill="${FELL}"/>
<ellipse cx="50" cy="58" rx="14" ry="10.5" fill="${HELL}"/>
${augen}${zeit === 'abend' && !schlaeft ? brille : ''}
<ellipse cx="50" cy="53.5" rx="4.4" ry="3.2" fill="${AUGE}"/>
${mund(stufe, schlaeft)}
<circle cx="32" cy="56" r="3.6" fill="${WANGE}" opacity="${stufe >= 2 || schlaeft ? 0.55 : 0.3}"/><circle cx="68" cy="56" r="3.6" fill="${WANGE}" opacity="${stufe >= 2 || schlaeft ? 0.55 : 0.3}"/>
<path d="M27 72 q23 11 46 0 l-2 7 q-21 8 -42 0 z" fill="${TUCH}"/><path d="M60 77 l6 9 -9 -2 z" fill="${TUCH}"/>
${stethoskop}${muetze}${muetze ? ohren : ''}
</g></g>${zeit === 'morgen' ? tasse : ''}</svg>`;
  }

  // Antippen: eine kleine, zufällige Reaktion. Schlafender Bär blinzelt kurz und schläft weiter.
  const REAKTIONEN = ['reagiert-huepfen', 'reagiert-winken', 'reagiert-herz'];
  let letzte = -1;
  function reagiere(el) {
    const s = el?.closest?.('svg.baer') ?? el?.querySelector?.('svg.baer');
    if (!s || s.dataset.reagiert) return;
    let k;
    if (s.classList.contains('baer-schlaeft')) k = 'reagiert-blinzeln';
    else { let i; do { i = Math.floor(Math.random() * REAKTIONEN.length); } while (i === letzte && REAKTIONEN.length > 1); letzte = i; k = REAKTIONEN[i]; }
    s.dataset.reagiert = '1'; s.classList.add(k);
    setTimeout(() => { s.classList.remove(k); delete s.dataset.reagiert; }, k === 'reagiert-blinzeln' ? 2600 : 1500);
  }

  PFA.baer = { svg, tageszeit, reagiere };
})(globalThis.PFA = globalThis.PFA || {});
