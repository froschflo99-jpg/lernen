// Der Bär 🐻 – eigene, gezeichnete Figur (SVG). Immer gleich: runde Silhouette, honigbraunes Fell,
// cremefarbene Schnauze, türkises Halstuch, kleines Herz auf dem Bauch. Es ändern sich nur Ausdruck,
// Haltung und Accessoires – und nur nach OBEN (Stufe aus Meilensteinen, js/kern/meilensteine.js).
// Einen traurigen oder enttäuschten Ausdruck gibt es im Code gar nicht.
(function (PFA) {
  const FELL = '#B9772F', FELL_DUNKEL = '#8A5420', HELL = '#F6E3C6', AUGE = '#3B2412', TUCH = '#1D9E75', WANGE = '#F0997B';

  function mund(stufe) {
    if (stufe <= 1) return '<path d="M45 61 q5 3 10 0" stroke="' + AUGE + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (stufe === 2) return '<path d="M43 60 q7 6 14 0" stroke="' + AUGE + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    return '<path d="M42 59 q8 10 16 0 z" fill="' + AUGE + '"/><path d="M46 63 q4 3 8 0" fill="#E0726A"/>';
  }
  function augen(stufe) {
    if (stufe >= 5) return '<path d="M35 45 q4 -4 8 0" stroke="' + AUGE + '" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M57 45 q4 -4 8 0" stroke="' + AUGE + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    return `<circle cx="39" cy="45" r="3.4" fill="${AUGE}"/><circle cx="61" cy="45" r="3.4" fill="${AUGE}"/><circle cx="40.2" cy="43.8" r="1" fill="#fff"/><circle cx="62.2" cy="43.8" r="1" fill="#fff"/>`;
  }

  function svg(stufe = 1, { groesse = 120, titel = 'Dein Lernbär' } = {}) {
    stufe = Math.min(5, Math.max(1, stufe | 0));
    const winkt = stufe >= 3;
    const aufrecht = stufe >= 4 ? -3 : 0;
    const arme = winkt
      ? `<ellipse cx="25" cy="84" rx="7" ry="10" fill="${FELL}" transform="rotate(25 25 84)"/><g class="baer-arm"><ellipse cx="79" cy="72" rx="7" ry="11" fill="${FELL}" transform="rotate(-35 79 72)"/></g>`
      : `<ellipse cx="26" cy="86" rx="7" ry="10" fill="${FELL}" transform="rotate(20 26 86)"/><ellipse cx="74" cy="86" rx="7" ry="10" fill="${FELL}" transform="rotate(-20 74 86)"/>`;
    const stethoskop = stufe >= 4 ? `<path d="M40 73 q-6 14 4 20 q10 4 12 -6" stroke="#5F5E5A" stroke-width="2" fill="none"/><circle cx="56" cy="86" r="3.2" fill="#888780"/>` : '';
    const sterne = stufe >= 5 ? `<g fill="#EF9F27"><path d="M12 22 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z"/><path d="M86 14 l1.5 4 4 0 -3 2.4 1.5 4 -4 -2.4 -4 2.4 1.5 -4 -3 -2.4 4 0z"/></g>` : '';
    return `<svg class="baer baer-stufe-${stufe}" width="${groesse}" height="${groesse}" viewBox="0 0 100 110" role="img" aria-label="${titel}">
<title>${titel}</title>${sterne}
<g transform="translate(0 ${aufrecht})">
<ellipse cx="50" cy="90" rx="27" ry="19" fill="${FELL}"/>
<path d="M44 90 a4.5 4.5 0 0 1 6 -4 a4.5 4.5 0 0 1 6 4 l-6 7 z" fill="${HELL}"/>
${arme}
<circle cx="24" cy="24" r="12" fill="${FELL}"/><circle cx="76" cy="24" r="12" fill="${FELL}"/>
<circle cx="24" cy="24" r="6" fill="${FELL_DUNKEL}"/><circle cx="76" cy="24" r="6" fill="${FELL_DUNKEL}"/>
<circle cx="50" cy="48" r="30" fill="${FELL}"/>
<ellipse cx="50" cy="58" rx="14" ry="10.5" fill="${HELL}"/>
${augen(stufe)}
<ellipse cx="50" cy="53.5" rx="4.4" ry="3.2" fill="${AUGE}"/>
${mund(stufe)}
<circle cx="32" cy="56" r="3.6" fill="${WANGE}" opacity="${stufe >= 2 ? 0.55 : 0.3}"/><circle cx="68" cy="56" r="3.6" fill="${WANGE}" opacity="${stufe >= 2 ? 0.55 : 0.3}"/>
<path d="M27 72 q23 11 46 0 l-2 7 q-21 8 -42 0 z" fill="${TUCH}"/><path d="M60 77 l6 9 -9 -2 z" fill="${TUCH}"/>
${stethoskop}
</g></svg>`;
  }

  PFA.baer = { svg };
})(globalThis.PFA = globalThis.PFA || {});
