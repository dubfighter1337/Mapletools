// A character card, shared by the Characters page (your own, with Edit) and the Party page (everyone's).
window.CharCard = (function () {
  'use strict';

  const { esc } = Site;

  // Rows on each card. To show another stat: add a row here and a field in the character dialog
  // (index.html + saveChar in app/roster.js).
  const ROWS = [
    { label: 'Combat power', value: (c) => Site.formatCp(c.cp) },
    { label: 'HEXA converted', value: (c) => Site.formatNumber(c.conv) },
    { label: 'Arcane (ARC)', value: (c) => Site.formatNumber(Site.force(c).ARC), title: (c) => symbolTitle(c, 'ARC') },
    { label: 'Sacred (SAC)', value: (c) => Site.formatNumber(Site.force(c).SAC), title: (c) => symbolTitle(c, 'SAC') },
  ];

  function symbolTitle(c, stat) {
    const bonus = Number((c.bonus || {})[stat.toLowerCase()]) || 0;
    return [...Site.SYMBOLS.filter((s) => s.stat === stat)
      .flatMap((s) => s.names.map((n, i) => `${n}: Lv ${((c.sym || {})[s.key] || [])[i] || 0}`)),
    ...(bonus ? [`Bonus: +${bonus}`] : [])].join('\n');
  }

  function art(c, cls) {
    if (c.img) return `<img class="char-avatar" src="${esc(c.img)}" alt="" loading="lazy">`;
    return cls && cls.icon ? `<img class="class-emblem big" src="${esc(cls.icon)}" alt="">` : '<span class="class-emblem big"></span>';
  }

  // c: { id, ...character }. mine: show Edit and ↻. grip: Reorder mode handle.
  function html(c, { mine = false, grip = false } = {}) {
    const cls = Site.classInfo(c.cls);
    const place = [Site.worldName(c.world), c.region ? c.region.toUpperCase() : ''].filter(Boolean).join(' · ');
    return `
      <article class="char-card arr-item" data-key="${esc(c.id)}">${grip && window.Arrange ? Arrange.grip : ''}
        <div class="char-art">${art(c, cls)}</div>
        <strong class="char-name" title="${esc(c.name)}">${esc(c.name)}</strong>
        <div class="char-tags">
          ${c.level ? `<span class="lv">Lv ${esc(c.level)}</span>` : ''}
          <span>${esc(cls ? cls.name : 'Class not set')}</span>
        </div>
        <div class="char-world">${esc(place)}</div>
        <dl class="char-stats">
          ${ROWS.map((r) => {
            const v = r.value(c);
            return `<div${r.title ? ` title="${esc(r.title(c))}"` : ''}><dt>${esc(r.label)}</dt><dd>${v ? esc(v) : '<span class="muted">—</span>'}</dd></div>`;
          }).join('')}
        </dl>
        <div class="char-actions">
          ${cls ? `<a class="btn ghost" href="hexa.html?class=${encodeURIComponent(cls.id)}" title="Open this class in the HEXA Planner">HEXA</a>` : ''}
          ${mine ? `<button class="btn ghost" data-edit="${esc(c.id)}">Edit</button>` : ''}
          ${mine && window.LOOKUP_URL ? `<button class="btn ghost" data-refresh="${esc(c.id)}" title="Update level, class and picture from the rankings">↻</button>` : ''}
        </div>
      </article>`;
  }

  return { html, art, ROWS };
})();
