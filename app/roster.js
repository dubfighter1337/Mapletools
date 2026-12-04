(function () {
  'use strict';

  const { $, esc } = Site;
  const CATEGORY_ORDER = ['Warrior', 'Mage', 'Archer', 'Thief', 'Pirate'];
  const REGION_KEY = 'mapletools-region';

  // Card rows: app/charcard.js. A new stat there also needs a field in the dialog (index.html + saveChar below).
  let doc = null;
  let editingId = null;   // character open in the dialog (null = new)
  let lookedUp = null;    // lookup result for the character being added/refreshed
  let region = Site.readJSON(REGION_KEY, 'eu');
  let arranging = false;  // Reorder mode for your own cards

  const myId = () => Party.me();
  const classes = () => (window.MapleData && MapleData.classList) || [];

  // ------------------------------------------------------------ lookup (Nexon rankings via relay)

  async function lookup(name, reg) {
    if (!window.LOOKUP_URL) throw new Error('Character lookup isn\'t set up yet, so fill in the details yourself.');
    const res = await fetch(`${window.LOOKUP_URL}?region=${encodeURIComponent(reg)}&name=${encodeURIComponent(name)}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return { ...data, region: reg, cls: Site.classFromJob(data.job) };
  }

  // ------------------------------------------------------------ roster

  function charsOf(pid) {
    return Object.entries(doc.characters)
      .filter(([, c]) => c.owner === pid)
      .map(([id, c]) => ({ id, ...c }))
      .sort(Site.byCharOrder);
  }

  const charCard = (c, mine) => CharCard.html(c, { mine, grip: mine && arranging });
  const art = CharCard.art;

  // Only your own characters here: everyone's are on the Party page.
  function renderRoster() {
    const chars = charsOf(myId());
    $('roster-sub').textContent = Party.loggedIn
      ? 'Your characters. They show up in every party you\'re in, so you only update them here.'
      : 'Only in this browser. Make a login (on the right) to keep them safe and use parties.';
    $('roster').innerHTML = `
      <section class="player-block is-me ${arranging ? 'is-arranging' : ''}">
        <header class="player-head">
          <h2>My characters</h2>
          <div class="head-tools"><span>${chars.length} character${chars.length === 1 ? '' : 's'}</span>${Site.reorderButtons(arranging, chars.length)}</div>
        </header>
        ${chars.length
          ? `<div class="char-grid arr-row">${chars.map((c) => charCard(c, true)).join('')}</div>`
          : '<p class="empty">No characters yet. Type a character name above and press <b>+</b>.</p>'}
      </section>`;
  }

  function renderRegion() {
    document.querySelectorAll('[data-region]').forEach((b) => b.classList.toggle('is-active', b.dataset.region === region));
  }

  function renderTools() {
    $('tools').innerHTML = Site.TOOLS.filter((t) => t.id !== 'roster').map((t) => `
      <a class="tool-link" href="${t.href}"><strong>${esc(t.label)} →</strong><span>${esc(t.desc)}</span></a>`).join('');
  }

  function render() {
    renderRoster();
  }

  // ------------------------------------------------------------ adding by name

  async function addByName(e) {
    e.preventDefault();
    const name = $('add-name').value.trim();
    if (!name) return $('add-name').focus();
    const existing = Object.entries(doc.characters).find(([, c]) => c.owner === myId() && c.name.toLowerCase() === name.toLowerCase());
    if (existing) { Site.toast(`${existing[1].name} is already in your roster`); return openCharDialog(existing[0]); }
    setAddStatus(window.LOOKUP_URL ? `Looking up ${name} in the ${region.toUpperCase()} rankings…` : '');
    try {
      const found = await lookup(name, region);
      setAddStatus('');
      openCharDialog(null, { ...found, note: `Found ${found.name} in the rankings. Fill in CP or HEXA converted, and the symbols if you like.` });
    } catch (err) {
      setAddStatus('');
      openCharDialog(null, { name, region, note: err.message });
    }
    $('add-name').value = '';
  }

  function setAddStatus(text) {
    $('add-status').textContent = text;
    $('add-status').hidden = !text;
  }

  async function refreshChar(id) {
    const c = doc.characters[id];
    if (!c) return;
    Site.toast(`Updating ${c.name}…`);
    try {
      const found = await lookup(c.name, c.region || region);
      Party.update({
        [`characters/${id}/level`]: found.level,
        [`characters/${id}/cls`]: found.cls || c.cls || '',
        [`characters/${id}/img`]: found.image || null,
        [`characters/${id}/world`]: found.worldID ?? null,
        [`characters/${id}/lookedUpAt`]: Date.now(),
      }).catch((err) => Site.toast(err.message));
      Site.toast(`${found.name} updated: Lv ${found.level}`);
    } catch (err) { Site.toast(err.message); }
  }

  // ------------------------------------------------------------ character dialog

  function fillClassSelect() {
    const list = classes();
    const cats = [...new Set(list.map((c) => c.category || 'Other'))]
      .sort((a, b) => (CATEGORY_ORDER.indexOf(a) + 1 || 99) - (CATEGORY_ORDER.indexOf(b) + 1 || 99));
    $('char-class').innerHTML = '<option value="">Choose a class…</option>' + cats.map((cat) => `
      <optgroup label="${esc(cat)}">
        ${list.filter((c) => (c.category || 'Other') === cat).sort((a, b) => a.name.localeCompare(b.name))
          .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
      </optgroup>`).join('');
  }

  function buildSymbolFields() {
    $('sym-fields').innerHTML = Site.SYMBOLS.map((s) => `
      <fieldset class="sym-group">
        <legend>${esc(s.label)} <span class="muted">(max ${s.max})</span>
          <button type="button" class="link-btn" data-max="${s.key}">All ${s.max}</button></legend>
        <div class="sym-row">
          ${s.names.map((n, i) => `
            <label class="sym"><span title="${esc(n)}">${esc(n)}</span>
              <input type="number" min="0" max="${s.max}" inputmode="numeric" data-sym="${s.key}" data-i="${i}" placeholder="0"></label>`).join('')}
        </div>
      </fieldset>`).join('');
  }

  function readSymbols() {
    const sym = {};
    for (const s of Site.SYMBOLS) {
      sym[s.key] = s.names.map((n, i) => {
        const v = parseInt(document.querySelector(`[data-sym="${s.key}"][data-i="${i}"]`).value, 10);
        return Number.isFinite(v) ? Math.max(0, Math.min(s.max, v)) : 0;
      });
    }
    return sym;
  }

  function readBonus() {
    const n = (id) => Math.max(0, Math.round(parseFloat($(id).value) || 0));
    const bonus = { arc: n('char-bonus-arc'), sac: n('char-bonus-sac') };
    return bonus.arc || bonus.sac ? bonus : null;
  }

  function updateSymbolTotals() {
    const t = Site.symbolTotals(readSymbols(), readBonus());
    $('sym-totals').textContent = `ARC ${t.ARC} · SAC ${t.SAC}`;
  }

  function setArt(img, clsId) {
    const cls = Site.classInfo(clsId);
    $('char-art').innerHTML = art({ img }, cls).replace(' loading="lazy"', '');
  }

  // prefill: lookup result or { name, region, note } for a new character
  function openCharDialog(id, prefill) {
    editingId = id;
    const c = id ? doc.characters[id] : null;
    lookedUp = prefill && prefill.image !== undefined ? prefill : null;
    const src = c || {
      name: prefill ? prefill.name : '', region: prefill ? prefill.region : region,
      cls: prefill ? prefill.cls : '', level: prefill ? prefill.level : '', img: prefill ? prefill.image : '',
    };
    $('char-dialog-title').textContent = c ? `Edit ${c.name}` : 'Add character';
    $('char-name').value = src.name || '';
    $('char-region').value = src.region || region;
    $('char-class').value = src.cls || '';
    $('char-level').value = src.level || '';
    $('char-cp').value = c && c.cp ? c.cp : '';
    $('char-conv').value = c && c.conv ? c.conv : '';
    $('char-bonus-arc').value = c && c.bonus && c.bonus.arc ? c.bonus.arc : '';
    $('char-bonus-sac').value = c && c.bonus && c.bonus.sac ? c.bonus.sac : '';
    for (const s of Site.SYMBOLS) {
      s.names.forEach((n, i) => {
        const v = c && c.sym && c.sym[s.key] ? c.sym[s.key][i] : 0;
        document.querySelector(`[data-sym="${s.key}"][data-i="${i}"]`).value = v || '';
      });
    }
    updateSymbolTotals();
    setArt(src.img, src.cls);
    $('char-note').textContent = prefill && prefill.note ? prefill.note : '';
    $('char-note').hidden = !(prefill && prefill.note);
    $('char-error').hidden = true;
    $('char-delete').hidden = !c;
    $('char-dialog').showModal();
    (c || lookedUp ? $('char-cp') : $('char-name')).focus();
  }

  function saveChar(e) {
    e.preventDefault();
    const name = $('char-name').value.trim();
    const level = parseInt($('char-level').value, 10);
    const cp = parseFloat($('char-cp').value);
    const conv = parseFloat($('char-conv').value);
    if (!name) return showCharError('Fill in the character name.');
    if (!(cp > 0) && !(conv > 0)) return showCharError('Fill in combat power or HEXA converted (at least one).');
    const id = editingId || Site.uid('c');
    const before = editingId ? doc.characters[editingId] : null;
    Party.update({
      [`characters/${id}`]: {
        owner: before ? before.owner : myId(),
        order: before && Number.isFinite(before.order) ? before.order : null,
        name,
        region: $('char-region').value,
        cls: $('char-class').value || '',
        level: Number.isFinite(level) ? level : null,
        cp: cp > 0 ? Math.round(cp * 10) / 10 : null,
        conv: conv > 0 ? conv : null,
        sym: readSymbols(),
        bonus: readBonus(),
        img: lookedUp ? lookedUp.image || null : before ? before.img || null : null,
        world: lookedUp ? lookedUp.worldID ?? null : before ? before.world ?? null : null,
        lookedUpAt: lookedUp ? Date.now() : before ? before.lookedUpAt || null : null,
        updatedAt: Date.now(),
      },
    }).catch((err) => Site.toast(err.message));
    $('char-dialog').close();
  }

  function showCharError(msg) {
    $('char-error').textContent = msg;
    $('char-error').hidden = false;
  }

  function deleteChar() {
    const c = doc.characters[editingId];
    if (!c || !confirm(`Delete ${c.name}? It's also taken out of any boss groups.`)) return;
    const updates = { [`characters/${editingId}`]: null, [`planner/chars/${editingId}`]: null, [`tasks/chars/${editingId}`]: null };
    for (const [gid, g] of Object.entries(doc.schedule.groups)) {
      const members = g.members || [];
      if (members.includes(`c:${editingId}`)) updates[`schedule/groups/${gid}/members`] = members.filter((m) => m !== `c:${editingId}`);
    }
    Party.update(updates).catch((err) => Site.toast(err.message));
    $('char-dialog').close();
  }

  // ------------------------------------------------------------ boot

  function bind() {
    $('add-bar').addEventListener('submit', addByName);
    document.querySelectorAll('[data-region]').forEach((b) => b.addEventListener('click', () => {
      region = b.dataset.region;
      Site.writeJSON(REGION_KEY, region);
      renderRegion();
    }));
    $('roster').addEventListener('click', (e) => {
      const arrange = e.target.closest('[data-arrange]');
      if (arrange) {
        const a = arrange.dataset.arrange;
        if (a === 'reset' && confirm('Put your characters back in combat power order?')) {
          Party.update(Site.orderUpdates(charsOf(myId()).map((c) => c.id), null)).catch((err) => Site.toast(err.message));
        }
        if (a !== 'reset') { arranging = a === 'start'; renderRoster(); }
        return;
      }
      const edit = e.target.closest('[data-edit]');
      if (edit) return openCharDialog(edit.dataset.edit);
      const refresh = e.target.closest('[data-refresh]');
      if (refresh) refreshChar(refresh.dataset.refresh);
    });
    // Reorder: your order is shared by the Characters page, Boss Planner and Dailies.
    Arrange.attach($('roster'), {
      block: '.player-block', rows: '.char-grid', items: '.char-card',
      onDrop: (rows) => Party.update(Site.orderUpdates(charsOf(myId()).map((c) => c.id), rows[0])).catch((err) => Site.toast(err.message)),
    });
    $('char-form').addEventListener('submit', saveChar);
    $('char-delete').addEventListener('click', deleteChar);
    $('char-class').addEventListener('change', () => { if (!$('char-art').querySelector('.char-avatar')) setArt('', $('char-class').value); });
    $('sym-fields').addEventListener('input', updateSymbolTotals);
    for (const id of ['char-bonus-arc', 'char-bonus-sac']) $(id).addEventListener('input', updateSymbolTotals);
    $('sym-fields').addEventListener('click', (e) => {
      const b = e.target.closest('[data-max]');
      if (!b) return;
      const s = Site.SYMBOLS.find((x) => x.key === b.dataset.max);
      document.querySelectorAll(`[data-sym="${s.key}"]`).forEach((inp) => { inp.value = s.max; });
      updateSymbolTotals();
    });
    document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]') || e.target === d) d.close();
    }));
  }

  fillClassSelect();
  buildSymbolFields();
  renderTools();
  renderRegion();
  bind();
  // Invite links from before the Party page (index.html?join=CODE) go there now.
  const joinCode = new URLSearchParams(location.search).get('join');
  if (joinCode) location.replace(`party.html?join=${encodeURIComponent(joinCode)}`);
  else {
    Party.subscribe((d) => { doc = d; if (!Arrange.dragging) render(); });
    Party.start();
  }
})();
