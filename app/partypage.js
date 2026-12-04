// Party page: tabs for the parties you're in, everyone's characters in the one you're looking at, and its
// code, members and settings. Anyone can create or join a party (with its code) and leave it; the leader
// (who made it) can rename it, remove people and delete it. Your characters live in your login, so they
// show up in every party you're in and leave with you.
(function () {
  'use strict';

  const { $, esc } = Site;
  const PENDING_JOIN = 'mapletools-join';   // { code, name }: a join link opened while logged out
  const FOLDS_KEY = 'mapletools-party-folds'; // { <party code>: { <playerId>: true } }: folded players, per party (this browser)

  let doc = null;

  const me = () => Party.me();
  const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
  const playerName = (pid) => (doc.players[pid] && doc.players[pid].name) || 'Unknown player';
  const charsOf = (pid) => Object.entries(doc.characters).filter(([, c]) => c.owner === pid)
    .map(([id, c]) => ({ id, ...c })).sort(Site.byCharOrder);
  const inviteLink = (code) => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}party.html?join=${code}`;

  function playerOrder() {
    const ids = new Set(Object.keys(doc.players));
    Object.values(doc.characters).forEach((c) => ids.add(c.owner));
    return [...ids].sort((a, b) => {
      if (a === me()) return -1;
      if (b === me()) return 1;
      return playerName(a).localeCompare(playerName(b));
    });
  }

  // ------------------------------------------------------------ render

  function renderTabs() {
    const list = Party.parties;
    $('party-tabs').hidden = list.length < 2;
    $('party-tabs').innerHTML = list.map((p) => `
      <button type="button" class="party-tab ${p.code === Party.code ? 'is-active' : ''}" data-switch="${esc(p.code)}">${esc(p.name)}</button>`).join('');
  }

  function renderWarning() {
    const p = Party.party;
    const days = Party.soloDaysLeft(p);
    if (days === null) { $('party-warning').innerHTML = ''; return; }
    const left = days < 1 ? 'less than a day' : plural(Math.ceil(days), 'day');
    $('party-warning').innerHTML = Party.soloWarning(p)
      ? `<div class="site-banner"><b>Only you are in this party, so it will be deleted in ${left}</b> unless someone joins.
           Your characters stay yours. <button type="button" class="link-btn" data-pp="copy-link">Copy the invite link</button></div>`
      : `<p class="pp-note">Only you are in this party so far. A party with one person in it is deleted after
           ${Party.SOLO_DAYS} days (${left} left), so send your friends the invite link.</p>`;
  }

  function memberRow(pid, leader) {
    const n = charsOf(pid).length;
    const tags = [
      pid === me() ? '<span class="pp-tag you">you</span>' : '',
      pid === leader ? '<span class="pp-tag">leader</span>' : '',
      doc.players[pid] && doc.players[pid].legacy ? '<span class="pp-tag old" title="Hasn\'t opened MapleTools since logins came. Their characters move to their own login the next time they do.">not logged in yet</span>' : '',
    ].join('');
    const remove = Party.isLeader() && pid !== me()
      ? ` <button type="button" class="link-btn danger" data-remove="${esc(pid)}" title="Remove ${esc(playerName(pid))} from the party">Remove</button>` : '';
    return `<li><span>${esc(playerName(pid))} ${tags}</span><span>${plural(n, 'char')}${remove}</span></li>`;
  }

  // Folding: a folded player shows one line (name, a small class icon per character); Collapse all folds
  // everyone. Remembered per party in this browser.
  const folds = () => (Site.readJSON(FOLDS_KEY, {})[Party.code] || {});
  function setFolds(f) {
    const all = Site.readJSON(FOLDS_KEY, {});
    if (Object.keys(f).length) all[Party.code] = f; else delete all[Party.code];
    Site.writeJSON(FOLDS_KEY, all);
    render();
  }

  function emblems(chars) {
    return `<span class="pp-emblems">${chars.map((c) => {
      const cls = Site.classInfo(c.cls);
      const title = `${c.name}${c.level ? ` · Lv ${c.level}` : ''}${cls ? ` · ${cls.name}` : ''}`;
      return cls && cls.icon
        ? `<img class="class-emblem" src="${esc(cls.icon)}" alt="" title="${esc(title)}">`
        : `<span class="class-emblem" title="${esc(title)}"></span>`;
    }).join('')}</span>`;
  }

  function renderParty() {
    const p = Party.party;
    const leader = p.meta.leader;
    const pids = playerOrder();
    const total = Object.keys(doc.characters).length;
    const f = folds();
    const allFolded = pids.length > 0 && pids.every((pid) => f[pid]);
    $('party-title').textContent = p.meta.name || 'Party';
    $('party-sub').textContent = `${plural(pids.length, 'player')} with ${plural(total, 'character')}.`;
    const blocks = pids.map((pid) => {
      const mine = pid === me();
      const chars = charsOf(pid);
      const folded = !!f[pid];
      return `
        <section class="player-block ${mine ? 'is-me' : ''} ${folded ? 'is-folded' : ''}">
          <header class="player-head">
            <button type="button" class="pp-fold" data-fold="${esc(pid)}" aria-expanded="${!folded}" title="${folded ? 'Show' : 'Hide'} ${esc(playerName(pid))}'s characters">
              <span class="pp-chev" aria-hidden="true">▾</span><span class="pp-player">${esc(playerName(pid))}</span>${mine ? '<span class="you">you</span>' : ''}
            </button>
            <div class="head-tools">${folded && chars.length ? emblems(chars) : ''}<span>${plural(chars.length, 'character')}</span>${mine && !folded ? '<a class="small" href="index.html">Edit on Characters →</a>' : ''}</div>
          </header>
          ${folded ? '' : chars.length
            ? `<div class="char-grid">${chars.map((c) => CharCard.html(c)).join('')}</div>`
            : `<p class="empty">${mine ? 'No characters yet. Add them on the <a href="index.html">Characters</a> page.' : 'No characters yet.'}</p>`}
        </section>`;
    }).join('');
    const lead = Party.isLeader();
    $('party-body').innerHTML = `
      <div class="roster-layout">
        <section class="roster-main">
          <div class="pp-roster-tools"><button type="button" class="btn ghost small" data-pp="fold-all">${allFolded ? 'Expand all' : 'Collapse all'}</button></div>
          <section class="roster">${blocks}</section>
        </section>
        <aside class="roster-side">
          <section class="card">
            <h2 class="card-title">This party ${lead ? '<button type="button" class="link-btn" data-pp="rename">Rename</button>' : ''}</h2>
            <h3 class="party-name">${esc(p.meta.name || 'Party')}</h3>
            <div class="party-code">
              <code>${esc(Site.formatCode(Party.code))}</code>
              <span class="btn-row" style="margin:0">
                <button type="button" class="btn small" data-pp="copy-code">Copy code</button>
                <button type="button" class="btn small" data-pp="copy-link">Copy invite link</button>
                <button type="button" class="btn small primary" data-pp="qr">QR code</button>
              </span>
            </div>
            <p class="small muted">Anyone with the code can join, so share it only with people you want in.</p>
            <h2 class="card-title" style="margin-top:12px">Members</h2>
            <ul class="member-list">${pids.filter((pid) => doc.players[pid]).map((pid) => memberRow(pid, leader)).join('')}</ul>
            <p class="small muted">${lead ? 'You\'re the leader: you can rename the party, remove people and delete it.'
              : `${esc(playerName(leader))} is the leader and can rename the party, remove people and delete it.`}</p>
            <div class="btn-row">
              <button type="button" class="btn ghost small danger" data-pp="leave">Leave party</button>
              ${lead ? '<button type="button" class="btn ghost small danger" data-pp="delete">Delete party</button>' : ''}
            </div>
          </section>
        </aside>
      </div>`;
  }

  function render() {
    if (!Party.loggedIn) {
      $('party-tools').hidden = true;
      $('party-tabs').hidden = true;
      $('party-warning').innerHTML = '';
      const pending = Site.readJSON(PENDING_JOIN, null);
      $('party-sub').textContent = '';
      $('party-body').innerHTML = `
        <section class="card pp-empty">
          <h2>${pending ? `Log in to join ${esc(pending.name || 'the party')}` : 'Log in to use parties'}</h2>
          <p class="muted">${pending ? 'You\'ll join it right after.' : 'In a party you see everyone\'s characters and share a boss schedule, live. You can be in more than one.'}</p>
          <div class="btn-row"><a class="btn primary" href="index.html?login=1">Log in</a><a class="btn" href="index.html?signup=1">Make a login</a></div>
        </section>`;
      return;
    }
    $('party-tools').hidden = false;
    renderTabs();
    renderWarning();
    if (!Party.loaded) { $('party-body').innerHTML = '<p class="muted">Loading…</p>'; return; }
    if (!Party.inParty) {
      $('party-title').textContent = 'Party';
      $('party-sub').textContent = '';
      $('party-body').innerHTML = `
        <section class="card pp-empty">
          <h2>You're not in a party yet</h2>
          <p class="muted">Make one and send your friends the code, or join one with a code you got. You can be in more than one party,
            and your characters show up in all of them.</p>
          <div class="btn-row"><button type="button" class="btn primary" data-pp="create">Create party</button>
            <button type="button" class="btn" data-pp="join">Join party</button></div>
        </section>`;
      return;
    }
    renderParty();
  }

  // ------------------------------------------------------------ dialogs

  function dialog(html, onSubmit) {
    $('pp-form').innerHTML = html;
    $('pp-form').onsubmit = (e) => { e.preventDefault(); onSubmit(); };
    if (!$('pp-dialog').open) $('pp-dialog').showModal();
  }
  const actions = (submit) => `
    <p class="form-error" id="pp-error" hidden></p>
    <div class="dialog-actions"><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button type="submit" class="btn primary" id="pp-submit">${submit}</button></div>`;
  const busy = (on) => { $('pp-submit').disabled = on; if (on) $('pp-error').hidden = true; };
  function fail(err) {
    busy(false);
    $('pp-error').textContent = err.message || String(err);
    $('pp-error').hidden = false;
  }

  function openCreate() {
    dialog(`
      <h2>Create a party</h2>
      <div class="fields"><label class="field span-2"><span>Party name</span>
        <input id="pp-name" type="text" maxlength="30" required placeholder="e.g. Rexx's bossing crew"></label></div>
      <p class="small muted">You get a code to send to the people you want in. A party with only you in it is deleted
        after ${Party.SOLO_DAYS} days.</p>
      ${actions('Create')}`, async () => {
      busy(true);
      try {
        await Party.createParty($('pp-name').value);
        location.href = 'party.html';
      } catch (err) { fail(err); }
    });
    $('pp-name').focus();
  }

  function openJoin(prefill) {
    let found = null;
    dialog(`
      <h2>Join a party</h2>
      <div class="fields"><label class="field span-2"><span>Party code</span>
        <input id="pp-code" type="text" maxlength="12" required placeholder="ABCDE-FGHJK" autocomplete="off" style="text-transform:uppercase;letter-spacing:1px"></label></div>
      <div id="pp-step2"></div>
      ${actions('Find party')}`, async () => {
      busy(true);
      try {
        const code = Party.cleanCode($('pp-code').value);
        if (!found) {
          found = await Party.peek(code);
          if (!found) throw new Error('No party with that code. Check for typos.');
          if ((found.members || {})[me()]) {
            Site.writeJSON(PENDING_JOIN, null);
            Party.switchTo(code);
            location.href = 'party.html';
            return;
          }
          busy(false);
          return showWho(found);
        }
        const claim = (document.querySelector('input[name="pp-who"]:checked') || {}).value;
        await Party.join(code, { claim: claim && claim !== '__new' ? claim : null });
        Site.writeJSON(PENDING_JOIN, null);
        location.href = 'party.html';
      } catch (err) { found = null; fail(err); }
    });
    $('pp-code').addEventListener('input', () => { found = null; $('pp-step2').innerHTML = ''; $('pp-submit').textContent = 'Find party'; });
    if (prefill) { $('pp-code').value = Site.formatCode(Party.cleanCode(prefill)); $('pp-form').requestSubmit(); }
    else $('pp-code').focus();
  }

  // Players from before logins: if one of them is you, your characters there come along.
  function showWho(p) {
    const people = Object.keys(p.members || {}).length + Object.keys(p.players || {}).length;
    const old = Object.entries(p.players || {}).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name)));
    $('pp-step2').innerHTML = `
      <p><b>${esc(p.meta.name)}</b>, ${plural(people, 'person', 'people')} in it.</p>
      ${old.length ? `
        <p class="small">Were you in this party before logins came? Pick yourself, and your characters there move into your login.</p>
        <div class="choice-list">
          ${old.map(([pid, x]) => `<label class="choice"><input type="radio" name="pp-who" value="${esc(pid)}"> I'm ${esc(x.name)}</label>`).join('')}
          <label class="choice"><input type="radio" name="pp-who" value="__new" checked> No, I'm new here</label>
        </div>` : ''}`;
    $('pp-submit').textContent = 'Join';
  }

  // The invite as a QR code: scanned with a phone camera it opens the join screen for this party. Save it
  // as a picture (or Share it, on phones) to send it to a friend.
  const QR_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  async function showInviteQr() {
    const link = inviteLink(Party.code);
    const name = Party.party.meta.name || 'the party';
    const file = `MapleTools invite - ${name.replace(/[^\w ' -]/g, '').trim() || 'party'}.gif`;
    $('pp-form').innerHTML = `
      <h2>Invite to ${esc(name)}</h2>
      <p class="small">Let a friend scan this with their phone's camera, or send it to them. It opens MapleTools on the
        join screen for <b>${esc(name)}</b> (they make a login first if they don't have one yet).</p>
      <div class="qr-box" id="pp-qr"><span class="muted small">Making the code…</span></div>
      <div class="device-link"><input type="text" readonly value="${esc(link)}" aria-label="Invite link">
        <button type="button" class="btn small" data-pp="copy-link">Copy link</button></div>
      <div class="btn-row" id="pp-qr-actions" hidden>
        <a class="btn small" id="pp-qr-save" download="${esc(file)}">Save picture</a>
        <button type="button" class="btn small" id="pp-qr-share" hidden>Share</button>
      </div>
      <p class="note">Anyone with this code can join, so only send it to people you want in.</p>
      <div class="dialog-actions"><span class="spacer"></span><button type="button" class="btn primary" data-close>Done</button></div>`;
    $('pp-form').onsubmit = (e) => e.preventDefault();
    if (!$('pp-dialog').open) $('pp-dialog').showModal();
    try {
      if (!window.qrcode) await Site.loadScript(QR_LIB);
      const qr = window.qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      $('pp-qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: `QR code to join ${name}` });
      const picture = qr.createDataURL(8, 4);
      $('pp-qr-save').href = picture;
      $('pp-qr-actions').hidden = false;
      const blob = await (await fetch(picture)).blob();
      const shareFile = new File([blob], file, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [shareFile] })) {
        $('pp-qr-share').hidden = false;
        $('pp-qr-share').onclick = () => navigator.share({ files: [shareFile], title: `Join ${name} on MapleTools`, text: link }).catch(() => {});
      }
    } catch (e) {
      $('pp-qr').innerHTML = '<span class="muted small">The QR code couldn\'t load. Send the invite link instead.</span>';
    }
  }

  async function copy(text, label) {
    try { await navigator.clipboard.writeText(text); Site.toast(`${label} copied`); }
    catch (e) { prompt(`Copy the ${label.toLowerCase()}:`, text); }
  }

  async function act(action) {
    const p = Party.party;
    const name = p && p.meta ? p.meta.name : 'this party';
    try {
      if (action === 'fold-all') {
        const pids = playerOrder();
        const f = folds();
        return setFolds(pids.every((pid) => f[pid]) ? {} : Object.fromEntries(pids.map((pid) => [pid, true])));
      }
      if (action === 'create') return openCreate();
      if (action === 'join') return openJoin();
      if (action === 'copy-code') return copy(Site.formatCode(Party.code), 'Code');
      if (action === 'copy-link') return copy(inviteLink(Party.code), 'Invite link');
      if (action === 'qr') return showInviteQr();
      if (action === 'rename') {
        const v = prompt('Party name:', name);
        if (v && v.trim()) await Party.update({ 'meta/name': v.trim().slice(0, 30) });
      }
      if (action === 'leave') {
        const last = Party.headcount(p) <= 1;
        if (!confirm(`Leave ${name}? Your characters go with you (they stay in your login).${last ? '\n\nYou\'re the last one in it, so the party is deleted.' : ''}`)) return;
        await Party.leave(Party.code);
        location.href = 'party.html';
      }
      if (action === 'delete') {
        if (!confirm(`Delete ${name} for everyone? Its boss schedule is gone for good. Everyone keeps their characters.`)) return;
        await Party.deleteParty(Party.code);
        location.href = 'party.html';
      }
    } catch (err) { Site.toast(err.message || String(err)); }
  }

  // ------------------------------------------------------------ boot

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pp]');
    if (b) return act(b.dataset.pp);
    const fold = e.target.closest('[data-fold]');
    if (fold) {
      const f = { ...folds() };
      if (f[fold.dataset.fold]) delete f[fold.dataset.fold]; else f[fold.dataset.fold] = true;
      return setFolds(f);
    }
    const sw = e.target.closest('#party-tabs [data-switch]');
    if (sw && sw.dataset.switch !== Party.code) { Party.switchTo(sw.dataset.switch); location.reload(); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const pid = rm.dataset.remove;
      if (!confirm(`Remove ${playerName(pid)} from ${Party.party.meta.name}? Their characters leave with them.`)) return;
      Party.removeFromParty(Party.code, pid).then(() => Site.toast(`${playerName(pid)} was removed`)).catch((err) => Site.toast(err.message));
    }
  });
  $('pp-dialog').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === $('pp-dialog')) $('pp-dialog').close();
  });

  const joinCode = new URLSearchParams(location.search).get('join');
  if (joinCode) history.replaceState(null, '', location.pathname);
  let started = false;
  Party.subscribe((d) => {
    doc = d;
    render();
    if (started || !Party.loaded) return;
    started = true;
    if (joinCode && Party.loggedIn) openJoin(joinCode);
  });
  if (joinCode && !Party.loggedIn && Party.configured()) {
    // Remember it, and show the party's name on the login prompt.
    Site.writeJSON(PENDING_JOIN, { code: Party.cleanCode(joinCode) });
    Party.peek(joinCode).then((p) => { if (p) { Site.writeJSON(PENDING_JOIN, { code: Party.cleanCode(joinCode), name: p.meta.name }); render(); } }).catch(() => {});
  }
  Party.start();
})();
