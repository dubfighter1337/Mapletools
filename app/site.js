// Shared by every page: the site menu and small helpers. Add a tool to TOOLS to put it in the menu
// (and on the Characters page).
window.Site = (function () {
  'use strict';

  const TOOLS = [
    { id: 'roster', href: 'index.html', label: 'Characters', short: 'Chars', desc: 'Your characters, your login and your devices.' },
    { id: 'party', href: 'party.html', label: 'Party', desc: 'Your parties and everyone\'s characters in them.' },
    { id: 'hexa', href: 'hexa.html', label: 'HEXA Planner', short: 'HEXA', desc: 'Click your 6th job nodes up and see what to level next.' },
    { id: 'bosses', href: 'bosses.html', label: 'Boss Schedule', short: 'Schedule', desc: 'Weekly and monthly boss groups, ticked off live with your party.' },
    { id: 'planner', href: 'planner.html', label: 'Boss Planner', short: 'Planner', desc: 'Each character\'s weekly bosses, crystals and mesos. Ticks itself from the schedule.' },
    { id: 'dailies', href: 'dailies.html', label: 'Dailies', desc: 'Daily and weekly tasks per character: symbols, Monster Park, Ursus, daily bosses, guild.' },
    { id: 'bossinfo', href: 'bossinfo.html', label: 'Boss Info', short: 'Info', desc: 'Every boss at a glance: level, HP, Force needed, crystal, and its drops.' },
    { id: 'event', href: 'event.html', label: 'Event', desc: 'The current event\'s checklist, ticked off per player.' },
  ];
  const SESSION_KEY = 'mapletools-login';

  // Pages link their files as app/x.js?v=<stamp> (set by tools/bump-version.ps1), so after an update a
  // browser can't pair the new page with an old cached file. asset() gives later-loaded files the same stamp.
  const VERSION = document.currentScript ? new URL(document.currentScript.src).searchParams.get('v') : null;
  const asset = (path) => (VERSION ? `${path}?v=${VERSION}` : path);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try {
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage unavailable */ }
  }

  // While logged in: { key, account, name (login name, null before a PIN is set), party (the code being
  // looked at), partyName, parties: [{ code, name }] }. Logged out: null. Kept up to date by Party.
  const session = () => readJSON(SESSION_KEY, null);
  const setSession = (s) => writeJSON(SESSION_KEY, s);

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Could not load ${src}`));
      document.head.appendChild(s);
    });
  }

  let toastTimer = null;
  function toast(message) {
    let el = $('site-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'site-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  // Text field with a styled suggestion list, used instead of <datalist> (whose popup can't be styled).
  // items: strings, or { value, hint } to show a muted note on the right. Picking one fires 'input'.
  function combo(input, items) {
    const all = items.map((it) => (typeof it === 'string' ? { value: it } : it));
    const wrap = document.createElement('div');
    const toggle = document.createElement('button');
    const list = document.createElement('ul');
    wrap.className = 'combo';
    toggle.type = 'button';
    toggle.className = 'combo-toggle';
    toggle.tabIndex = -1;
    toggle.setAttribute('aria-label', 'Show suggestions');
    list.className = 'combo-list';
    list.id = `${input.id}-list`;
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    input.replaceWith(wrap);
    wrap.append(input, toggle, list);
    input.autocomplete = 'off';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');

    let shown = [];
    let active = -1;
    let picking = false;

    function open(showAll) {
      const text = input.value.trim().toLowerCase();
      const words = showAll || all.some((it) => it.value.toLowerCase() === text) ? [] : text.split(/\s+/).filter(Boolean);
      shown = all.filter((it) => words.every((w) => it.value.toLowerCase().includes(w)));
      if (!shown.length) return close();
      list.innerHTML = shown.map((it, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}">${esc(it.value)}${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</li>`).join('');
      list.hidden = false;
      list.scrollTop = 0;
      place();
      input.setAttribute('aria-expanded', 'true');
      setActive(shown.findIndex((it) => it.value.toLowerCase() === text));
    }

    // The list is position: fixed so a dialog's scroll area can't cut it off; it opens upwards when
    // there's more room above the field than below.
    function place() {
      const r = input.getBoundingClientRect();
      const below = innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 160 && above > below;
      list.style.left = `${r.left}px`;
      list.style.width = `${r.width}px`;
      list.style.maxHeight = `${Math.min(260, up ? above : below)}px`;
      list.style.top = up ? '' : `${r.bottom + 4}px`;
      list.style.bottom = up ? `${innerHeight - r.top + 4}px` : '';
    }

    function close() {
      list.hidden = true;
      active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function setActive(i) {
      active = i;
      [...list.children].forEach((li, n) => li.classList.toggle('is-active', n === i));
      const li = list.children[i];
      if (!li) return input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-activedescendant', li.id);
      if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
    }

    function pick(i) {
      input.value = shown[i].value;
      close();
      picking = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      picking = false;
    }

    input.addEventListener('input', () => { if (!picking) open(false); });
    input.addEventListener('click', () => { if (list.hidden) open(false); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) return open(false);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActive(active < 0 ? (step > 0 ? 0 : shown.length - 1) : (active + step + shown.length) % shown.length);
      } else if (e.key === 'Enter' && !list.hidden && active >= 0) {
        e.preventDefault();
        pick(active);
      } else if (e.key === 'Escape' && !list.hidden) {
        e.preventDefault(); // keep the dialog open, only close the list
        e.stopPropagation();
        close();
      }
    });
    // mousedown would move focus away from the input (and close the list) before the click lands.
    toggle.addEventListener('mousedown', (e) => e.preventDefault());
    toggle.addEventListener('click', () => {
      if (list.hidden) { input.focus(); open(true); } else close();
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());
    const follow = (e) => { if (!list.hidden && e.target !== list) place(); };
    addEventListener('scroll', follow, true);
    addEventListener('resize', follow);
    list.addEventListener('mouseover', (e) => {
      const li = e.target.closest('li');
      if (li) setActive(Number(li.dataset.i));
    });
    list.addEventListener('click', (e) => {
      const li = e.target.closest('li');
      if (li) pick(Number(li.dataset.i));
    });
    return { open, close };
  }

  // Party codes are shown as ABCDE-FGHJK; stored without the dash.
  const formatCode = (code) => (code && code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code || '');

  // "160m" / "1.25b": combat power is entered in millions.
  function formatCp(cp) {
    const n = Number(cp);
    if (!n) return '';
    return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 2).replace(/\.?0+$/, '')}b` : `${Math.round(n)}m`;
  }

  // Mesos, short: 762.1m, 5.23b, 81k.
  function formatMeso(n) {
    n = Number(n) || 0;
    const trim = (s) => s.replace(/\.0+$|(\.\d*?)0+$/, '$1');
    if (n >= 1e9) return `${trim((n / 1e9).toFixed(2))}b`;
    if (n >= 1e6) return `${trim((n / 1e6).toFixed(1))}m`;
    if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
    return String(Math.round(n));
  }

  function classInfo(id) {
    const list = (window.MapleData && MapleData.classList) || [];
    return list.find((c) => c.id === id) || null;
  }

  const formatNumber = (n) => (Number(n) ? Math.round(Number(n)).toLocaleString('en-US') : '');

  // Symbols per character: arrays of levels in the order of `names`. Power per symbol level from
  // the MapleStory wiki: Arcane starts at 30 (+10 per level, max 20); Sacred and Grand Sacred start at
  // 10 (+10 per level, max 11). Grand Sacred power counts toward Sacred Power (SAC).
  const SYMBOLS = [
    { key: 'arc', label: 'Arcane', stat: 'ARC', max: 20, power: (l) => (l > 0 ? 20 + 10 * l : 0),
      names: ['Vanishing Journey', 'Chu Chu Island', 'Lachelein', 'Arcana', 'Morass', 'Esfera'] },
    { key: 'sac', label: 'Sacred', stat: 'SAC', max: 11, power: (l) => 10 * l,
      names: ['Cernium', 'Arcus', 'Odium', 'Shangri-La', 'Arteria', 'Carcion'] },
    { key: 'gsac', label: 'Grand Sacred', stat: 'SAC', max: 11, power: (l) => 10 * l,
      names: ['Tallahart', 'Geardock'] },
  ];

  // bonus: { arc, sac } typed in by hand on top of the symbols (skills, titles, or instead of each symbol).
  function symbolTotals(sym, bonus) {
    const totals = { ARC: Number(bonus && bonus.arc) || 0, SAC: Number(bonus && bonus.sac) || 0 };
    for (const s of SYMBOLS) {
      ((sym && sym[s.key]) || []).forEach((lvl) => { totals[s.stat] += s.power(Number(lvl) || 0); });
    }
    return totals;
  }
  const force = (c) => symbolTotals(c && c.sym, c && c.bonus); // a character's ARC and SAC

  // Character order on every page: the owner's own order (Reorder) first, otherwise strongest first by
  // combat power, then HEXA converted, level and name. Characters added after a reorder go at the end.
  function byCharOrder(a, b) {
    const oa = Number.isFinite(a.order) ? a.order : Infinity;
    const ob = Number.isFinite(b.order) ? b.order : Infinity;
    return (oa - ob) || (Number(b.cp) || 0) - (Number(a.cp) || 0) || (Number(b.conv) || 0) - (Number(a.conv) || 0)
      || (Number(b.level) || 0) - (Number(a.level) || 0) || String(a.name).localeCompare(String(b.name));
  }

  // The Reorder button of your own block of characters, or Reset / Done while reordering (data-arrange).
  const reorderButtons = (on, count) => (count < 2 ? '' : on
    ? '<span class="arrange-note">Drag your cards</span><button class="btn ghost small" data-arrange="reset">Reset to CP order</button><button class="btn primary small" data-arrange="done">Done</button>'
    : '<button class="btn ghost small" data-arrange="start">Reorder</button>');

  // Updates that save a player's new character order, or clear it (keys null: back to CP order).
  // ids: all their characters in the current order; keys: the cards that were on screen, in their new order.
  // Characters a filter hid keep their places.
  function orderUpdates(ids, keys) {
    if (!keys) return Object.fromEntries(ids.map((id) => [`characters/${id}/order`, null]));
    const shown = new Set(keys);
    let i = 0;
    const merged = ids.map((id) => (shown.has(id) ? keys[i++] : id));
    return Object.fromEntries(merged.map((id, n) => [`characters/${id}/order`, n]));
  }

  // Combat power if known, otherwise the HEXA converted number.
  function powerLabel(c) {
    if (Number(c.cp)) return formatCp(c.cp);
    if (Number(c.conv)) return `${formatNumber(c.conv)} conv.`;
    return '';
  }

  // Nexon's ranking job names -> our class ids (most match the class name directly).
  const JOB_ALIASES = {
    'bow master': 'bowmaster', 'blade master': 'dual_blade', 'cannon master': 'cannoneer',
    'arch mage (f/p)': 'arch_mage_fire_poison', 'arch mage (i/l)': 'arch_mage_ice_lightning',
  };
  function classFromJob(job) {
    const key = String(job || '').trim().toLowerCase();
    if (JOB_ALIASES[key]) return JOB_ALIASES[key];
    const list = (window.MapleData && MapleData.classList) || [];
    const hit = list.find((c) => c.name.toLowerCase() === key);
    return hit ? hit.id : '';
  }

  // World ids seen in Nexon's rankings (others just show the region).
  const WORLDS = { 30: 'Luna', 45: 'Kronos', 46: 'Solis', 70: 'Hyperion' };
  const worldName = (id) => WORLDS[id] || '';

  // The chip on the right: "Log in", or the party you're looking at with a menu to switch to another one.
  function partyChip(s) {
    if (!s) return `<a class="party-chip" href="index.html?login=1" title="Log in to use parties"><span class="dot" id="party-dot"></span><span class="chip-label">Log in</span></a>`;
    const list = s.parties || [];
    if (!list.length) return `<a class="party-chip" href="party.html" title="You're not in a party"><span class="dot" id="party-dot"></span><span class="chip-label">No party</span></a>`;
    return `
      <div class="party-switch">
        <button type="button" class="party-chip" id="party-chip" aria-haspopup="true" aria-expanded="false" title="Switch party">
          <span class="dot" id="party-dot"></span><span class="chip-label">${esc(s.partyName || 'Party')}</span><span class="chip-caret" aria-hidden="true">▾</span>
        </button>
        <div class="party-menu" id="party-menu" hidden>
          ${list.map((p) => `<button type="button" class="party-menu-item ${p.code === s.party ? 'is-current' : ''}" data-switch="${esc(p.code)}">${esc(p.name)}</button>`).join('')}
          <a class="party-menu-item more" href="party.html">Manage parties →</a>
        </div>
      </div>`;
  }

  function bindPartyChip(el) {
    const chip = el.querySelector('#party-chip');
    if (!chip) return;
    const menu = el.querySelector('#party-menu');
    const show = (on) => { menu.hidden = !on; chip.setAttribute('aria-expanded', String(on)); };
    chip.addEventListener('click', (e) => { e.stopPropagation(); show(menu.hidden); });
    document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) show(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-switch]');
      if (!b) return;
      const s = session();
      const p = (s.parties || []).find((x) => x.code === b.dataset.switch);
      if (p && p.code !== s.party) { setSession({ ...s, party: p.code, partyName: p.name }); location.reload(); } else show(false);
    });
  }

  function renderNav() {
    const el = $('sitenav');
    if (!el) return;
    const page = el.dataset.page;
    el.innerHTML = `
      <a class="site-brand" href="index.html"><span class="brand-mark" aria-hidden="true"><img class="brand-shroom" src="${asset('app/mushroom.png')}" alt=""><span>◆</span></span><span>MapleTools</span></a>
      <nav class="site-links" aria-label="Tools">
        ${TOOLS.map((t) => `<a href="${t.href}" class="${t.id === page ? 'is-active' : ''}">${t.short
          ? `<span class="l-full">${esc(t.label)}</span><span class="l-short">${esc(t.short)}</span>` : esc(t.label)}</a>`).join('')}
      </nav>
      ${partyChip(session())}`;
    bindPartyChip(el);

    // A menu too wide for the screen scrolls: show the open tool, and fade the edges that have more.
    const links = el.querySelector('.site-links');
    const active = links.querySelector('.is-active');
    const edges = () => {
      links.classList.toggle('more-left', links.scrollLeft > 2);
      links.classList.toggle('more-right', links.scrollLeft + links.clientWidth < links.scrollWidth - 2);
    };
    const past = active ? active.getBoundingClientRect().right - links.getBoundingClientRect().right : 0;
    if (past > 0) links.scrollLeft += past;
    edges();
    links.addEventListener('scroll', edges, { passive: true });
    window.addEventListener('resize', edges);
  }

  // A notice at the top of the page (html; null removes it).
  function banner(html) {
    let el = $('site-banner');
    const page = document.querySelector('main.page');
    if (!html) { if (el) el.remove(); return; }
    if (!page) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'site-banner';
      el.className = 'site-banner';
      el.setAttribute('role', 'status');
      page.prepend(el);
    }
    el.innerHTML = html;
  }

  // 'live' | 'offline' | 'connecting' | 'local'
  function setPartyStatus(status) {
    const dot = $('party-dot');
    if (!dot) return;
    dot.className = `dot ${status === 'live' ? 'is-live' : status === 'offline' || status === 'error' ? 'is-off' : ''}`;
  }

  document.addEventListener('DOMContentLoaded', renderNav);

  return {
    TOOLS, $, esc, asset, readJSON, writeJSON, session, setSession, uid, loadScript, toast, combo, formatCode, formatCp,
    formatNumber, formatMeso, classInfo, SYMBOLS, symbolTotals, force, byCharOrder, reorderButtons, orderUpdates, powerLabel, classFromJob, worldName, renderNav, setPartyStatus, banner,
  };
})();
