// The Characters page's side cards:
//  - "You": log in with a name + PIN (or make a login), change your name or PIN, log out.
//  - "Your devices": a QR code / link that logs your phone or another PC in as you, and a backup of your
//    characters with their Boss Planner and Dailies picks as one piece of text.
// The HEXA Planner keeps its own levels per device and isn't part of this.
(function () {
  'use strict';

  const { $, esc } = Site;
  const QR_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  // Backup text: "MT1." + base64url of deflated JSON ("MT0." when the browser can't compress).
  const BACKUP = /^MT([01])\.([A-Za-z0-9_-]+)$/;
  const STATUS_TEXT = {
    live: 'Live: changes sync instantly',
    connecting: 'Connecting…',
    offline: 'Offline: reconnecting, changes will sync when back',
    error: 'Can\'t reach MapleTools right now',
  };

  let doc = null;

  const me = () => Party.me();
  const myName = () => (Party.loggedIn ? ((doc.players[me()] || {}).name || 'you') : 'you');
  const myCharIds = () => Object.keys(doc.characters).filter((id) => doc.characters[id].owner === me());
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function renderAccount() {
    const el = $('account');
    if (!Party.loggedIn) {
      const ready = Party.configured();
      el.innerHTML = `
        <h2 class="card-title">Your login</h2>
        <p class="small">Log in to keep your characters safe, have them on your phone too, and join parties.</p>
        <div class="btn-row">
          <button class="btn primary" data-acc="login" ${ready ? '' : 'disabled'}>Log in</button>
          <button class="btn" data-acc="signup" ${ready ? '' : 'disabled'}>Make a login</button>
        </div>
        ${ready ? '' : '<p class="note">Logins aren\'t switched on for this site yet.</p>'}`;
      return;
    }
    const s = Site.session();
    const n = Party.parties.length;
    el.innerHTML = `
      <h2 class="card-title">You</h2>
      <h3 class="party-name">${esc(myName())} <button class="link-btn" data-acc="rename">Change name</button></h3>
      ${s.name
        ? `<p class="small">You log in as <b>${esc(s.name)}</b> with your PIN. <button class="link-btn" data-acc="pin">Change PIN</button></p>`
        : `<div class="pin-nag">
             <p class="small"><b>Pick a name and PIN.</b> Without them you can't log back in when this browser forgets you
               (cleared cookies, a new phone).</p>
             <button class="btn primary small" data-acc="pin">Set name and PIN</button>
           </div>`}
      <p class="status-line"><span class="dot ${Party.status === 'live' ? 'is-live' : Party.status === 'offline' || Party.status === 'error' ? 'is-off' : ''}"></span>${STATUS_TEXT[Party.status] || ''}</p>
      <p class="small">${n ? `In ${plural(n, 'party').replace('partys', 'parties')}. <a href="party.html">Party page →</a>` : 'Not in a party yet. <a href="party.html">Create or join one →</a>'}</p>
      <div class="btn-row"><button class="btn ghost small" data-acc="logout">Log out</button></div>`;
  }

  function renderDevices() {
    const n = myCharIds().length;
    $('devices').innerHTML = `
      <h2 class="card-title">Your devices</h2>
      ${Party.loggedIn
        ? `<p class="small">On your phone or another PC, log in with your name and PIN, or scan this code to log in as
             <b>${esc(myName())}</b> right away.</p>
           <div class="btn-row"><button class="btn primary small" data-dev="qr">Show QR code</button>
             <button class="btn small" data-dev="copy-link">Copy login link</button></div>`
        : '<p class="small muted">Make a login to have your characters on your phone too.</p>'}
      <h2 class="card-title" style="margin-top:14px">Backup</h2>
      <p class="small muted">Your ${plural(n, 'character')} with their bosses and dailies, as one piece of text to keep or paste elsewhere.</p>
      <div class="btn-row"><button class="btn small" data-dev="export" ${n ? '' : 'disabled'}>Copy backup</button>
        <button class="btn small" data-dev="import">Restore backup</button></div>`;
  }

  function render() {
    renderAccount();
    renderDevices();
  }

  // ------------------------------------------------------------ dialog helpers

  function dialog(html, onSubmit) {
    $('device-form').innerHTML = html;
    $('device-form').onsubmit = (e) => { e.preventDefault(); if (onSubmit) onSubmit(); };
    if (!$('device-dialog').open) $('device-dialog').showModal();
  }
  const close = () => $('device-dialog').close();
  const actions = (submit, cancel = 'Cancel') => `
    <p class="form-error" id="dev-error" hidden></p>
    <div class="dialog-actions"><span class="spacer"></span>
      ${cancel ? `<button type="button" class="btn ghost" data-close>${cancel}</button>` : ''}
      ${submit ? `<button type="submit" class="btn primary" id="dev-submit">${submit}</button>` : ''}</div>`;
  function fail(err) {
    if ($('dev-submit')) $('dev-submit').disabled = false;
    $('dev-error').textContent = err.message || String(err);
    $('dev-error').hidden = false;
  }
  const busy = () => { $('dev-submit').disabled = true; $('dev-error').hidden = true; };
  async function copy(text, label) {
    try { await navigator.clipboard.writeText(text); Site.toast(`${label} copied`); return true; }
    catch (e) { return false; }
  }

  const nameField = (value = '', hint = 'Your name') => `
    <label class="field span-2"><span>${hint}</span>
      <input id="lg-name" type="text" maxlength="20" required autocomplete="username" value="${esc(value)}" placeholder="e.g. your main character's name"></label>`;
  const pinField = (label, autocomplete) => `
    <label class="field span-2"><span>${label}</span>
      <input id="lg-pin" type="password" minlength="4" maxlength="32" required autocomplete="${autocomplete}" placeholder="At least 4 numbers or letters"></label>`;
  const bringBox = (text) => {
    const n = Party.localCount();
    return n ? `<label class="check"><input id="lg-bring" type="checkbox" checked> ${text.replace('#', plural(n, 'character'))}</label>` : '';
  };
  const bring = () => !!($('lg-bring') && $('lg-bring').checked);
  // After logging in: back to a party invite that was opened while logged out (app/partypage.js).
  const afterLogin = () => {
    const pending = Site.readJSON('mapletools-join', null);
    location.href = pending && pending.code ? `party.html?join=${encodeURIComponent(pending.code)}` : 'index.html';
  };

  // ------------------------------------------------------------ logging in

  function openLogin() {
    dialog(`
      <h2>Log in</h2>
      <div class="fields">${nameField()}${pinField('PIN', 'current-password')}</div>
      ${bringBox('Also add the # that are only in this browser')}
      <p class="small muted">New here? <button type="button" class="link-btn" data-acc="signup">Make a login</button></p>
      ${actions('Log in')}`, async () => {
      busy();
      try {
        await Party.login($('lg-name').value, $('lg-pin').value, bring());
        afterLogin();
      } catch (err) { fail(err); }
    });
    $('lg-name').focus();
  }

  function openSignup() {
    dialog(`
      <h2>Make a login</h2>
      <p class="small">Pick a name and a PIN. With those you log in on any device, and you can join parties.
        Your main character's name works well as the name.</p>
      <div class="fields">${nameField()}${pinField('PIN', 'new-password')}</div>
      ${bringBox('Bring my # (and boss groups) from this browser')}
      <p class="note">Anyone who knows your name and PIN can log in as you, so don't use a real password here.</p>
      ${actions('Make login')}`, async () => {
      busy();
      try {
        await Party.signup($('lg-name').value, $('lg-pin').value, bring());
        afterLogin();
      } catch (err) { fail(err); }
    });
    $('lg-name').focus();
  }

  function openPin() {
    const s = Site.session();
    dialog(`
      <h2>${s.name ? 'Change your PIN' : 'Pick a name and PIN'}</h2>
      <p class="small">You'll use these to log in on other devices${s.name ? '' : ', or here when this browser forgets you'}.
        ${s.name ? 'Other devices that are logged in now will have to log in again with the new PIN.' : ''}</p>
      <div class="fields">${nameField(s.name || myName(), 'Login name')}${pinField(s.name ? 'New PIN' : 'PIN', 'new-password')}</div>
      <p class="note">Anyone who knows your name and PIN can log in as you, so don't use a real password here.</p>
      ${actions('Save')}`, async () => {
      busy();
      try {
        await Party.setPin($('lg-name').value, $('lg-pin').value);
        Site.toast('Saved. Log in with this name and PIN on other devices.');
        setTimeout(() => location.reload(), 900);
      } catch (err) { fail(err); }
    });
    $('lg-pin').focus();
  }

  function rename() {
    const name = prompt('Your name (how your party sees you):', myName() === 'you' ? '' : myName());
    if (name && name.trim()) Party.update({ [`players/${me()}/name`]: name.trim().slice(0, 20) }).catch((err) => Site.toast(err.message));
  }

  function logout() {
    if (!confirm('Log out in this browser? Your characters stay in your login: log in again with your name and PIN.')) return;
    Party.logout();
    location.href = 'index.html';
  }

  // Opened from a login link (?login=<key>).
  function linkLogin(key) {
    history.replaceState(null, '', location.pathname);
    const s = Site.session();
    if (s && s.key === key) return Site.toast('You\'re already logged in here');
    if (!Party.configured()) return;
    dialog(`
      <h2>Log in on this device?</h2>
      <p class="small">This link logs this browser in as you, with your characters and parties.</p>
      ${s ? '<p class="note">This browser is logged in as someone else now and will switch.</p>' : ''}
      ${s ? '' : bringBox('Also add the # that are only in this browser')}
      ${actions('Log in', 'Not now')}`, async () => {
      busy();
      try {
        await Party.loginWithKey(key, !s && bring());
        afterLogin();
      } catch (err) { fail(err); }
    });
  }

  // An old "use this device as you" link from before logins (?device=<party code>.<player id>).
  function oldDeviceLink(param) {
    history.replaceState(null, '', location.pathname);
    if (Party.loggedIn) return Site.toast('That\'s an old device link. Log in with your name and PIN instead.');
    const [code, pid] = String(param).split('.');
    if (!code || !pid) return;
    Party.useLegacyDevice(code, decodeURIComponent(pid));
    location.href = 'index.html';
  }

  // ------------------------------------------------------------ QR code / login link

  async function showQr() {
    const link = Party.loginLink;
    dialog(`
      <h2>Log in on your phone</h2>
      <p class="small">Scan this with your phone's camera. It opens MapleTools logged in as <b>${esc(myName())}</b>.</p>
      <div class="qr-box" id="qr-box"><span class="muted small">Making the code…</span></div>
      <div class="device-link"><input type="text" readonly value="${esc(link)}" aria-label="Login link">
        <button type="button" class="btn small" id="qr-copy">Copy link</button></div>
      <p class="note">Anyone with this code can use MapleTools as you, so only use it on your own devices.</p>
      ${actions('', 'Done')}`);
    $('qr-copy').onclick = () => copy(link, 'Link');
    try {
      if (!window.qrcode) await Site.loadScript(QR_LIB);
      const qr = window.qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      $('qr-box').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'QR code for your login link' });
    } catch (e) {
      $('qr-box').innerHTML = '<span class="muted small">The QR code couldn\'t load. Use Copy link and open it on your phone instead.</span>';
    }
  }

  // ------------------------------------------------------------ backup

  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromBase64Url(text) {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  }
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  async function encode(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    if (!window.CompressionStream) return `MT0.${toBase64Url(bytes)}`;
    return `MT1.${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))}`;
  }
  async function decode(text) {
    const m = BACKUP.exec(String(text).replace(/\s+/g, ''));
    if (!m) throw new Error('That doesn\'t look like a MapleTools backup. It starts with "MT1."');
    let bytes = fromBase64Url(m[2]);
    if (m[1] === '1') {
      if (!window.DecompressionStream) throw new Error('This browser is too old to read this backup.');
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    }
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || data.v !== 1 || typeof data.characters !== 'object') throw new Error('This backup is damaged or from a newer MapleTools.');
    return data;
  }

  // Your characters, their Boss Planner and Dailies data, your custom tasks (and ones they use), presets
  // and your Event ticks.
  function backupData() {
    const ids = myCharIds();
    const pick = (obj) => Object.fromEntries(ids.filter((id) => obj[id]).map((id) => [id, obj[id]]));
    const used = new Set(ids.flatMap((id) => Object.keys((doc.tasks.chars[id] || {}).sel || {})));
    const own = (obj, keep) => Object.fromEntries(Object.entries(obj).filter(([id, x]) => x.owner === me() || (keep && keep(id)))
      .map(([id, { owner, ...x }]) => [id, x]));
    return {
      v: 1, at: Date.now(), player: myName() === 'you' ? '' : myName(),
      characters: Object.fromEntries(ids.map((id) => { const { owner, ...c } = doc.characters[id]; return [id, c]; })),
      planner: pick(doc.planner.chars),
      tasks: pick(doc.tasks.chars),
      custom: own(doc.tasks.custom, (id) => used.has(id)),
      presets: { planner: own(doc.planner.presets), tasks: own(doc.tasks.presets) },
      events: Object.fromEntries(Object.entries(doc.events).filter(([, byPlayer]) => byPlayer[me()]).map(([eid, byPlayer]) => [eid, byPlayer[me()]])),
    };
  }

  async function exportBackup() {
    const data = backupData();
    const text = await encode(data);
    const n = Object.keys(data.characters).length;
    const copied = await copy(text, 'Backup');
    dialog(`
      <h2>Your backup</h2>
      <p class="small">${copied ? 'Copied. ' : ''}${plural(n, 'character')} with their bosses and dailies${
        Object.keys(data.custom).length ? ', your custom tasks' : ''}${Object.keys(data.events).length ? ', your Event ticks' : ''}. Keep it somewhere safe, or paste it in
        <b>Restore backup</b> on another device or in another login.</p>
      <textarea class="backup-text" readonly rows="5" aria-label="Backup text">${esc(text)}</textarea>
      <div class="dialog-actions"><button type="button" class="btn ghost" id="backup-copy">Copy again</button>
        <span class="spacer"></span><button type="button" class="btn primary" data-close>Done</button></div>`);
    $('backup-copy').onclick = () => copy(text, 'Backup');
    $('device-form').querySelector('textarea').addEventListener('focus', (e) => e.target.select());
  }

  function importBackup() {
    let data = null;
    dialog(`
      <h2>Restore a backup</h2>
      <p class="small">Paste a backup (it starts with "MT1."). Its characters become yours ${Party.loggedIn ? 'in your login' : 'in this browser'}.</p>
      <textarea id="restore-text" class="backup-text" rows="5" placeholder="MT1...." aria-label="Backup text"></textarea>
      <div id="restore-preview"></div>
      ${actions('Read backup')}`, async () => {
      try {
        if (!data) {
          data = await decode($('restore-text').value);
          return preview(data);
        }
        restore(data);
        close();
      } catch (err) { data = null; fail(err); }
    });
    $('restore-text').addEventListener('input', () => { data = null; $('restore-preview').innerHTML = ''; $('dev-submit').textContent = 'Read backup'; });
    $('restore-text').focus();
  }

  // A backup character replaces your character with the same id, or else the same name; otherwise it's added.
  function targetId(oldId, c) {
    const cur = doc.characters[oldId];
    if (cur && cur.owner === me()) return oldId;
    const sameName = myCharIds().find((id) => doc.characters[id].name.toLowerCase() === String(c.name).toLowerCase());
    if (sameName) return sameName;
    return cur ? Site.uid('c') : oldId;
  }

  function preview(data) {
    const rows = Object.entries(data.characters).map(([oldId, c]) => {
      const id = targetId(oldId, c);
      const cls = Site.classInfo(c.cls);
      const replaces = doc.characters[id] && doc.characters[id].owner === me();
      return `<li><span>${esc(c.name)} <span class="muted">${esc([c.level ? `Lv ${c.level}` : '', cls ? cls.name : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="muted">${replaces ? 'replaces yours' : 'new'}</span></li>`;
    }).join('');
    const custom = Object.keys(data.custom || {}).filter((id) => !doc.tasks.custom[id]).length;
    $('restore-preview').innerHTML = `
      <p class="small">From ${esc(data.player || 'a backup')}, ${esc(new Date(data.at).toLocaleString())}:</p>
      <ul class="member-list restore-list">${rows || '<li>No characters in this backup.</li>'}</ul>
      ${custom ? `<p class="small muted">Plus ${plural(custom, 'custom task')}.</p>` : ''}`;
    $('dev-submit').textContent = 'Restore';
  }

  function restore(data) {
    const updates = {};
    for (const [oldId, c] of Object.entries(data.characters)) {
      const id = targetId(oldId, c);
      updates[`characters/${id}`] = { ...c, owner: me(), updatedAt: Date.now() };
      if ((data.planner || {})[oldId]) updates[`planner/chars/${id}`] = data.planner[oldId];
      if ((data.tasks || {})[oldId]) updates[`tasks/chars/${id}`] = data.tasks[oldId];
    }
    for (const [id, t] of Object.entries(data.custom || {})) if (!doc.tasks.custom[id]) updates[`tasks/custom/${id}`] = { ...t, owner: me() };
    const presets = data.presets || {};
    for (const [id, p] of Object.entries(presets.planner || {})) if (!doc.planner.presets[id]) updates[`planner/presets/${id}`] = { ...p, owner: me() };
    for (const [id, p] of Object.entries(presets.tasks || {})) if (!doc.tasks.presets[id]) updates[`tasks/presets/${id}`] = { ...p, owner: me() };
    for (const [eid, ticks] of Object.entries(data.events || {})) {
      for (const [tid, at] of Object.entries(ticks)) updates[`events/${eid}/${me()}/${tid}`] = at;
    }
    Party.update(updates)
      .then(() => Site.toast(`Restored ${plural(Object.keys(data.characters).length, 'character')}`))
      .catch((err) => Site.toast(err.message));
  }

  // ------------------------------------------------------------ boot

  const ACTIONS = { login: openLogin, signup: openSignup, pin: openPin, rename, logout };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-acc]');
    if (a && ACTIONS[a.dataset.acc]) { e.preventDefault(); ACTIONS[a.dataset.acc](); }
  });
  $('devices').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dev]');
    if (!b) return;
    const action = b.dataset.dev;
    if (action === 'qr') showQr();
    else if (action === 'copy-link') copy(Party.loginLink, 'Login link');
    else if (action === 'export') exportBackup();
    else if (action === 'import') importBackup();
  });
  $('device-dialog').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === $('device-dialog')) close();
  });

  const params = new URLSearchParams(location.search);
  if (params.get('device')) oldDeviceLink(params.get('device'));
  let started = false;
  Party.subscribe((d) => {
    doc = d;
    render();
    if (started || !Party.loaded) return;
    started = true;
    const login = params.get('login');
    if (login && login !== '1') linkLogin(login);
    else if (login === '1' || params.get('signup')) {
      history.replaceState(null, '', location.pathname);
      if (!Party.loggedIn) (login === '1' ? openLogin : openSignup)();
    }
  });
})();
