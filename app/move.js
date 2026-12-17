// Moving MapleTools to a new address (a domain) without losing what people saved in their browser.
//
// Browsers keep saved data per address, so a site on a new address starts empty: HEXA planner levels,
// characters and bosses of people who aren't logged in, the login itself (a login without a PIN exists only
// in the browser) and small settings. This file carries all of it over. Until TO is set it does nothing.
//
// On switch day (README.md, "Moving to a new address"): set TO to the new address, keep the site published on
// the old address too, and from then on:
// - the old address forwards every visit to the same page on the new one, with this browser's MapleTools data
//   packed into the link after "#" (that part of a link is never sent to any server);
// - the new address stores it (the first time it replaces whatever is there; later only fills in what's
//   missing), removes it from the address bar and reloads, so the page shows the data;
// - someone who opens the new address first is sent to the old one once, which sends them straight back with
//   their data (or with nothing, for someone new).
// The data stays on the old address as well, as a backup.
(function () {
  'use strict';

  // The site's address now and its new one, both ending in "/". TO = '' switches this off.
  const FROM = 'https://dubfighter1337.github.io/Mapletools/';
  const TO = '';

  const MARK = 'mt-move=';
  const DONE_KEY = 'mapletools-moved';        // new address: the old address's data has arrived (time)
  const TRIED_KEY = 'mapletools-move-tried';  // sessionStorage, new address: went to fetch it this visit
  const NOTE_KEY = 'mapletools-move-note';    // sessionStorage, new address: show "brought over" once
  const OURS = /^(mapletools-|maple-)/;       // the keys MapleTools saves
  const SKIP = ['mapletools-notice', DONE_KEY];

  if (!TO || !FROM || TO === FROM) return;
  const here = location.href;
  const onOld = here.startsWith(FROM);
  const onNew = here.startsWith(TO);
  if (!onOld && !onNew) return;
  const pagePart = (base) => location.href.slice(base.length).split('#')[0];  // "hexa.html?class=erel"
  const hide = () => { document.documentElement.style.visibility = 'hidden'; };

  // ---- packing: JSON, compressed when the browser can, as URL-safe base64
  const toB64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const fromB64 = (s) => {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  async function pack(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) return 'z' + toB64(await through(bytes, new CompressionStream('deflate-raw')));
    return 'j' + toB64(bytes);
  }
  async function unpack(s) {
    const bytes = fromB64(s.slice(1));
    const raw = s[0] === 'z' ? await through(bytes, new DecompressionStream('deflate-raw')) : bytes;
    return JSON.parse(new TextDecoder().decode(raw));
  }

  function collect() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (OURS.test(k) && !SKIP.includes(k)) data[k] = localStorage.getItem(k);
    }
    return { v: 1, at: Date.now(), data };
  }

  // ---- old address: forward to the same page on the new one, data included
  if (onOld) {
    hide();
    const go = (packed) => location.replace(TO + pagePart(FROM) + '#' + MARK + (packed || ''));
    let saved = false;
    try { saved = localStorage.length > 0; } catch (e) { /* storage blocked: nothing to bring */ }
    if (!saved) { go(''); return; }
    pack(collect()).then(go, () => go(''));
    return;
  }

  // ---- new address
  const at = location.hash.indexOf(MARK);
  if (at >= 0) {
    hide();
    const packed = location.hash.slice(at + MARK.length);
    history.replaceState(null, '', location.pathname + location.search);
    // Only accept data that comes from the old address (a forward from it), not from a link someone made.
    const fromOld = document.referrer.startsWith(new URL(FROM).origin + '/');
    const store = async () => {
      if (!fromOld) return;
      const payload = packed ? await unpack(packed) : { data: {} };
      const first = !localStorage.getItem(DONE_KEY);
      let n = 0;
      for (const [k, v] of Object.entries((payload && payload.data) || {})) {
        if (!OURS.test(k) || SKIP.includes(k) || typeof v !== 'string') continue;
        if (first || localStorage.getItem(k) === null) { localStorage.setItem(k, v); n++; }
      }
      localStorage.setItem(DONE_KEY, String(Date.now()));
      if (n && first) sessionStorage.setItem(NOTE_KEY, '1');
    };
    store().catch(() => {}).then(() => location.reload());
    return;
  }
  let done = false, tried = false;
  try { done = !!localStorage.getItem(DONE_KEY); tried = !!sessionStorage.getItem(TRIED_KEY); } catch (e) { return; }
  if (!done && !tried) {
    sessionStorage.setItem(TRIED_KEY, '1');
    hide();
    location.replace(FROM + pagePart(TO));
    return;
  }

  // Data just arrived: say so once.
  if (sessionStorage.getItem(NOTE_KEY)) {
    sessionStorage.removeItem(NOTE_KEY);
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'status');
      el.textContent = 'MapleTools has a new address. Everything you had saved on the old one was brought over.';
      el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;max-width:min(92vw,560px);'
        + 'padding:12px 16px;border-radius:12px;background:var(--panel,#1b2240);color:var(--text,#fff);'
        + 'border:1px solid var(--accent,#2dd4bf);box-shadow:0 8px 24px rgba(0,0,0,.35);font:14px/1.4 system-ui,sans-serif;cursor:pointer';
      el.title = 'Click to close';
      el.addEventListener('click', () => el.remove());
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 12000);
    });
  }
})();
