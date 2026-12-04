// Admin page (admin.html, not in the menu): every party and every login. Sign in with Google; the
// database only lets accounts listed under admins/<Google user id> = true read or change it all
// (database.rules.json). Opening the page also tidies up: empty parties, and parties with one person in
// them for 10 days, are deleted (players see a warning on their last 3 days).
(function () {
  'use strict';

  const { $, esc } = Site;
  const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const DAY = 24 * 60 * 60 * 1000;

  let db = null;
  let user = null;
  let data = { parties: {}, accounts: {}, logins: {} };
  let tab = 'parties';
  let query = '';
  let tidyNotes = [];

  const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
  const day = (t) => (t ? new Date(t).toLocaleDateString() : '—');
  const accountName = (id) => (((data.accounts[id] || {}).profile || {}).name) || 'Someone';
  const charCount = (id) => Object.keys((data.accounts[id] || {}).characters || {}).length;
  const loginsOf = (id) => Object.entries(data.logins).filter(([, r]) => r && r.account === id);
  const partiesOf = (id) => Object.entries(data.parties).filter(([, p]) => p && ((p.members || {})[id] || (p.players || {})[id]));
  const homes = () => Object.fromEntries(Object.entries(data.accounts).map(([id, a]) => [id, (a || {}).home]));
  // One update for several actions: a path that's deleted wins over changes inside it (Firebase refuses both).
  function write(u) {
    const gone = Object.keys(u).filter((k) => u[k] === null);
    for (const k of Object.keys(u)) if (gone.some((g) => k.startsWith(`${g}/`))) delete u[k];
    return db.ref().update(u);
  }

  // People in a party: members with a login, then players from before logins.
  function peopleIn(p) {
    const list = Object.entries(p.members || {}).map(([id, m]) => ({ id, name: accountName(id), chars: charCount(id), joinedAt: m.joinedAt }));
    for (const [pid, pl] of Object.entries(p.players || {})) {
      if ((p.members || {})[pid]) continue;
      list.push({ id: pid, name: pl.name || 'Someone', legacy: true, joinedAt: pl.joinedAt,
        chars: Object.values(p.characters || {}).filter((c) => c.owner === pid).length });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  // ------------------------------------------------------------ signing in

  async function boot() {
    if (!window.FIREBASE_CONFIG) return show('<p>Firebase isn\'t set up in app/config.js.</p>');
    try {
      if (!window.firebase) await Site.loadScript(`${SDK}firebase-app-compat.js`);
      if (!firebase.auth) await Site.loadScript(`${SDK}firebase-auth-compat.js`);
      if (!firebase.database) await Site.loadScript(`${SDK}firebase-database-compat.js`);
    } catch (e) { return show('<p class="form-error">Couldn\'t load Firebase. Check your connection and reload.</p>'); }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    firebase.auth().onAuthStateChanged(async (u) => {
      user = u;
      $('admin-tools').hidden = true;
      if (!u) return signInScreen();
      let ok = false;
      try { ok = (await db.ref(`admins/${u.uid}`).get()).val() === true; } catch (e) { /* not allowed: not an admin */ }
      if (!ok) return notAdminScreen();
      $('admin-tools').hidden = false;
      await loadAll(true);
    });
  }

  function show(html) { $('admin-body').innerHTML = html; }

  function signInScreen(error) {
    show(`
      <section class="card admin-gate">
        <h2>Sign in</h2>
        <p class="muted">The admin page is only for the site's admins. Sign in with your Google account.</p>
        ${error ? `<p class="form-error">${esc(error)}</p>` : ''}
        <div class="btn-row"><button type="button" class="btn primary" id="admin-google">Sign in with Google</button></div>
      </section>`);
    $('admin-google').onclick = signIn;
  }

  const AUTH_ERRORS = {
    'auth/unauthorized-domain': `Firebase doesn't allow sign-in from ${location.hostname} yet: add it in the Firebase console under Authentication → Settings → Authorized domains.`,
    'auth/operation-not-allowed': 'Google sign-in is off: turn it on in the Firebase console under Authentication → Sign-in method → Google.',
    'auth/configuration-not-found': 'Authentication isn\'t set up yet: in the Firebase console, open Authentication, press Get started and turn on Google.',
  };

  async function signIn() {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      await firebase.auth().signInWithPopup(provider);
    } catch (e) {
      if (e.code === 'auth/popup-blocked') return firebase.auth().signInWithRedirect(provider);
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      signInScreen(AUTH_ERRORS[e.code] || e.message);
    }
  }

  function notAdminScreen() {
    show(`
      <section class="card admin-gate">
        <h2>Not an admin (yet)</h2>
        <p>You're signed in as <b>${esc(user.email || user.displayName || 'this account')}</b>, but it isn't on the admin list.</p>
        <p class="small">To make it an admin: Firebase console → Realtime Database → Data. Add a key <code>admins</code> at the top,
          and under it a key with your Google user id below, value <code>true</code>. Then reload this page.</p>
        <div class="device-link"><input type="text" readonly value="${esc(user.uid)}" aria-label="Your Google user id" id="admin-uid">
          <button type="button" class="btn small" id="admin-copy-uid">Copy id</button></div>
        <div class="btn-row"><button type="button" class="btn ghost" id="admin-out2">Sign out</button></div>
      </section>`);
    $('admin-copy-uid').onclick = () => navigator.clipboard.writeText(user.uid).then(() => Site.toast('Id copied'));
    $('admin-out2').onclick = () => firebase.auth().signOut();
  }

  // ------------------------------------------------------------ data

  async function loadAll(withTidy) {
    show('<p class="muted">Loading…</p>');
    try {
      const [p, a, l] = await Promise.all(['parties', 'accounts', 'logins'].map((k) => db.ref(k).get()));
      data = { parties: p.val() || {}, accounts: a.val() || {}, logins: l.val() || {} };
      if (withTidy) {
        const changed = await tidy();
        if (changed) return loadAll(false);
      }
      render();
    } catch (e) {
      console.error(e);
      show(`<p class="form-error">Couldn't load: ${esc(e.message)}. Are the database rules from database.rules.json published?</p>`);
    }
  }

  // The automatic clean-up: broken and empty parties go, a party with one person in it for SOLO_DAYS goes,
  // and logins stop listing parties that are gone or that they're no longer in.
  async function tidy() {
    const u = {};
    const notes = [];
    const now = Date.now();
    const gone = new Set();
    for (const [code, p] of Object.entries(data.parties)) {
      const name = p && p.meta ? p.meta.name : code;
      const n = Party.headcount(p);
      if (!p || !p.meta || n === 0) { gone.add(code); notes.push(`${name}: nobody in it`); continue; }
      if (n === 1 && !p.meta.soloSince) u[`parties/${code}/meta/soloSince`] = now;
      else if (n === 1 && now - p.meta.soloSince >= Party.SOLO_DAYS * DAY) { gone.add(code); notes.push(`${name}: one person for ${Party.SOLO_DAYS} days`); }
      else if (n >= 2 && p.meta.soloSince) u[`parties/${code}/meta/soloSince`] = null;
    }
    // Players from before logins keep their characters; one person left keeps the boss groups.
    for (const code of gone) Object.assign(u, Party.dissolveUpdates(code, data.parties[code], homes()));
    for (const [key, r] of Object.entries(data.logins)) {
      for (const code of Object.keys((r && r.parties) || {})) {
        const p = data.parties[code];
        if (gone.has(code) || !p || !((p.members || {})[r.account] || (p.players || {})[r.account])) u[`logins/${key}/parties/${code}`] = null;
      }
    }
    tidyNotes = notes;
    if (Object.keys(u).length) await write(u);
    return Object.keys(u).length > 0;
  }

  // ------------------------------------------------------------ render

  const matches = (...texts) => !query || texts.some((t) => String(t || '').toLowerCase().includes(query));

  function render() {
    const parties = Object.entries(data.parties).filter(([, p]) => p && p.meta);
    const people = Object.keys(data.accounts);
    const chars = people.reduce((n, id) => n + charCount(id), 0)
      + parties.reduce((n, [, p]) => n + Object.keys(p.characters || {}).length, 0);
    const oldPlayers = parties.reduce((n, [, p]) => n + Object.keys(p.players || {}).length, 0);
    const noPin = people.filter((id) => !loginsOf(id).some(([, r]) => r.name)).length;
    show(`
      ${tidyNotes.length ? `<div class="site-banner">Cleaned up ${plural(tidyNotes.length, 'party', 'parties')}: ${tidyNotes.map(esc).join('; ')}.</div>` : ''}
      <section class="stat-row">
        <div class="stat"><span>Parties</span><b>${parties.length}</b></div>
        <div class="stat"><span>People with a login</span><b>${people.length}</b></div>
        <div class="stat"><span>Not logged in since logins</span><b>${oldPlayers}</b></div>
        <div class="stat"><span>No PIN yet</span><b>${noPin}</b></div>
        <div class="stat"><span>Characters</span><b>${chars}</b></div>
      </section>
      <div class="seg admin-tabs" role="tablist">
        <button type="button" data-tab="parties" class="${tab === 'parties' ? 'is-active' : ''}">Parties</button>
        <button type="button" data-tab="people" class="${tab === 'people' ? 'is-active' : ''}">People</button>
      </div>
      <div class="admin-list">${tab === 'parties' ? partiesHtml(parties) : peopleHtml(people)}</div>`);
  }

  function partiesHtml(parties) {
    const rows = parties
      .filter(([code, p]) => matches(p.meta.name, code, ...peopleIn(p).map((x) => x.name)))
      .sort((a, b) => a[1].meta.name.localeCompare(b[1].meta.name))
      .map(([code, p]) => {
        const people = peopleIn(p);
        const days = Party.soloDaysLeft(p);
        const leader = p.meta.leader;
        return `
          <article class="admin-row">
            <header>
              <div><h3>${esc(p.meta.name)}</h3>
                <span class="muted small"><code>${esc(Site.formatCode(code))}</code> · made ${esc(day(p.meta.createdAt))} ·
                  ${plural(Object.keys((p.schedule || {}).groups || {}).length, 'boss group')}</span></div>
              <div class="admin-actions">
                <button type="button" class="btn small" data-act="rename-party" data-code="${esc(code)}">Rename</button>
                <button type="button" class="btn small danger" data-act="delete-party" data-code="${esc(code)}">Delete</button>
              </div>
            </header>
            ${days !== null ? `<p class="admin-warn">One person in it: deleted in ${days < 1 ? 'less than a day' : plural(Math.ceil(days), 'day')} unless someone joins.</p>` : ''}
            <ul class="admin-chips">
              ${people.map((x) => `<li class="${x.legacy ? 'is-old' : ''}" title="${x.legacy ? 'Hasn\'t opened MapleTools since logins came' : `Joined ${esc(day(x.joinedAt))}`}">
                ${esc(x.name)}${x.id === leader ? ' <span class="pp-tag">leader</span>' : ''} <span class="muted">${x.chars}</span>
                <button type="button" class="chip-x" data-act="remove-member" data-code="${esc(code)}" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.name)} from ${esc(p.meta.name)}">×</button></li>`).join('')}
            </ul>
          </article>`;
      }).join('');
    return rows || '<p class="muted">No parties.</p>';
  }

  function peopleHtml(people) {
    const rows = people
      .map((id) => ({ id, name: accountName(id), logins: loginsOf(id), parties: partiesOf(id) }))
      .filter((x) => matches(x.name, x.id, ...x.logins.map(([, r]) => r.name), ...x.parties.map(([, p]) => p.meta && p.meta.name)))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((x) => {
        const names = [...new Set(x.logins.map(([, r]) => r.name).filter(Boolean))];
        const a = data.accounts[x.id] || {};
        return `
          <article class="admin-row">
            <header>
              <div><h3>${esc(x.name)}</h3>
                <span class="muted small">${names.length ? `Logs in as <b>${names.map(esc).join(', ')}</b>` : '<span class="admin-warn-text">No PIN yet</span>'}
                  · ${plural(x.logins.length, 'device login')} · since ${esc(day((a.profile || {}).createdAt))}</span></div>
              <div class="admin-actions">
                <button type="button" class="btn small" data-act="rename-person" data-id="${esc(x.id)}">Rename</button>
                <button type="button" class="btn small" data-act="reset-pin" data-id="${esc(x.id)}">Reset PIN</button>
                <button type="button" class="btn small danger" data-act="delete-person" data-id="${esc(x.id)}">Delete</button>
              </div>
            </header>
            <p class="small">${plural(charCount(x.id), 'character')}${charCount(x.id) ? `: ${Object.values(a.characters || {}).map((c) => esc(c.name)).join(', ')}` : ''}</p>
            <p class="small muted">${x.parties.length ? `In ${x.parties.map(([, p]) => `<b>${esc(p.meta ? p.meta.name : '?')}</b>`).join(', ')}` : 'Not in a party'}</p>
          </article>`;
      }).join('');
    return rows || '<p class="muted">Nobody yet.</p>';
  }

  // ------------------------------------------------------------ actions

  // Login records that list a party get its new name, or lose it.
  function loginPartyUpdates(code, name) {
    const u = {};
    for (const [key, r] of Object.entries(data.logins)) if (r && (r.parties || {})[code]) u[`logins/${key}/parties/${code}${name ? '/name' : ''}`] = name || null;
    return u;
  }

  function removeUpdates(code, id) {
    const p = data.parties[code];
    const u = Party.removalUpdates(code, p, id, Object.keys((data.accounts[id] || {}).characters || {}));
    for (const [key] of loginsOf(id)) u[`logins/${key}/parties/${code}`] = null;
    if (u[`parties/${code}`] === null) Object.assign(u, loginPartyUpdates(code, null));
    return u;
  }

  function dialog(html, onSubmit) {
    $('admin-form').innerHTML = html;
    $('admin-form').onsubmit = (e) => { e.preventDefault(); onSubmit(); };
    $('admin-dialog').showModal();
  }

  function resetPin(id) {
    const current = loginsOf(id).map(([, r]) => r.name).find(Boolean) || accountName(id);
    dialog(`
      <h2>Reset ${esc(accountName(id))}'s PIN</h2>
      <p class="small">They're logged out everywhere and log in with this name and PIN. Tell them both.</p>
      <div class="fields">
        <label class="field span-2"><span>Login name</span><input id="ad-name" type="text" maxlength="20" required value="${esc(current)}"></label>
        <label class="field span-2"><span>New PIN</span><input id="ad-pin" type="text" minlength="4" maxlength="32" required autocomplete="off"></label>
      </div>
      <p class="form-error" id="ad-error" hidden></p>
      <div class="dialog-actions"><span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn primary">Reset PIN</button></div>`, async () => {
      const name = $('ad-name').value.trim();
      const pin = $('ad-pin').value.trim();
      try {
        if (!name || pin.length < 4) throw new Error('Fill in a name and a PIN of at least 4 characters.');
        const key = await Party.loginKey(name, pin);
        const there = data.logins[key];
        if (there && there.account !== id) throw new Error('Someone else already uses that name and PIN. Pick another PIN.');
        const parties = {};
        const old = loginsOf(id);
        for (const [, r] of old) Object.assign(parties, r.parties || {});
        const u = { [`logins/${key}`]: { account: id, name: name.slice(0, 20), createdAt: Date.now(), parties } };
        for (const [k] of old) if (k !== key) u[`logins/${k}`] = null;
        await write(u);
        $('admin-dialog').close();
        alert(`Done. ${accountName(id)} logs in with name "${name}" and PIN "${pin}".`);
        loadAll(false);
      } catch (err) { $('ad-error').textContent = err.message; $('ad-error').hidden = false; }
    });
    $('ad-pin').focus();
  }

  async function act(b) {
    const { act: a, code, id } = b.dataset;
    const p = code ? data.parties[code] : null;
    try {
      if (a === 'rename-party') {
        const name = prompt('Party name:', p.meta.name);
        if (!name || !name.trim()) return;
        await write({ [`parties/${code}/meta/name`]: name.trim().slice(0, 30), ...loginPartyUpdates(code, name.trim().slice(0, 30)) });
      } else if (a === 'delete-party') {
        if (!confirm(`Delete ${p.meta.name} for everyone? Its boss schedule is gone for good; everyone keeps their characters.`)) return;
        await write({ ...Party.dissolveUpdates(code, p, homes()), ...loginPartyUpdates(code, null) });
      } else if (a === 'remove-member') {
        const who = peopleIn(p).find((x) => x.id === id);
        if (!confirm(`Remove ${who ? who.name : 'them'} from ${p.meta.name}? Their characters leave with them.`)) return;
        await write(removeUpdates(code, id));
      } else if (a === 'rename-person') {
        const name = prompt('Name (how parties see them):', accountName(id));
        if (!name || !name.trim()) return;
        await write({ [`accounts/${id}/profile/name`]: name.trim().slice(0, 20) });
      } else if (a === 'reset-pin') {
        return resetPin(id);
      } else if (a === 'delete-person') {
        if (!confirm(`Delete ${accountName(id)}'s login and all ${plural(charCount(id), 'character')}? They're taken out of every party. This can't be undone.`)) return;
        const u = {};
        for (const [c] of partiesOf(id)) Object.assign(u, removeUpdates(c, id));
        for (const [key] of loginsOf(id)) u[`logins/${key}`] = null;
        u[`accounts/${id}`] = null;
        await write(u);
      } else return;
      Site.toast('Done');
      loadAll(false);
    } catch (err) { Site.toast(err.message || String(err)); }
  }

  // ------------------------------------------------------------ boot

  $('admin-body').addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { tab = t.dataset.tab; return render(); }
    const b = e.target.closest('[data-act]');
    if (b) act(b);
  });
  $('admin-search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
  $('admin-refresh').addEventListener('click', () => { tidyNotes = []; loadAll(true); });
  $('admin-signout').addEventListener('click', () => firebase.auth().signOut());
  $('admin-dialog').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === $('admin-dialog')) $('admin-dialog').close();
  });
  boot();
})();
