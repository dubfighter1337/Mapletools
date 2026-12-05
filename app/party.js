// Your data and your party's.
// Logged out: everything is kept in this browser (localStorage), as one player ("local").
// Logged in: your characters live in your account, and you can be in several parties. Pages see one
// combined doc: you plus the members of the party you're looking at (Site.session().party).
//
// Firebase layout (rules: database.rules.json; ids and codes are the secrets, nothing can be listed):
//   logins/<key>     { account, name (login name, null until a PIN is set), createdAt,
//                      parties: { <code>: { name, joinedAt } } }      only you know your key, so only you see your parties
//                    key = "k" + SHA-256 of name + PIN, or a random login code ("r...") before a PIN is set
//   accounts/<id>    { profile: { name, createdAt }, characters: { <charId>: {...} }, planner: { <charId>: {...} },
//                      tasks: { <charId>: {...} }, events: { <eventId>: { <taskId>: tickedAt } },
//                      home: { schedule, planner: { presets }, tasks: { custom, presets } } }   home = while in no party
//   parties/<code>   { meta: { name, createdAt, leader, soloSince }, members: { <accountId>: { joinedAt } },
//                      schedule, planner: { presets }, tasks: { custom, presets },
//                      players, characters, planner.chars, tasks.chars, events: players from before logins,
//                      moved into their own account the first time they open the site }
//
// The doc pages get (same shape logged in or out):
//   meta:       { name, createdAt, leader, soloSince }
//   players:    { <playerId>: { name, joinedAt } }          logged in: playerId = account id
//   characters: { <charId>: { owner: playerId, name, cls, level, cp, updatedAt } }   cp = combat power in millions
//   schedule:   { groups: { <groupId>: { title, reset, done, doneAt, members: ["c:<charId>" | "n:<guest name>"], createdAt } },
//                 resets: { daily, weekly, monthly },    start of the period each reset was last applied for
//                 layout: { <reset>: [groupId | "_" (empty spot) | "|" (next row), ...] } }   Arrange mode
//   planner:    { chars: { <charId>: { sel: { <bossId>: { mode, party } }, done: { <bossId>: tickedAt }, hidden } },
//                 presets: { <presetId>: { name, owner, sel } } }
//   tasks:      { chars: { <charId>: { sel: { <taskId>: true }, done: { <taskId>: tickedAt | { n, at } }, hidden } },
//                 custom: { <taskId>: { name, reset, owner } }, presets: { <presetId>: { name, owner, sel } } }
//   events:     { <eventId>: { <playerId>: { <taskId>: tickedAt } } }   Event page ticks, per player (the page is down since 2026-12-05; the ticks stay)
// Party.update() takes paths in this shape and writes each one where it lives (your account, a party
// mate's account, or the party).
window.Party = (function () {
  'use strict';

  const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const LOCAL_KEY = 'mapletools-local';
  const LEGACY_KEY = 'mapletools-party';   // before logins: { code, name, playerId }
  const NOTICE_KEY = 'mapletools-notice';  // a message for the next page load
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const LOCAL_PLAYER = 'local';
  const DAY = 24 * 60 * 60 * 1000;
  const SOLO_DAYS = 10;   // a party with one person in it is deleted after this many days...
  const WARN_DAYS = 3;    // ...with a warning on the last ones

  let doc = null;
  let loaded = false;       // true once real data is in (not just the empty placeholder)
  let status = 'local';     // local | connecting | live | offline | error
  let db = null;
  const listeners = [];

  let rec;                  // logins/<key> (undefined until loaded)
  let party;                // parties/<code> of the party being looked at (null: none, undefined: loading)
  let partyCode = null;
  const accounts = {};      // account id -> its data (undefined while loading)
  const watching = {};      // path -> ref with a value listener
  const tidied = new Set(); // parties whose solo timer was checked this page load

  const configured = () => !!(window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.databaseURL);
  const session = () => Site.session();
  const me = () => (session() ? session().account : LOCAL_PLAYER);

  function normalize(v, fallbackName) {
    const d = v || {};
    const s = d.schedule || {};
    const p = d.planner || {};
    const t = d.tasks || {};
    return {
      meta: d.meta || { name: fallbackName || '' },
      players: d.players || {},
      characters: d.characters || {},
      schedule: { groups: s.groups || {}, resets: s.resets || {}, layout: s.layout || {} },
      planner: { chars: p.chars || {}, presets: p.presets || {} },
      tasks: { chars: t.chars || {}, custom: t.custom || {}, presets: t.presets || {} },
      events: d.events || {},
    };
  }

  // Applies Firebase-style multi-path updates ({ "a/b": value, "c": null }) to a plain object.
  function applyUpdates(target, updates) {
    for (const [path, value] of Object.entries(updates)) {
      const keys = path.split('/');
      let o = target;
      for (const k of keys.slice(0, -1)) {
        if (typeof o[k] !== 'object' || o[k] === null) o[k] = {};
        o = o[k];
      }
      const last = keys[keys.length - 1];
      if (value === null) delete o[last]; else o[last] = JSON.parse(JSON.stringify(value));
    }
  }

  function localDoc() {
    const d = normalize(Site.readJSON(LOCAL_KEY, null), 'My characters');
    if (!d.players[LOCAL_PLAYER]) d.players[LOCAL_PLAYER] = { name: 'Me' };
    return d;
  }

  function emit() {
    Site.setPartyStatus(status);
    listeners.forEach((cb) => cb(doc, status));
  }

  async function firebaseDb() {
    if (!configured()) throw new Error('Party sync is not set up yet.');
    if (!window.firebase || !firebase.database) {
      await Site.loadScript(`${SDK}firebase-app-compat.js`);
      await Site.loadScript(`${SDK}firebase-database-compat.js`);
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    return db;
  }

  const read = async (path) => (await (await firebaseDb()).ref(path).get()).val();
  const write = async (updates) => (await firebaseDb()).ref().update(updates);

  function watch(path, cb) {
    if (watching[path]) return;
    const ref = db.ref(path);
    watching[path] = ref;
    ref.on('value', (s) => cb(s.val()), (err) => { console.warn(path, err); cb(null, err); });
  }
  function unwatch(path) {
    if (!watching[path]) return;
    watching[path].off();
    delete watching[path];
  }

  // A message to show on the next page (after a reload or a redirect).
  const noticeLater = (text) => Site.writeJSON(NOTICE_KEY, text);
  function showNotice() {
    const text = Site.readJSON(NOTICE_KEY, null);
    if (!text) return;
    Site.writeJSON(NOTICE_KEY, null);
    setTimeout(() => Site.toast(text), 300);
  }

  // ------------------------------------------------------------ ids and keys

  function randomString(n, alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789') {
    const bytes = crypto.getRandomValues(new Uint8Array(n));
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  const randomCode = () => randomString(10, CODE_ALPHABET);
  const cleanCode = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const newAccountId = () => `a${randomString(19)}`;
  const randomLoginKey = () => `r${randomString(31)}`;
  const normName = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

  // The login key for a name + PIN. Anyone who knows both can log in, so it's as safe as the PIN.
  async function loginKey(name, pin) {
    const text = `mapletools|${normName(name)}|${String(pin || '').trim()}`;
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    return `k${Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 39)}`;
  }

  // ------------------------------------------------------------ party size and the solo timer

  // People in a party: logged-in members plus players from before logins who haven't been back yet.
  const headcount = (p) => Object.keys((p && p.members) || {}).length + Object.keys((p && p.players) || {}).length;

  // Days until a one-person party is deleted (null: it has more people, or no timer yet).
  function soloDaysLeft(p) {
    if (!p || !p.meta || headcount(p) !== 1 || !p.meta.soloSince) return null;
    return Math.max(0, SOLO_DAYS - (Date.now() - p.meta.soloSince) / DAY);
  }
  const soloWarning = (p) => { const d = soloDaysLeft(p); return d !== null && d <= WARN_DAYS; };

  // ------------------------------------------------------------ the combined doc

  const memberIds = () => Object.keys((party && party.members) || {});
  const legacyIds = () => new Set(Object.keys((party && party.players) || {}).filter((pid) => !(party.members || {})[pid]));

  function compose() {
    const mine = accounts[me()] || {};
    const shared = party || mine.home || {};
    const d = normalize({
      meta: party ? party.meta : { name: 'My characters' },
      schedule: shared.schedule,
      planner: { presets: (shared.planner || {}).presets },
      tasks: { custom: (shared.tasks || {}).custom, presets: (shared.tasks || {}).presets },
    });
    if (party) {
      // Players from before logins: their data is still in the party.
      for (const pid of legacyIds()) d.players[pid] = { ...party.players[pid], legacy: true };
      Object.assign(d.characters, party.characters || {});
      Object.assign(d.planner.chars, (party.planner || {}).chars || {});
      Object.assign(d.tasks.chars, (party.tasks || {}).chars || {});
      for (const [eid, byPlayer] of Object.entries(party.events || {})) d.events[eid] = { ...byPlayer };
    }
    const ids = party ? memberIds() : [];
    if (!ids.includes(me())) ids.push(me());
    for (const id of ids) {
      const a = accounts[id] || {};
      d.players[id] = { name: (a.profile || {}).name || 'Someone', joinedAt: party && party.members && party.members[id] ? party.members[id].joinedAt : null };
      for (const [cid, c] of Object.entries(a.characters || {})) d.characters[cid] = { ...c, owner: id };
      Object.assign(d.planner.chars, a.planner || {});
      Object.assign(d.tasks.chars, a.tasks || {});
      for (const [eid, ticks] of Object.entries(a.events || {})) (d.events[eid] = d.events[eid] || {})[id] = ticks;
    }
    return d;
  }

  function recompose() {
    if (rec === undefined || accounts[me()] === undefined || party === undefined) return;
    if (party && memberIds().some((id) => accounts[id] === undefined)) return;
    doc = compose();
    loaded = true;
    emit();
    warn();
  }

  // On every page but the Party page (which has its own): the last days before a solo party is deleted.
  function warn() {
    const nav = Site.$('sitenav');
    if (nav && nav.dataset.page === 'party') return;
    if (!party || !soloWarning(party)) { Site.banner(null); return; }
    const days = soloDaysLeft(party);
    Site.banner(`Only you are in <b>${Site.esc(party.meta.name)}</b>, so it will be deleted in
      ${days < 1 ? 'less than a day' : `${Math.ceil(days)} day${Math.ceil(days) === 1 ? '' : 's'}`} unless someone joins.
      Your characters stay yours. <a href="party.html">Invite someone →</a>`);
  }

  // Doc paths -> where they're stored.
  function route(updates) {
    const out = {};
    const base = partyCode ? `parties/${partyCode}` : `accounts/${me()}/home`;
    const legacy = legacyIds();
    const added = {};   // owners of characters created in this same update
    for (const [path, v] of Object.entries(updates)) {
      const m = /^characters\/([^/]+)$/.exec(path);
      if (m && v && v.owner) added[m[1]] = v.owner;
    }
    const ownerOf = (cid) => added[cid] || (doc && doc.characters[cid] ? doc.characters[cid].owner : me());
    const join = (...parts) => parts.filter((x) => x !== '' && x !== undefined).join('/');
    for (const [path, v] of Object.entries(updates)) {
      const k = path.split('/');
      if (k[0] === 'characters' && k[1]) {
        const o = ownerOf(k[1]);
        if (legacy.has(o)) { out[`${base}/${path}`] = v; continue; }
        let value = v;
        if (k.length === 2 && v) { value = { ...v }; delete value.owner; }
        out[join('accounts', o, 'characters', ...k.slice(1))] = value;
      } else if ((k[0] === 'planner' || k[0] === 'tasks') && k[1] === 'chars' && k[2]) {
        const o = ownerOf(k[2]);
        if (legacy.has(o)) out[`${base}/${path}`] = v;
        else out[join('accounts', o, k[0], ...k.slice(2))] = v;
      } else if (k[0] === 'events' && k[1] && k[2]) {
        if (legacy.has(k[2])) out[`${base}/${path}`] = v;
        else out[join('accounts', k[2], 'events', k[1], ...k.slice(3))] = v;
      } else if (k[0] === 'players' && k[1]) {
        if (legacy.has(k[1])) out[`${base}/${path}`] = v;
        else if (k[2] === 'name') out[`accounts/${k[1]}/profile/name`] = v;
      } else {
        out[`${base}/${path}`] = v;
      }
    }
    return out;
  }

  // ------------------------------------------------------------ live data

  async function start() {
    showNotice();
    const legacy = Site.readJSON(LEGACY_KEY, null);
    if (!session() && !legacy) {
      status = 'local';
      doc = localDoc();
      loaded = true;
      emit();
      window.addEventListener('storage', (e) => { if (e.key === LOCAL_KEY) { doc = localDoc(); emit(); } });
      return;
    }
    doc = normalize(null, (session() && session().partyName) || '');
    if (!configured()) { status = 'error'; emit(); return; }
    status = 'connecting';
    emit();
    try {
      await firebaseDb();
      if (!session() && legacy) {
        await moveLegacyPlayer(legacy);
        if (!session()) return start();   // the old party is gone: carry on logged out
        showNotice();
      }
      db.ref('.info/connected').on('value', (s) => { if (status !== 'error') { status = s.val() ? 'live' : 'offline'; emit(); } });
      const s = session();
      const failed = () => { status = 'error'; emit(); };
      // (After a PIN change the old key reads as empty: by then this page uses the new one.)
      watch(`logins/${s.key}`, (v, err) => { if (err) failed(); else if (session() && session().key === s.key) onLogin(v); });
      watch(`accounts/${s.account}`, (v, err) => { if (err) failed(); accounts[s.account] = v || {}; recompose(); });
    } catch (e) {
      console.error(e);
      status = 'error';
      emit();
    }
  }

  function onLogin(v) {
    const s = session();
    if (!v || !v.account) {
      // Deleted by the admin, or the PIN was changed on another device.
      Site.setSession(null);
      noticeLater('You were logged out: your login was changed or removed. Log in again with your name and PIN.');
      location.href = 'index.html';
      return;
    }
    rec = v;
    const list = Object.entries(rec.parties || {}).map(([code, p]) => ({ code, name: p.name || 'Party' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    let current = s.party && (rec.parties || {})[s.party] ? s.party : (list[0] || {}).code || null;
    const changed = JSON.stringify(list) !== JSON.stringify(s.parties || []) || current !== s.party || rec.name !== s.name;
    if (changed) {
      const cur = list.find((p) => p.code === current);
      Site.setSession({ ...s, name: rec.name || null, party: current, partyName: cur ? cur.name : null, parties: list });
      Site.renderNav();
    }
    showParty(current);
    recompose();
  }

  function showParty(code) {
    if (code === partyCode && party !== undefined) return;
    if (partyCode) unwatch(`parties/${partyCode}`);
    for (const path of Object.keys(watching)) {
      if (path.startsWith('accounts/') && path !== `accounts/${me()}`) { unwatch(path); delete accounts[path.slice(9)]; }
    }
    partyCode = code;
    if (!code) { party = null; return; }
    party = undefined;
    watch(`parties/${code}`, (v, err) => { if (code === partyCode && !err) onParty(code, v); });
  }

  function onParty(code, v) {
    if (!v || !v.meta) return dropParty(code, `${partyName(code)} was deleted.`);
    if (!(v.members || {})[me()] && !(v.players || {})[me()]) return dropParty(code, `You're no longer in ${v.meta.name || partyName(code)}.`);
    party = v;
    for (const id of memberIds()) {
      watch(`accounts/${id}`, (a) => { accounts[id] = a || {}; recompose(); });
    }
    for (const path of Object.keys(watching)) {
      const id = path.startsWith('accounts/') ? path.slice(9) : null;
      if (id && id !== me() && !(party.members || {})[id]) { unwatch(path); delete accounts[id]; }
    }
    const mine = (rec.parties || {})[code];
    if (mine && mine.name !== v.meta.name) write({ [`logins/${session().key}/parties/${code}/name`]: v.meta.name }).catch(() => {});
    if (tidyParty(code, v)) return;
    recompose();
  }

  const partyName = (code) => ((session().parties || []).find((p) => p.code === code) || {}).name || 'That party';

  // The party is gone, or you're not in it anymore: take it off your list.
  function dropParty(code, message) {
    Site.toast(message);
    unwatch(`parties/${code}`);
    partyCode = null;
    party = undefined;
    write({ [`logins/${session().key}/parties/${code}`]: null }).catch((err) => console.warn(err));
  }

  // The solo timer: started when one person is left, stopped when someone joins, and when it runs out
  // that person's page deletes the party. Returns true when the party was deleted.
  function tidyParty(code, p) {
    if (tidied.has(code)) return false;
    tidied.add(code);
    const n = headcount(p);
    if (n >= 2 && p.meta.soloSince) write({ [`parties/${code}/meta/soloSince`]: null }).catch(() => {});
    if (n === 1 && !p.meta.soloSince) write({ [`parties/${code}/meta/soloSince`]: Date.now() }).catch(() => {});
    if (n === 1 && soloDaysLeft(p) === 0) {
      unwatch(`parties/${code}`);
      noticeLater(`${p.meta.name} was deleted: nobody else joined it in ${SOLO_DAYS} days. Your characters are still yours, and its boss groups are now in your own (no party) view.`);
      write({ ...dissolveUpdates(code, p, { [me()]: (accounts[me()] || {}).home }), [`logins/${session().key}/parties/${code}`]: null })
        .then(() => location.reload()).catch((err) => console.warn(err));
      return true;
    }
    return false;
  }

  // Writes several paths at once, in the doc's shape (null deletes).
  function update(updates) {
    if (!session()) {
      const d = localDoc();
      applyUpdates(d, updates);
      Site.writeJSON(LOCAL_KEY, d);
      doc = normalize(d);
      emit();
      return Promise.resolve();
    }
    if (!db || !loaded) return Promise.reject(new Error('Not connected yet.'));
    return db.ref().update(route(updates));
  }

  function subscribe(cb) {
    listeners.push(cb);
    if (doc) cb(doc, status);
  }

  // ------------------------------------------------------------ moving data in

  // This browser's logged-out data, as updates for an account. withHome: its boss groups, presets and
  // custom dailies too (a new account; an existing one keeps its own).
  function localDataFor(id, withHome) {
    const local = localDoc();
    const u = {};
    for (const [cid, c] of Object.entries(local.characters)) {
      const { owner, ...rest } = c;
      u[`accounts/${id}/characters/${cid}`] = rest;
      if (local.planner.chars[cid]) u[`accounts/${id}/planner/${cid}`] = local.planner.chars[cid];
      if (local.tasks.chars[cid]) u[`accounts/${id}/tasks/${cid}`] = local.tasks.chars[cid];
    }
    for (const [eid, byPlayer] of Object.entries(local.events)) {
      if (byPlayer[LOCAL_PLAYER]) u[`accounts/${id}/events/${eid}`] = byPlayer[LOCAL_PLAYER];
    }
    if (!withHome) return u;
    const s = local.schedule;
    if (Object.keys(s.groups).length) u[`accounts/${id}/home/schedule`] = s;
    const own = (obj) => Object.fromEntries(Object.entries(obj).map(([k, x]) => [k, { ...x, owner: id }]));
    if (Object.keys(local.planner.presets).length) u[`accounts/${id}/home/planner/presets`] = own(local.planner.presets);
    if (Object.keys(local.tasks.custom).length) u[`accounts/${id}/home/tasks/custom`] = own(local.tasks.custom);
    if (Object.keys(local.tasks.presets).length) u[`accounts/${id}/home/tasks/presets`] = own(local.tasks.presets);
    return u;
  }

  // A player from before logins (party P, player pid) becomes account `id`: their characters, picks and
  // Event ticks move out of the party into the account, and they become a member (or, when removed,
  // just keep their characters).
  function legacyMove(code, P, pid, id, newAccount, asMember = true) {
    const u = {};
    const base = `parties/${code}`;
    const pl = P.players[pid];
    if (newAccount) u[`accounts/${id}/profile`] = { name: pl.name || 'Someone', createdAt: pl.joinedAt || Date.now() };
    for (const [cid, c] of Object.entries(P.characters || {})) {
      if (c.owner !== pid) continue;
      const { owner, ...rest } = c;
      u[`accounts/${id}/characters/${cid}`] = rest;
      u[`${base}/characters/${cid}`] = null;
      for (const kind of ['planner', 'tasks']) {
        const x = ((P[kind] || {}).chars || {})[cid];
        if (x) { u[`accounts/${id}/${kind}/${cid}`] = x; u[`${base}/${kind}/chars/${cid}`] = null; }
      }
    }
    for (const [eid, byPlayer] of Object.entries(P.events || {})) {
      if (!byPlayer[pid]) continue;
      for (const [tid, at] of Object.entries(byPlayer[pid])) u[`accounts/${id}/events/${eid}/${tid}`] = at;
      u[`${base}/events/${eid}/${pid}`] = null;
    }
    if (id !== pid) {
      for (const [path, list] of [['planner/presets', (P.planner || {}).presets], ['tasks/presets', (P.tasks || {}).presets], ['tasks/custom', (P.tasks || {}).custom]]) {
        for (const [xid, x] of Object.entries(list || {})) if (x.owner === pid) u[`${base}/${path}/${xid}/owner`] = id;
      }
    }
    u[`${base}/players/${pid}`] = null;
    if (!asMember) return u;
    u[`${base}/members/${id}`] = { joinedAt: pl.joinedAt || Date.now() };
    // The party leader: whoever was in it first (that's who made it).
    let leader = P.meta.leader;
    if (!leader) {
      const all = [...Object.entries(P.players || {}), ...Object.entries(P.members || {})];
      all.sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
      leader = all.length ? all[0][0] : id;
    }
    if (leader === pid) leader = id;
    if (leader !== P.meta.leader) u[`${base}/meta/leader`] = leader;
    return u;
  }

  // First visit since logins: this browser was a player in a party. They keep going as that player,
  // with a login code; the Characters page asks them to pick a name and PIN for other devices.
  async function moveLegacyPlayer(legacy) {
    const code = cleanCode(legacy.code);
    const pid = legacy.playerId;
    const P = await read(`parties/${code}`);
    Site.writeJSON(LEGACY_KEY, null);
    const key = randomLoginKey();
    if (!P || !P.meta || !pid || (!(P.players || {})[pid] && !(P.members || {})[pid])) {
      // Taken out of the party (or it's gone). If their characters were kept, they get those back.
      const profile = pid && pid.length >= 12 ? await read(`accounts/${pid}/profile`) : null;
      if (!profile) { noticeLater('MapleTools has logins now: log in with your name and PIN, or make a login, on the Characters page.'); return; }
      await write({ [`logins/${key}`]: { account: pid, name: null, createdAt: Date.now() } });
      Site.setSession({ key, account: pid, name: null, party: null, partyName: null, parties: [] });
      noticeLater('You\'re no longer in your old party, but your characters are still yours.');
      return;
    }
    const joinedAt = ((P.players || {})[pid] || (P.members || {})[pid]).joinedAt || Date.now();
    const u = (P.players || {})[pid] ? legacyMove(code, P, pid, pid, true) : {};
    u[`logins/${key}`] = { account: pid, name: null, createdAt: Date.now(), parties: { [code]: { name: P.meta.name, joinedAt } } };
    await write(u);
    Site.setSession({ key, account: pid, name: null, party: code, partyName: P.meta.name, parties: [{ code, name: P.meta.name }] });
  }

  // ------------------------------------------------------------ logging in

  function startSession(key, r, party) {
    const parties = Object.entries(r.parties || {}).map(([code, p]) => ({ code, name: p.name || 'Party' }));
    const current = party || (parties[0] || {}).code || null;
    Site.writeJSON(LEGACY_KEY, null);
    Site.setSession({ key, account: r.account, name: r.name || null, party: current, partyName: current ? (parties.find((p) => p.code === current) || {}).name : null, parties });
  }

  function checkPin(name, pin) {
    if (!String(name || '').trim()) throw new Error('Type your name.');
    if (String(pin || '').trim().length < 4) throw new Error('The PIN needs at least 4 characters.');
  }

  // bringLocal: this browser's characters (logged out) are added to the login.
  async function login(name, pin, bringLocal) {
    checkPin(name, pin);
    const key = await loginKey(name, pin);
    const r = await read(`logins/${key}`);
    if (!r || !r.account) throw new Error('No login with that name and PIN. Check both, or make a new login.');
    await bringLocalTo(r.account, bringLocal);
    startSession(key, r);
  }

  // A login link (the QR code on the Characters page).
  async function loginWithKey(key, bringLocal) {
    if (!/^[kr][a-z0-9]{23,}$/.test(String(key))) throw new Error('That login link isn\'t right.');
    const r = await read(`logins/${key}`);
    if (!r || !r.account) throw new Error('That login link doesn\'t work anymore. Make a new one on your other device.');
    await bringLocalTo(r.account, bringLocal);
    startSession(key, r);
    return r;
  }

  async function bringLocalTo(id, on) {
    if (!on || !Object.keys(localDoc().characters).length) return;
    await write(localDataFor(id, false));
    Site.writeJSON(LOCAL_KEY, null);
  }

  // A new login. bringLocal: this browser's characters (and boss groups) go into it.
  async function signup(name, pin, bringLocal) {
    checkPin(name, pin);
    const key = await loginKey(name, pin);
    if (await read(`logins/${key}`)) throw new Error('That name and PIN are already a login. If it\'s yours, use Log in; if not, pick another PIN.');
    const id = newAccountId();
    const display = String(name).trim().slice(0, 20);
    await write({
      [`accounts/${id}/profile`]: { name: display, createdAt: Date.now() },
      [`logins/${key}`]: { account: id, name: display, createdAt: Date.now() },
      ...(bringLocal ? localDataFor(id, true) : {}),
    });
    if (bringLocal) Site.writeJSON(LOCAL_KEY, null);
    startSession(key, { account: id, name: display });
  }

  // Sets (or changes) the name + PIN for the account you're logged in to. The login moves to the new key.
  async function setPin(name, pin) {
    checkPin(name, pin);
    const s = session();
    const key = await loginKey(name, pin);
    if (key === s.key) return;
    const current = await read(`logins/${s.key}`) || { account: s.account, parties: {} };
    const there = await read(`logins/${key}`);
    if (there && there.account !== s.account) throw new Error('Someone else already uses that name and PIN. Pick another PIN.');
    const parties = { ...((there || {}).parties || {}), ...(current.parties || {}) };
    await write({
      [`logins/${key}`]: { account: s.account, name: String(name).trim().slice(0, 20), createdAt: current.createdAt || Date.now(), parties },
      [`logins/${s.key}`]: null,
    });
    Site.setSession({ ...s, key, name: String(name).trim().slice(0, 20) });
  }

  function logout() {
    Site.setSession(null);
    Site.writeJSON(LEGACY_KEY, null);
  }

  // An old "use this device as you" link (?device=CODE.PLAYERID): this browser becomes that player from
  // before logins, and start() moves them over like any other.
  function useLegacyDevice(code, playerId) {
    Site.setSession(null);
    Site.writeJSON(LEGACY_KEY, { code: cleanCode(code), playerId });
  }

  // ------------------------------------------------------------ parties

  function switchTo(code) {
    const s = session();
    if (!s) return;
    const p = (s.parties || []).find((x) => x.code === code);
    Site.setSession({ ...s, party: p ? code : null, partyName: p ? p.name : null });
  }

  async function createParty(name) {
    const s = session();
    name = String(name || '').trim().slice(0, 30);
    if (!name) throw new Error('Give the party a name.');
    let code = randomCode();
    for (let i = 0; i < 5 && await read(`parties/${code}/meta`); i++) code = randomCode();
    const now = Date.now();
    const home = (accounts[me()] || {}).home || {};
    const u = {
      [`parties/${code}/meta`]: { name, createdAt: now, leader: me(), soloSince: now },
      [`parties/${code}/members/${me()}`]: { joinedAt: now },
      [`logins/${s.key}/parties/${code}`]: { name, joinedAt: now },
    };
    // Your custom dailies come along (your characters' picks point at them).
    for (const [id, t] of Object.entries((home.tasks || {}).custom || {})) u[`parties/${code}/tasks/custom/${id}`] = t;
    await write(u);
    Site.setSession({ ...s, party: code, partyName: name, parties: [...(s.parties || []), { code, name }] });
    return code;
  }

  // Reads a party once (for the join screen). Returns null if the code doesn't exist.
  async function peek(code) {
    const p = await read(`parties/${cleanCode(code)}`);
    return p && p.meta ? p : null;
  }

  // Join with your login. claim: a player from before logins in that party who is you (their
  // characters move into your account).
  async function join(code, { claim } = {}) {
    code = cleanCode(code);
    const s = session();
    const P = await read(`parties/${code}`);
    if (!P || !P.meta) throw new Error('No party with that code. Check for typos.');
    const now = Date.now();
    let u = {};
    if (claim && (P.players || {})[claim]) u = legacyMove(code, P, claim, me(), false);
    else if (!(P.members || {})[me()]) u[`parties/${code}/members/${me()}`] = { joinedAt: now };
    const after = headcount(P) + ((P.members || {})[me()] || claim ? 0 : 1);
    if (after >= 2 && P.meta.soloSince) u[`parties/${code}/meta/soloSince`] = null;
    u[`logins/${s.key}/parties/${code}`] = { name: P.meta.name, joinedAt: now };
    await write(u);
    const parties = (s.parties || []).filter((p) => p.code !== code).concat([{ code, name: P.meta.name }]);
    Site.setSession({ ...s, party: code, partyName: P.meta.name, parties });
  }

  // Updates that delete party P but keep what's in it for its people (also used by the admin page):
  // players from before logins get their characters in an account of their own, and when one person is
  // left, the party's boss groups, presets and custom dailies become theirs (their no-party view) unless
  // they already have boss groups there. homes: { accountId: that account's home }.
  function dissolveUpdates(code, P, homes) {
    const u = {};
    const base = `parties/${code}`;
    if (P && P.meta) {
      const old = Object.keys(P.players || {}).filter((pid) => !(P.members || {})[pid]);
      for (const pid of old) {
        for (const [k, v] of Object.entries(legacyMove(code, P, pid, pid, true, false))) if (!k.startsWith(`${base}/`)) u[k] = v;
      }
      const people = [...Object.keys(P.members || {}), ...old];
      if (people.length === 1) {
        const id = people[0];
        const home = (homes || {})[id] || {};
        const groups = (P.schedule || {}).groups || {};
        if (Object.keys(groups).length && !Object.keys((home.schedule || {}).groups || {}).length) u[`accounts/${id}/home/schedule`] = P.schedule;
        for (const [path, list] of [['planner/presets', (P.planner || {}).presets], ['tasks/presets', (P.tasks || {}).presets], ['tasks/custom', (P.tasks || {}).custom]]) {
          for (const [xid, x] of Object.entries(list || {})) u[`accounts/${id}/home/${path}/${xid}`] = { ...x, owner: id };
        }
      }
    }
    u[base] = null;
    return u;
  }

  // Updates that take someone out of party P (also used by the admin page). Their characters (charIds:
  // the ones in their account) leave its boss groups. The last one out deletes the party; one left starts
  // the solo timer. A player from before logins keeps their characters in an account of their own.
  function removalUpdates(code, P, id, charIds) {
    const u = {};
    if (!P || !P.meta) return u;
    const base = `parties/${code}`;
    const left = { ...(P.members || {}), ...(P.players || {}) };
    delete left[id];
    if (!Object.keys(left).length) return dissolveUpdates(code, P, {});
    if ((P.players || {})[id] && !(P.members || {})[id]) Object.assign(u, legacyMove(code, P, id, id, true, false));
    u[`${base}/${(P.members || {})[id] ? 'members' : 'players'}/${id}`] = null;
    const gone = new Set(charIds || []);
    for (const [cid, c] of Object.entries(P.characters || {})) if (c.owner === id) gone.add(cid);
    for (const [gid, g] of Object.entries((P.schedule || {}).groups || {})) {
      const members = g.members || [];
      if (members.some((m) => gone.has(m.slice(2)))) u[`${base}/schedule/groups/${gid}/members`] = members.filter((m) => !gone.has(m.slice(2)));
    }
    if (P.meta.leader === id || !P.meta.leader) {
      const next = Object.entries(P.members || {}).filter(([mid]) => mid !== id).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0))[0];
      u[`${base}/meta/leader`] = next ? next[0] : null;
    }
    if (Object.keys(left).length === 1) u[`${base}/meta/soloSince`] = Date.now();
    return u;
  }

  // Takes someone out of a party (yourself: leave).
  async function removeFromParty(code, id) {
    const P = await read(`parties/${code}`);
    const s = session();
    const u = removalUpdates(code, P, id, Object.keys((accounts[id] || {}).characters || {}));
    if (id === me()) u[`logins/${s.key}/parties/${code}`] = null;
    await write(u);
    if (id === me()) {
      const parties = (s.parties || []).filter((p) => p.code !== code);
      const next = s.party === code ? (parties[0] || {}).code || null : s.party;
      Site.setSession({ ...s, parties, party: next, partyName: next ? parties.find((p) => p.code === next).name : null });
    }
  }

  async function deleteParty(code) {
    const s = session();
    const P = await read(`parties/${code}`);
    await write({ ...dissolveUpdates(code, P, { [me()]: (accounts[me()] || {}).home }), [`logins/${s.key}/parties/${code}`]: null });
    const parties = (s.parties || []).filter((p) => p.code !== code);
    const next = s.party === code ? (parties[0] || {}).code || null : s.party;
    Site.setSession({ ...s, parties, party: next, partyName: next ? parties.find((p) => p.code === next).name : null });
  }

  const isLeader = () => !!(party && party.meta && (party.meta.leader === me() || (!party.meta.leader && legacyIds().size + memberIds().length === 1)));

  return {
    start, subscribe, update, me, configured, cleanCode, loginKey, normName,
    login, loginWithKey, signup, setPin, logout, useLegacyDevice,
    switchTo, createParty, peek, join, removeFromParty, leave: (code) => removeFromParty(code, me()), deleteParty,
    headcount, soloDaysLeft, soloWarning, isLeader, removalUpdates, dissolveUpdates, SOLO_DAYS, WARN_DAYS,
    get doc() { return doc; },
    get loaded() { return loaded; },
    get status() { return status; },
    get loggedIn() { return !!session(); },
    get hasPin() { return !!(session() && session().name); },
    get inParty() { return !!(session() && partyCode && party); },
    get party() { return party || null; },
    get code() { return partyCode; },
    get parties() { return (session() && session().parties) || []; },
    get loginLink() { return session() ? `${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?login=${session().key}` : ''; },
    localCount: () => Object.keys(localDoc().characters).length,
  };
})();
