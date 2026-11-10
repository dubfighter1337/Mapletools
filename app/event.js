// Event: the current event's checklist (data/events.js) with a checkbox on every line. Ticks are saved
// per player, not per character, since an event's characters (a new Challenger World) often don't exist
// yet. In a party everyone ticks their own list and sees how far the others are.
(function () {
  'use strict';

  const { $, esc } = Site;
  const EV = MapleData.event || { id: '', name: 'No event right now', sections: [] };
  const HIDE_KEY = 'mapletools-event-hide';
  // Every line with a checkbox: the tasks and the lines under them.
  const linesOf = (tasks) => tasks.flatMap((t) => [t, ...(t.sub || [])]);
  const LINES = linesOf(EV.sections.flatMap((s) => s.tasks));

  let doc = null;
  let hideDone = Site.readJSON(HIDE_KEY, false);

  const myId = () => Party.me();
  const playerName = (pid) => (doc.players[pid] && doc.players[pid].name) || 'Unknown player';
  const ticksOf = (pid) => (doc.events[EV.id] || {})[pid] || {};
  const doneOf = (ticks, lines = LINES) => lines.filter((l) => ticks[l.id]).length;

  // ------------------------------------------------------------ the checklist

  function line(l, ticks) {
    const on = !!ticks[l.id];
    return `<label class="ev-line ${on ? 'is-done' : ''}">
      <input type="checkbox" data-tick="${esc(l.id)}" ${on ? 'checked' : ''}>
      <span>${l.tag ? `<span class="ev-tag">${esc(l.tag)}</span>` : ''}${esc(l.text)}</span></label>`;
  }

  // A task, its own lines (each with a checkbox) and its notes. Hide ticked keeps a ticked task while
  // a line under it is still open.
  function task(t, ticks) {
    const sub = (t.sub || []).filter((s) => !(hideDone && ticks[s.id]));
    if (hideDone && ticks[t.id] && !sub.length) return '';
    return `
      <li class="ev-task ${ticks[t.id] ? 'is-done' : ''}">${line(t, ticks)}
        ${sub.length ? `<ul class="ev-sub">${sub.map((s) => `<li>${line(s, ticks)}</li>`).join('')}</ul>` : ''}
        ${(t.notes || []).map((n) => `<p class="ev-note">${esc(n)}</p>`).join('')}
      </li>`;
  }

  function section(s, i, ticks) {
    const lines = linesOf(s.tasks);
    const n = doneOf(ticks, lines);
    const body = s.tasks.map((t) => task(t, ticks)).join('');
    return `
      <section class="ev-sec ${n === lines.length ? 'is-done' : ''}">
        <header class="ev-sec-head">
          <span class="ev-num">${i + 1}</span>
          <h2>${esc(s.title)}</h2>
          <span class="ev-count">${n}/${lines.length}</span>
        </header>
        ${body ? `<ul class="ev-list">${body}</ul>` : '<p class="ev-all">All done ✓</p>'}
      </section>`;
  }

  // Your progress, and in a party everyone's (players who ticked something, you first).
  function renderStats(ticks) {
    const n = doneOf(ticks);
    const bar = (x) => `<span class="ev-bar"><i style="width:${LINES.length ? Math.round((x / LINES.length) * 100) : 0}%"></i></span>`;
    let html = `<div class="stat ev-stat ${LINES.length && n === LINES.length ? 'is-complete' : ''}"><b>${n} / ${LINES.length}</b>
      <span>${Party.inParty ? 'your ' : ''}tasks done</span>${bar(n)}</div>`;
    if (Party.inParty) {
      const others = Object.keys(doc.players).filter((pid) => pid !== myId() && doneOf(ticksOf(pid)))
        .sort((a, b) => doneOf(ticksOf(b)) - doneOf(ticksOf(a)) || playerName(a).localeCompare(playerName(b)));
      html += others.map((pid) => {
        const x = doneOf(ticksOf(pid));
        return `<div class="stat ev-stat ${x === LINES.length ? 'is-complete' : ''}"><b>${x} / ${LINES.length}</b><span>${esc(playerName(pid))}</span>${bar(x)}</div>`;
      }).join('');
    }
    $('stats').innerHTML = html;
  }

  function render() {
    const ticks = ticksOf(myId());
    $('event-title').innerHTML = `${esc(EV.name)}${EV.part ? ` <span class="ev-part">${esc(EV.part)}</span>` : ''}`;
    document.title = `${EV.name}${EV.part ? ` ${EV.part}` : ''} · MapleTools`;
    $('event-sub').textContent = Party.inParty
      ? `${doc.meta.name || 'Your party'} · your own checklist, saved to you as a player (not to a character).`
      : 'Only on this device. Create or join a party on the Characters page to keep it on your other devices.';
    $('hide-done').checked = hideDone;
    $('untick-all').hidden = !Object.keys(ticks).length;
    renderStats(ticks);
    $('sections').innerHTML = EV.sections.map((s, i) => section(s, i, ticks)).join('')
      || '<p class="muted">No event checklist right now.</p>';
  }

  // ------------------------------------------------------------ ticking

  function write(updates) {
    Party.update(updates).catch((err) => Site.toast(err.message));
  }

  $('sections').addEventListener('change', (e) => {
    const id = e.target.dataset.tick;
    if (!id || !Party.loaded) return;
    write({ [`events/${EV.id}/${myId()}/${id}`]: e.target.checked ? Date.now() : null });
  });
  $('hide-done').addEventListener('change', (e) => {
    hideDone = e.target.checked;
    Site.writeJSON(HIDE_KEY, hideDone);
    render();
  });
  $('untick-all').addEventListener('click', () => {
    if (confirm(`Untick all your tasks for ${EV.name}${EV.part ? ` ${EV.part}` : ''}?`)) write({ [`events/${EV.id}/${myId()}`]: null });
  });

  Party.subscribe((d) => {
    doc = d;
    render();
  });
  Party.start();
})();
