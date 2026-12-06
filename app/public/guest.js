'use strict';
// Guest (listen-only) page: same look as the host's app. Browse what was shared, play it, use the graph,
// add songs (if the link allows), and listen along with the host — or let the host listen along with you.
(() => {
  // ------------------------------------------------------------ basics
  const ICONS = {
    play: '<path d="M7 4.5v15l13-7.5z"/>',
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>',
    next: '<path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/>',
    prev: '<path d="M19 5L9 12l10 7z"/><path d="M5 5v14"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    graph: '<circle cx="5" cy="6" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M6.2 8.3l4.6 7.4M17 7.3l-4 8.4M7.5 5.8l8-.6"/>',
    download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    volume: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    queue: '<path d="M3 6h13M3 12h13M3 18h8"/><path d="M17 15v6l5-3z"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
  };
  const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const $ = (s) => document.querySelector(s);
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return el;
  }
  const ic = (n) => h('span', { html: icon(n), style: { display: 'contents' } });
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const fmtLong = (s) => { const m = Math.round((s || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const until = (t) => {
    const m = Math.max(0, Math.round((t - Date.now()) / 6e4));
    return m >= 1440 ? plural(Math.round(m / 1440), 'day') : m >= 60 ? `${Math.round(m / 60)} hr` : `${m} min`;
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('g.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('g.' + k, JSON.stringify(v)); } catch {} },
  };
  function toast(msg, err) {
    const t = h('div', { class: 'toast' + (err ? ' err' : '') }, msg);
    $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
  }

  // The link token lives in the address (/g/<token>), so no cookies are needed. Older pages use '/' + cookie.
  const BASE = (location.pathname.match(/^\/g\/[\w-]{16,64}/) || [''])[0];
  const DEVICE = store.get('device', null) || (() => { const d = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8); store.set('device', d); return d; })();
  const UA = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const SAFARI = IOS || (/Safari\//.test(UA) && !/Chrome|Chromium|Edg|Firefox/.test(UA));
  const api = (p) => BASE + p;
  async function req(method, p, body) {
    const r = await fetch(api(p), {
      method, cache: 'no-store',
      headers: { 'X-Device': DEVICE, ...(method === 'POST' ? { 'Content-Type': 'application/json', 'X-Requested-With': 'music' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) { expired(); throw new Error('This link has expired'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: r.status });
    return data;
  }
  const get = (p) => req('GET', p);
  const post = (p, b) => req('POST', p, b);
  let dead = false;
  function expired() {
    if (dead) return;
    dead = true; S.follow = false;
    try { es?.close(); } catch {}
    clearTimeout(pollTimer); clearTimeout(fixTimer);
    pauseAudio(); audio.removeAttribute('src'); audio.load();
    $('#content').replaceChildren(h('div', { class: 'empty', style: { paddingTop: '20vh' } }, h('h3', null, 'This link has stopped working'), 'It expired or was turned off. Ask whoever sent it for a new one.'));
    $('#sidebar').replaceChildren(h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }), 'Melodic'));
    for (const b of document.querySelectorAll('#player button, #player input')) b.disabled = true;
    P.title.textContent = 'Nothing playing'; P.artist.textContent = '';
  }

  // ------------------------------------------------------------ audio format (smaller = starts faster far away)
  // Opus 64k in WebM where it's reliable (Chrome, Android, Firefox, Edge); AAC 96k for Safari/iOS.
  // Data saver (Opus 40k / AAC 64k) switches on by itself after repeated buffering, or by hand.
  const OPUS = !SAFARI && !!new Audio().canPlayType('audio/webm; codecs="opus"');
  const conn = navigator.connection || {};
  let lowData = store.get('lowData', !!conn.saveData || /2g|3g/.test(conn.effectiveType || '') || (conn.downlink > 0 && conn.downlink < 1.5));
  const fmtParam = () => (OPUS ? 'opus' : 'aac') + (lowData ? '-lo' : '');
  // while listening along with another guest, say who: the server then lets us play their song too
  const withParam = () => (S.follow && S.follow !== 'host' ? `w=${encodeURIComponent(S.follow)}` : '');
  const streamUrl = (id) => api(`/api/g/tracks/${id}/stream?f=${fmtParam()}${withParam() ? '&' + withParam() : ''}`);
  const coverUrl = (id) => api(`/api/g/tracks/${id}/cover${withParam() ? '?' + withParam() : ''}`);

  const noCover = new Set();
  function coverEl(id, cls = 'cover') {
    const d = h('div', { class: cls });
    if (!id || noCover.has(id)) { d.classList.add('ph'); return d; }
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', src: coverUrl(id) });
    img.onerror = () => { noCover.add(id); img.remove(); d.classList.add('ph'); };
    d.append(img);
    return d;
  }

  // ------------------------------------------------------------ state
  const S = { lib: null, tracks: new Map(), view: { type: 'all' }, q: '', queue: [], qi: -1, shuffle: false, follow: false, live: null };
  const audio = new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  audio.hidden = true;
  document.body.append(audio);
  let currentId = null;
  let ourPause = 0;
  const pauseAudio = () => { ourPause = Date.now(); audio.pause(); };

  // ------------------------------------------------------------ clock sync (NTP-style) so "where the host is" is exact
  let offset = 0, bestRtt = Infinity;
  async function syncClock(samples = 3) {
    bestRtt = Infinity;
    for (let i = 0; i < samples; i++) {
      const t0 = Date.now();
      let r;
      try { r = await get('/api/g/ping'); } catch { return; }
      const t1 = Date.now(), rtt = t1 - t0;
      if (rtt < bestRtt) { offset = r.now - (t0 + t1) / 2; bestRtt = rtt; } // the lowest-RTT sample is the most accurate
    }
    S.rtt = bestRtt;
  }
  const serverNow = () => Date.now() + offset;

  // ------------------------------------------------------------ player
  const P = {};
  function buildPlayer() {
    const btn = (n, cls, label, fn) => h('button', { class: 'ctrl ' + cls, html: icon(n), 'aria-label': label, title: label, onclick: fn });
    P.cover = h('div', { class: 'cover ph' });
    P.title = h('div', { class: 'np-title' }, 'Nothing playing');
    P.artist = h('div', { class: 'np-artist' }, '');
    P.shuffle = btn('shuffle', 'opt', 'Shuffle', () => { S.shuffle = !S.shuffle; P.shuffle.classList.toggle('on', S.shuffle); toast(S.shuffle ? 'Shuffle on' : 'Shuffle off'); });
    P.prev = btn('prev', '', 'Previous', () => step(-1));
    P.play = btn('play', 'play', 'Play', togglePlay);
    P.next = btn('next', '', 'Next', () => step(1));
    const V = window.makeVolume({ audio, h, icon, get: store.get, set: store.set });
    P.cur = h('span', null, '0:00'); P.dur = h('span', null, '0:00');
    P.seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Seek' });
    let seeking = false;
    P.seek.addEventListener('input', () => { seeking = true; P.seek.style.setProperty('--p', P.seek.value / 10 + '%'); if (audio.duration) P.cur.textContent = fmt((P.seek.value / 1000) * audio.duration); });
    P.seek.addEventListener('change', () => { seeking = false; if (!audio.duration) return; const at = (P.seek.value / 1000) * audio.duration; if (S.follow) command('seek', { position: at }); else audio.currentTime = at; });
    P.isSeeking = () => seeking;
    const right = h('div', { class: 'right' }, V.deskIcon, V.desk);
    $('#player').replaceChildren(
      h('div', { class: 'np' }, P.cover, h('div', { class: 'np-text' }, P.title, P.artist)),
      h('div', { class: 'center' }, h('div', { class: 'controls' }, P.shuffle, P.prev, P.play, P.next, V.button), h('div', { class: 'seek' }, P.cur, P.seek, P.dur)),
      right);
  }
  const extra = new Map(); // songs the host played for us that aren't in our shared list
  function trackInfo(id) { const L = lead(); return S.tracks.get(id) || extra.get(id) || (L?.trackId === id ? L : null) || (S.live?.trackId === id ? S.live : null); }
  function setNow(id) {
    const t = trackInfo(id);
    P.title.textContent = t ? t.title : 'Nothing playing';
    P.artistText = t ? t.artist || '' : '';
    P.artist.textContent = P.artistText;
    const c = coverEl(id); P.cover.replaceWith(c); P.cover = c;
    document.title = t ? `${t.title} · Melodic` : 'Melodic';
    if ('mediaSession' in navigator && t) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || '', artwork: noCover.has(id) ? [] : [{ src: new URL(coverUrl(id), location.href).href, sizes: '600x600', type: 'image/jpeg' }] }); } catch {}
    }
    for (const row of document.querySelectorAll('.track[data-id]')) row.classList.toggle('playing', row.dataset.id === id);
  }
  function load(id, at = 0, autoplay = true) {
    currentId = id;
    if (S.view.type === 'queue' && !S.follow) setTimeout(render);
    audio.playbackRate = 1;
    audio.src = streamUrl(id);
    if (at > 0.3) audio.addEventListener('loadedmetadata', () => { try { audio.currentTime = at; } catch {} }, { once: true });
    if (autoplay) audio.play().catch(() => { if (document.hidden) bgPaused = true; else toast('Tap play to start'); });
    setNow(id);
    warmNext();
  }
  // Listening along is a shared session: while following, play/pause/seek/skip and picking a song are sent to
  // the host and both players follow. Only Stop (in the live card) leaves.
  let pending = null; // our last command, until the host's state reflects it
  function command(action, extra = {}) {
    pending = { action, ...extra, from: currentId, until: Date.now() + 6000 };
    post('/api/g/control', { action, ...extra }).catch((e) => { pending = null; toast(e.message, true); if (S.follow) syncNow(false); });
    if (action === 'pause') pauseAudio();
    else if (action === 'play') audio.play().catch(() => {});
    else if (action === 'seek') { try { audio.currentTime = extra.position; } catch {} }
    else loading(true);
  }
  function pendingBlocks(L) { // ignore host updates that predate our command
    if (!pending) return false;
    const done = pending.action === 'pause' ? L.paused : pending.action === 'play' ? !L.paused
      : pending.action === 'seek' ? Math.abs(liveTarget() - pending.position) < 1.5
      : pending.action === 'track' ? L.trackId === pending.trackId : L.trackId !== pending.from;
    if (done || Date.now() > pending.until) { pending = null; return false; }
    return true;
  }
  // what the list you're playing from is called ("Next from: Chill")
  function viewName() {
    const v = S.view;
    if (S.q.trim()) return `Search “${S.q.trim()}”`;
    if (v.type === 'pl') return S.lib.playlists.find((p) => p.id === v.id)?.name || 'Playlist';
    if (v.type === 'tag') return '#' + v.tag;
    if (v.type === 'queue') return S.ctx || 'Your queue';
    if (v.type === 'graph') return 'Graph';
    return S.lib.scope.type === 'playlist' ? S.lib.scope.name : 'All songs';
  }
  // Tapping a song plays that list from there, but songs queued by hand stay queued: they play right after it,
  // then the list carries on (like Spotify).
  function playList(ids, i, ctx = viewName()) {
    if (S.follow) { command('track', { trackId: ids[i], queue: ids.slice(0, 500), ctx }); return; }
    const keep = queuedBlock();
    const k = keep.indexOf(ids[i]); if (k >= 0) keep.splice(k, 1);
    S.ctx = ctx;
    const same = ids[i] === currentId && audio.src;
    if (S.shuffle && !same) { const first = ids[i]; ids = [first, ...ids.filter((_, j) => j !== i).sort(() => Math.random() - 0.5)]; i = 0; }
    S.queue = [...ids]; S.qi = i; S.queue.splice(i + 1, 0, ...keep); added = keep;
    if (same) { if (audio.paused) audio.play().catch(() => {}); report(); return; } // don't restart it
    load(ids[i]);
  }
  // Play next / Add to queue. Queued songs play after the current one in the order they were added, then the list
  // carries on. While listening along, they go into the shared queue (the player at the front of the group).
  let added = [];
  function queuedBlock() { // the hand-queued songs waiting right after the current one
    const left = [...added], out = [];
    for (let at = S.qi + 1; at < S.queue.length; at++) { const k = left.indexOf(S.queue[at]); if (k < 0) break; left.splice(k, 1); out.push(S.queue[at]); }
    return out;
  }
  const queueSpot = (next) => S.qi + 1 + (next ? 0 : queuedBlock().length);
  function jumpTo(i) { // tapping a song further down Up next: the hand-queued songs stay queued
    const keep = queuedBlock();
    if (i > S.qi + keep.length) { S.queue.splice(S.qi + 1, keep.length); i -= keep.length; S.qi = i; S.queue.splice(i + 1, 0, ...keep); }
    else { added = keep.slice(i - S.qi); S.qi = i; } // tapped one of the queued songs: the ones before it are skipped
    load(S.queue[S.qi]);
  }
  function removeAt(at) {
    if (at <= S.qi || at >= S.queue.length) return;
    if (at <= S.qi + queuedBlock().length) added.splice(added.indexOf(S.queue[at]), 1);
    S.queue.splice(at, 1); report();
    if (S.view.type === 'queue') render();
  }
  function enqueueLocal(id, next) {
    if (!currentId || !S.queue.length) { S.queue = [id]; S.qi = 0; added = []; load(id); return false; }
    S.queue.splice(queueSpot(next), 0, id);
    added.push(id);
    warmNext(); report();
    if (S.view.type === 'queue') render();
    return true;
  }
  function enqueue(id, next) {
    const t = trackInfo(id);
    if (S.follow) {
      post('/api/g/control', { action: 'queue', trackId: id, next })
        .then(() => toast(next ? `“${t.title}” plays next for everyone` : `Added “${t.title}” to the shared queue`)).catch((e) => toast(e.message, true));
      return;
    }
    if (enqueueLocal(id, next)) toast(next ? `“${t.title}” plays next` : `Added “${t.title}” to your queue`);
  }
  let menuEl = null;
  const closeMenu = () => { menuEl?.remove(); menuEl = null; document.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); };
  function openMenu(e, items) {
    e.stopPropagation();
    closeMenu();
    menuEl = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map((it) =>
      h('button', { role: 'menuitem', onclick: () => { closeMenu(); it.action(); } }, h('span', { html: icon(it.icon) }), it.text)));
    document.body.append(menuEl);
    const r = e.currentTarget.getBoundingClientRect(), mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    let y = r.bottom + 4;
    if (y + mh > innerHeight - 8) y = Math.max(8, r.top - 4 - mh);
    menuEl.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + 'px';
    menuEl.style.top = y + 'px';
    menuEl.querySelector('button')?.focus({ preventScroll: true });
    setTimeout(() => document.addEventListener('pointerdown', outside, true));
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuEl) closeMenu(); });
  const songMenu = (e, id) => openMenu(e, [
    { text: S.follow ? 'Play next (for everyone)' : 'Play next', icon: 'next', action: () => enqueue(id, true) },
    { text: S.follow ? 'Add to shared queue' : 'Add to queue', icon: 'queue', action: () => enqueue(id, false) },
    S.lib.canTag && S.tracks.has(id) ? { text: 'Tags…', icon: 'hash', action: () => tagEditor(id) } : null,
  ]);
  function step(d) {
    if (S.follow) { command(d > 0 ? 'next' : 'prev'); return; }
    if (!S.queue.length) return;
    if (d < 0 && audio.currentTime > 3) { audio.currentTime = 0; return; }
    const keep = queuedBlock();
    if (d > 0 && keep.length) added.splice(added.indexOf(keep[0]), 1); // the next queued song is playing now
    if (d < 0 && S.qi > 0) { S.queue.splice(S.qi + 1, keep.length); S.queue.splice(S.qi, 0, ...keep); } // going back: queued songs still come right after
    S.qi = (S.qi + d + S.queue.length) % S.queue.length;
    load(S.queue[S.qi]);
  }
  function togglePlay() {
    if (!audio.src) { const ids = visibleIds(); if (ids.length) playList(ids, 0); return; }
    if (S.follow) { command(audio.paused ? 'play' : 'pause'); return; }
    if (audio.paused) audio.play().catch(() => {}); else pauseAudio();
  }
  const warmed = new Set();
  function warmNext() { // have the server prepare the next song's compact copy
    const nx = S.queue.length && !S.follow ? S.queue[(S.qi + 1) % S.queue.length] : null;
    if (nx && !warmed.has(nx + fmtParam())) { warmed.add(nx + fmtParam()); fetch(streamUrl(nx), { headers: { Range: 'bytes=0-1' } }).catch(() => {}); }
  }

  // buffering: say so (so nobody taps again and restarts the song) and fall back to data saver if it keeps happening
  const loading = (on) => { P.artist.textContent = on ? 'Loading…' : P.artistText || ''; P.artist.classList.toggle('loading', on); };
  let stalls = [], started = false;
  audio.addEventListener('loadstart', () => { loading(true); started = false; });
  audio.addEventListener('waiting', () => {
    loading(true);
    if (!started || audio.seeking) return; // only count stalls in the middle of playback
    stalls = [...stalls.filter((t) => Date.now() - t < 90000), Date.now()];
    if (stalls.length >= 2 && !lowData) setLowData(true, true);
  });
  audio.addEventListener('playing', () => { loading(false); started = true; });
  audio.addEventListener('canplay', () => { if (audio.paused) loading(false); });
  audio.addEventListener('error', () => { loading(false); if (audio.src && currentId) toast("Couldn't load this song. Check your connection.", true); });
  function setLowData(on, auto) {
    lowData = on; store.set('lowData', on); stalls = [];
    if (auto) toast('Slow connection: switched to data saver');
    renderSidebar();
    if (currentId && audio.src) { const at = audio.currentTime, playing = !audio.paused; load(currentId, at, playing); }
  }

  audio.addEventListener('play', () => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; P.play.innerHTML = icon('pause'); P.play.setAttribute('aria-label', 'Pause'); });
  audio.addEventListener('pause', () => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; P.play.innerHTML = icon('play'); P.play.setAttribute('aria-label', 'Play'); });
  audio.addEventListener('timeupdate', () => {
    if (P.isSeeking()) return;
    P.cur.textContent = fmt(audio.currentTime); P.dur.textContent = fmt(audio.duration || trackInfo(currentId)?.duration);
    const p = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0;
    P.seek.value = p; P.seek.style.setProperty('--p', p / 10 + '%');
    if ('mediaSession' in navigator && audio.duration && isFinite(audio.duration)) {
      try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: 1 }); } catch {}
    }
  });
  audio.addEventListener('ended', () => { if (S.follow) syncNow(true); else step(1); });
  if ('mediaSession' in navigator) {
    const set = (a, fn) => { try { navigator.mediaSession.setActionHandler(a, fn); } catch {} };
    set('play', () => { if (audio.paused) togglePlay(); });
    set('pause', () => { if (!audio.paused) togglePlay(); });
    set('nexttrack', () => step(1));
    set('previoustrack', () => step(-1));
    set('seekto', (d) => { if (S.follow) command('seek', { position: d.seekTime }); else audio.currentTime = d.seekTime; });
  }

  // ------------------------------------------------------------ tell the host what we play (so they can listen along)
  let lastReport = 0, pausedAt = 0, settleTimer = 0;
  // the instant playback starts the position is ~0.1 s early (output still spinning up): re-report once settled
  const settle = () => { clearTimeout(settleTimer); settleTimer = setTimeout(() => { if (!audio.paused && !S.follow) report(); }, 1500); };
  function report() {
    if (!S.lib?.listenAlong) return;
    lastReport = Date.now();
    // only a real refusal ends it; a dropped connection or a restarting server is just tried again on the next beat
    if (S.follow) return post('/api/g/state', { following: S.follow }).catch((e) => { if (S.follow && e.status >= 400 && e.status < 500) { stopFollow(); toast(e.message, true); } });
    if (!currentId) return;
    post('/api/g/state', { trackId: currentId, position: audio.currentTime || 0, paused: audio.paused, at: serverNow(), upNext: S.queue.slice(S.qi + 1, S.qi + 16), queued: queuedBlock().length, ctx: S.ctx || '', q: 3 }).catch(() => {});
  }
  audio.addEventListener('playing', () => { report(); settle(); });
  audio.addEventListener('seeked', () => { if (!S.follow) { report(); settle(); } });
  audio.addEventListener('pause', () => {
    pausedAt = Date.now(); if (!S.follow) report();
    if (document.hidden && Date.now() - ourPause > 1500 && !audio.ended) bgPaused = true;
  });
  // heartbeat; a paused song stays visible to the host for 3 minutes
  setInterval(() => { if ((!audio.paused || S.follow || (currentId && Date.now() - pausedAt < 18e4)) && Date.now() - lastReport > (S.live?.listeners?.length ? 6000 : 14000)) report(); }, 2000);

  // ------------------------------------------------------------ listen along with the host
  // Updates are pushed (server-sent events), so a pause arrives in about one network trip instead of a poll interval.
  // Drift is corrected the way Jellyfin's SyncPlay does it: small drift -> nudge playback speed (inaudible), big -> seek.
  let es = null, pollTimer = 0, lastEvent = 0, ctlSeen = null, lastQ = '';
  function takeControl(c) {
    if (!c?.seq) return;
    if (ctlSeen == null) { ctlSeen = c.seq; return; } // first contact: don't replay an old command
    if (c.seq <= ctlSeen) return;
    ctlSeen = c.seq;
    onControl(c);
  }
  // a newer version was deployed: reload by itself while hidden and idle, otherwise offer a Reload button
  let build0 = null, updShown = false;
  function checkBuild(b) {
    if (!b) return;
    if (!build0) { build0 = b; return; }
    if (b === build0 || updShown) return;
    if (document.hidden && audio.paused && !S.follow) { location.reload(); return; }
    updShown = true;
    document.body.append(h('div', { class: 'update-bar', role: 'status' }, h('span', null, 'Melodic was updated.'), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload')));
  }
  function applyControls(d) { // every recent command, oldest first; on first contact just remember where we are
    const list = (d.controls || (d.control ? [d.control] : [])).filter((c) => c?.seq).sort((a, b) => a.seq - b.seq);
    if (ctlSeen == null) { ctlSeen = list.length ? list[list.length - 1].seq : 0; return; }
    for (const c of list) takeControl(c);
  }
  function onLive(L) {
    L.recvAt = lastEvent = Date.now();
    applyControls(L); checkBuild(L.build);
    S.live = L;
    if (S.view.type === 'queue' && S.follow) { const ld = lead(); const k = JSON.stringify([ld?.upNext || [], Math.min(ld?.queued || 0, (ld?.upNext || []).length), ld?.ctx]); if (k !== lastQ) { lastQ = k; setTimeout(render); } }
    if (S.follow === 'host' && L.withYou) stopFollow(); // the host follows us: don't follow each other in a loop
    renderLive();
    if (S.follow) syncNow(false);
  }
  // The host is listening along with us and pressed something: do it here (our player leads).
  function onControl(c) {
    const who = !c.from || c.from === 'host' ? 'The host' : c.from;
    if (c.action === 'pause') { pauseAudio(); toast(`${who} paused`); }
    else if (c.action === 'play') { audio.play().catch(() => toast('Tap play to resume', true)); }
    else if (c.action === 'seek') { try { audio.currentTime = c.position; } catch {} }
    else if (c.action === 'next' || c.action === 'prev') { if (S.queue.length) step(c.action === 'next' ? 1 : -1); }
    else if (c.action === 'track' && c.track) {
      if (!S.tracks.has(c.track.id)) extra.set(c.track.id, c.track);
      const q = c.queue?.length ? c.queue : [c.track.id];
      playList(q, Math.max(0, q.indexOf(c.track.id)), c.ctx ? `${c.ctx} (${who})` : `${who}'s pick`); // with their own Shuffle setting
      toast(`${who} played “${c.track.title}”`);
    } else if (c.action === 'jump') {
      const want = S.qi + 1 + (c.offset || 0);
      const at = S.queue[want] === c.trackId ? want : S.queue.indexOf(c.trackId, S.qi + 1);
      if (at > S.qi) jumpTo(at);
    } else if (c.action === 'remove') { // someone listening along took a song out of the shared Up next
      const want = S.qi + 1 + (c.offset || 0);
      const at = S.queue[want] === c.trackId ? want : S.queue.indexOf(c.trackId, S.qi + 1);
      if (at > S.qi) { const t = trackInfo(c.trackId); removeAt(at); if (t) toast(`${who} removed “${t.title}” from the queue`); }
    } else if (c.action === 'queue' && c.track) {
      if (!S.tracks.has(c.track.id)) extra.set(c.track.id, c.track);
      enqueueLocal(c.track.id, c.next);
      toast(`${who} ${c.next ? 'is playing' : 'queued'} “${c.track.title}”${c.next ? ' next' : ''}`);
    }
  }
  function connectLive() {
    openStream();
    const poll = async () => {
      // While listening together (either direction) we also check in every 4 s, so a pause still lands if the
      // push connection silently died (cellular handover, Safari in the background).
      clearTimeout(pollTimer);
      const pushDead = () => !es || es.readyState !== 1 || Date.now() - lastEvent > 25000;
      const together = S.follow || S.live?.listeners?.length;
      if (together || pushDead()) {
        try { onLive(await get('/api/g/live')); } catch {}
        if (window.EventSource && (!es || es.readyState === 2 || Date.now() - lastEvent > 25000)) openStream();
      }
      // decide the next check-in from what we know *now*: quick while together or while the push link is down
      pollTimer = setTimeout(poll, S.follow || S.live?.listeners?.length || pushDead() ? 4000 : 15000);
    };
    S.refresh = poll;
    poll();
  }
  function openStream() {
    if (!window.EventSource || dead) return;
    try { es?.close(); } catch {}
    lastEvent = Date.now();
    {
      es = new EventSource(api(`/api/g/events?d=${DEVICE}`));
      es.addEventListener('live', (e) => { try { onLive(JSON.parse(e.data)); } catch {} });
      es.addEventListener('revoked', expired);
      es.addEventListener('control', (e) => { try { lastEvent = Date.now(); takeControl(JSON.parse(e.data)); } catch {} });
      es.addEventListener('hb', () => { lastEvent = Date.now(); });
    }
  }
  function lead() {
    const L = S.live;
    if (!L || !S.follow) return null;
    if (S.follow === 'host') return L.active ? L : null;
    const p = (L.people || []).find((x) => x.id === S.follow);
    if (!p) return null;
    if (p.following) return L.active ? L : null; // they're listening along with the host, so we are too
    if (!p.trackId) return null;
    p.active = true; p.now = L.now; // the same object, so a song taken out of Up next stays out until the next update
    return p;
  }
  function liveTarget() {
    const L = lead();
    if (!L) return 0;
    if (L.paused) return L.position;
    const t = L.position + (serverNow() - L.now) / 1000;
    return L.duration ? Math.min(t, L.duration) : t;
  }
  let fixTimer = 0;
  const follower = window.makeFollowSync(audio);
  function syncNow(fromGesture) {
    const L = lead();
    if (!L) {
      if (S.follow && S.follow !== 'host' && S.live) {
        if (S.live.up && serverNow() - S.live.up < 90000) return; // the server just restarted: they'll be back in a moment
        const who = S.followLabel;
        stopFollow(); pauseAudio(); toast(`${who} stopped playing`); return;
      }
      if (!audio.paused) pauseAudio();
      return;
    }
    if (pendingBlocks(L)) return;
    const target = liveTarget();
    if (currentId !== L.trackId) { const gen = followGen; load(L.trackId, target + 0.3, !L.paused); if (gen === followGen) correctDrift(); return; }
    if (L.paused) { if (!audio.paused) pauseAudio(); if (Math.abs(audio.currentTime - target) > 0.5) audio.currentTime = target; return; }
    correctDrift();
    if (audio.paused) audio.play().catch(() => { if (!fromGesture) toast('Tap Listen along to resume'); });
  }
  function correctDrift() {
    clearTimeout(fixTimer);
    if (!S.follow) { audio.playbackRate = 1; return; }
    const L = lead();
    const ok = !!(L && !L.paused && currentId === L.trackId && !pending);
    const st = follower.check(ok ? liveTarget() : null, L?.trackId);
    S.drift = st.drift;
    if (ok && !audio.paused && st.inSync !== S.inSync) { S.inSync = st.inSync; renderLive(); }
    fixTimer = setTimeout(correctDrift, 700);
  }
  let followGen = 0;
  function startFollow(target = 'host', label = 'The host') {
    const gen = ++followGen;
    S.follow = target; S.followLabel = label; S.queue = []; S.inSync = false; follower.reset(); renderLive(); syncNow(true);
    if (S.view.type === 'queue') { lastQ = ''; render(); } // Up next turns into the shared queue
    syncClock(4).then(() => { if (S.follow && gen === followGen) syncNow(true); });
    report();
  }
  function stopFollow() { if (!S.follow) return; followGen++; pending = null; S.follow = false; audio.playbackRate = 1; clearTimeout(fixTimer); renderLive(); report(); if (S.view.type === 'queue') render(); }
  setInterval(() => { if (S.follow && !document.hidden) syncClock(3); }, 60000);
  addEventListener('online', () => { syncClock(3); S.refresh?.(); });
  addEventListener('pageshow', (e) => { if (e.persisted) S.refresh?.(); });

  const liveBox = h('div', { class: 'live' });
  const peopleBox = h('div', { class: 'g-people' });
  function renderPeople() {
    const L = S.live;
    const people = (S.lib.listenAlong && L?.people) || [];
    // the front of our group: us if nobody we follow, else whoever the person we follow is listening with
    const followed = S.follow && S.follow !== 'host' ? people.find((x) => x.id === S.follow) : null;
    const myRoot = !S.follow ? L?.me : followed ? followed.via?.id || followed.id : null;
    peopleBox.replaceChildren(...people.slice(0, 8).map((p) => {
      const on = S.follow === p.id;
      const who = p.multi ? `${p.label} · ${p.device}` : p.label;
      const withMe = !!p.via && p.via.id === L.me;
      const sameGroup = !on && !withMe && !!myRoot && (p.via?.id === myRoot || p.id === myRoot);
      const song = `${p.paused ? 'Paused · ' : ''}${p.title}${p.artist ? ' — ' + p.artist : ''}`;
      // who they're with goes first, so a long song title can't cut it off
      const what = p.following ? 'Listening along with the host'
        : withMe ? 'Listening along with you · can control your music'
        : sameGroup ? `Listening together with you · ${song}`
        : p.via ? `With ${p.via.label} · ${song}` : song;
      const state = p.paused ? 'paused' : S.inSync ? 'in sync' : 'syncing…';
      const btn = on ? h('button', { class: 'btn', title: 'Stop listening together', onclick: () => { stopFollow(); pauseAudio(); } }, 'Leave')
        : p.following || withMe || sameGroup ? null
        : h('button', { class: 'btn primary', onclick: () => startFollow(p.id, who) }, ic('radio'), 'Listen along');
      return h('div', { class: 'friend' + (on || sameGroup || withMe ? ' on' : '') + (p.paused && !on ? ' idle' : '') }, h('span', { class: 'live-dot' }),
        h('div', { class: 'txt' }, h('div', { class: 'who' }, on ? `Listening together with ${who} · ${state}` : who), h('div', { class: 'what' }, what)), btn);
    }));
  }
  function renderLive() {
    const L = S.live;
    renderPeople();
    if (!S.lib.listenAlong) { liveBox.replaceChildren(); return; }
    if (!L?.active) {
      liveBox.className = 'live idle';
      liveBox.replaceChildren(h('span', { class: 'live-dot' }), h('div', { class: 'live-text' },
        h('div', { class: 'eyebrow' }, 'Listen along'), h('div', { class: 'sub' }, 'Nothing is playing on the other side right now. This updates by itself.')));
      return;
    }
    const withHost = S.follow === 'host';
    liveBox.className = 'live' + (withHost || L.withYou ? ' on' : '');
    const action = L.withYou ? null : withHost
      ? h('button', { class: 'btn', title: 'Stop listening together', onclick: () => { stopFollow(); pauseAudio(); } }, 'Leave')
      : h('button', { class: 'btn primary', onclick: () => startFollow('host') }, ic('radio'), 'Listen along');
    liveBox.replaceChildren(...[
      coverEl(L.cover ? L.trackId : null, 'cover live-cover'),
      h('div', { class: 'live-text' },
        h('div', { class: 'eyebrow' }, h('span', { class: 'live-dot' }), L.withYou ? 'Listening together · host follows you' : withHost ? (L.paused ? 'Listening together · paused' : S.inSync ? 'Listening together · in sync' : 'Listening together · syncing…') : L.paused ? 'Paused' : 'Playing now'),
        h('div', { class: 'np-title' }, L.title), h('div', { class: 'np-artist' }, L.artist || '')),
      action,
    ].filter(Boolean));
  }

  // ------------------------------------------------------------ background playback help
  let bgPaused = false;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    S.refresh?.();
    if (S.follow) syncClock(2);
    if (bgPaused) { bgPaused = false; showBgTip(); }
  });
  function showBgTip() {
    if (document.querySelector('.g-tip')) return;
    const android = /Android/i.test(UA);
    const how = standalone ? 'Your phone paused the music in the background. Check that battery saver is off for this app.'
      : android ? 'Your browser paused the music when you left this page. To keep it playing with the screen off, open this link in Chrome (⋮ menu → Open in Chrome), then ⋮ → Add to Home screen.'
      : 'Your browser paused the music when you left this page. Open this link in Safari, then Share → Add to Home Screen, to keep it playing with the screen off.';
    const tip = h('div', { class: 'g-tip' }, h('div', null, how), h('button', { class: 'btn', onclick: () => tip.remove() }, 'OK'));
    $('#content').prepend(tip);
  }

  // ------------------------------------------------------------ navigation + sidebar
  const app = $('#app');
  const mainEl = $('#main');
  const go = (view) => { S.view = view; app.classList.remove('nav-open'); render(); mainEl.scrollTop = 0; };
  const hasTag = (t, tag) => t.tags.some((x) => x === tag || x.startsWith(tag + '/'));
  function visibleIds() {
    const lib = S.lib, v = S.view;
    let l = v.type === 'pl' ? (lib.playlists.find((p) => p.id === v.id)?.trackIds || []).map((id) => S.tracks.get(id)).filter(Boolean)
      : v.type === 'tag' ? lib.tracks.filter((t) => hasTag(t, v.tag)) : lib.tracks;
    const qq = S.q.trim().toLowerCase();
    if (qq) l = lib.tracks.filter((t) => `${t.title} ${t.artist} ${t.album} ${t.tags.map((x) => '#' + x).join(' ')}`.toLowerCase().includes(qq));
    return l.map((t) => t.id);
  }
  function renderSidebar() {
    const lib = S.lib, v = S.view;
    const nav = (view, lead, label, count, active) => h('button', { class: 'nav-item' + (active ? ' active' : ''), onclick: () => { S.q = ''; $('#search').value = ''; go(view); } },
      typeof lead === 'string' ? ic(lead) : lead, h('span', { class: 'label' }, label), count != null ? h('span', { class: 'count' }, count) : null);
    const section = (label) => h('div', { class: 'nav-section' }, label);
    const tops = [...new Set(lib.tracks.flatMap((t) => t.tags.map((x) => x.split('/')[0])))].sort();
    const noQ = !S.q;
    $('#sidebar').replaceChildren(...[
      h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }), 'Melodic'),
      h('div', { class: 'g-shared' }, h('div', { class: 'eyebrow' }, 'Shared with you'),
        h('div', { class: 'g-shared-name' }, lib.scope.type === 'playlist' ? lib.scope.name : 'Whole library'),
        h('div', { class: 'sub' }, `Link works for ${until(lib.expiresAt)}`),
        lib.canTag ? h('div', { class: 'sub g-can' }, 'You can tag songs: tap # Tag on any song') : null),
      nav({ type: 'all' }, 'music', 'All songs', lib.tracks.length, noQ && v.type === 'all'),
      nav({ type: 'queue' }, 'queue', 'Up next', null, noQ && v.type === 'queue'),
      nav({ type: 'graph' }, 'graph', 'Graph', null, noQ && v.type === 'graph'),
      lib.playlists.length ? section('Playlists') : null,
      lib.playlists.map((p) => nav({ type: 'pl', id: p.id }, 'list', p.name, p.trackIds.length, noQ && v.type === 'pl' && v.id === p.id)),
      tops.length ? section('Tags') : null,
      h('div', { class: 'tag-tree' }, tops.map((tg) => nav({ type: 'tag', tag: tg }, h('span', { class: 'hash' }, '#'), tg, lib.tracks.filter((t) => hasTag(t, tg)).length, noQ && v.type === 'tag' && v.tag === tg))),
      h('div', { style: { flex: 1, minHeight: '16px' } }),
      h('label', { class: 'nav-item g-saver', title: 'Smaller audio for slow connections' },
        h('input', { type: 'checkbox', checked: lowData, onchange: (e) => setLowData(e.target.checked) }), h('span', { class: 'label' }, 'Data saver'),
        h('span', { class: 'count' }, OPUS ? (lowData ? 'Opus 40k' : 'Opus 64k') : (lowData ? 'AAC 64k' : 'AAC 96k'))),
    ].flat(Infinity).filter(Boolean));
  }

  // ------------------------------------------------------------ views
  function header({ eyebrow, title, sub, art, actions }) {
    return h('div', { class: 'view-head' }, art,
      h('div', { class: 'info' }, h('div', { class: 'eyebrow' }, eyebrow), h('h1', null, title), sub ? h('div', { class: 'sub' }, sub) : null,
        actions ? h('div', { class: 'actions' }, actions) : null));
  }
  const artBox = (n) => h('div', { class: 'art', html: icon(n) });
  const mosaic = (ids) => {
    const ok = ids.filter((id) => !noCover.has(id));
    if (!ok.length) return artBox('list');
    return h('div', { class: 'art mosaic' + (ok.length < 4 ? ' one' : '') }, (ok.length < 4 ? ok.slice(0, 1) : ok.slice(0, 4)).map((id) => coverEl(id)));
  };
  const playButtons = (ids) => [
    h('button', { class: 'btn primary play-big', html: icon('play'), title: 'Play', 'aria-label': 'Play', disabled: !ids.length, onclick: () => { S.shuffle = false; P.shuffle.classList.remove('on'); playList(ids, 0); } }),
    h('button', { class: 'btn', disabled: !ids.length, onclick: () => { S.shuffle = true; P.shuffle.classList.add('on'); playList(ids, Math.floor(Math.random() * ids.length)); } }, ic('shuffle'), 'Shuffle'),
  ];
  function trackList(ids) {
    if (!ids.length) return h('div', { class: 'empty' }, h('h3', null, 'No songs here'), S.q ? 'Try a different search.' : '');
    const canTag = !!S.lib.canTag;
    return h('div', { class: 'tracks' + (canTag ? ' can-tag' : '') }, ids.map((id, i) => {
      const t = S.tracks.get(id);
      return h('div', {
        class: 'track' + (id === currentId ? ' playing' : ''), 'data-id': id, tabindex: '0', role: 'button', 'aria-label': `Play ${t.title}${t.artist ? ' by ' + t.artist : ''}`,
        onclick: (e) => { if (!e.target.closest('.chip, .g-tagbtn, .g-more')) playList(ids, i); },
        onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); playList(ids, i); } },
      },
        h('span', { class: 'idx' }, i + 1),
        coverEl(id),
        h('div', { class: 't-main' }, h('div', { class: 't-title' }, t.title), h('div', { class: 't-artist' }, t.artist || 'Unknown artist')),
        h('div', { class: 't-tags' }, t.tags.slice(0, 4).map((tg) => h('button', { class: 'chip', type: 'button', onclick: () => go({ type: 'tag', tag: tg }) }, '#' + tg))),
        h('span', { class: 'dur' }, fmt(t.duration)),
        canTag ? h('button', { class: 'g-tagbtn', type: 'button', title: 'Add or remove tags', 'aria-label': `Tags for ${t.title}`, onclick: (e) => { e.stopPropagation(); tagEditor(id); } },
          ic('hash'), h('span', { class: 'lbl' }, 'Tag')) : null,
        h('button', { class: 'g-more', type: 'button', title: 'Play next, add to queue', 'aria-label': `More for ${t.title}`, 'aria-haspopup': 'menu', html: icon('more'), onclick: (e) => songMenu(e, id) }));
    }));
  }
  // Up next: your own queue, or the shared one while listening along
  function queueView() {
    const row = (it, i, opts = {}) => h('div', { class: 'track q-row' + (opts.now ? ' playing' : ''), 'data-id': it.id, role: opts.onPick ? 'button' : null, tabindex: opts.onPick ? '0' : null,
      onclick: (e) => { if (opts.onPick && !e.target.closest('button')) opts.onPick(); } },
      h('span', { class: 'idx' }, opts.now ? '▶' : i),
      coverEl(it.id),
      h('div', { class: 't-main' }, h('div', { class: 't-title' }, it.title), h('div', { class: 't-artist' }, it.artist || 'Unknown artist')),
      h('span', { class: 'dur' }, fmt(it.duration)),
      opts.onRemove ? h('button', { class: 'g-more', type: 'button', title: 'Remove from queue', 'aria-label': `Remove ${it.title} from queue`, html: icon('x'), onclick: opts.onRemove }) : h('span'));
    const sec = (t) => h('div', { class: 'section-title' }, t);
    if (S.follow) {
      const L = lead();
      const items = L?.upNext || [], n = Math.min(L?.queued || 0, items.length);
      lastQ = JSON.stringify([items, n, L?.ctx]);
      const pick = (it, k) => ({
        onPick: () => command('jump', { trackId: it.id, offset: k }),
        onRemove: (e) => { // gone from the list right away; the player at the front confirms in a moment
          e.stopPropagation();
          post('/api/g/control', { action: 'remove', trackId: it.id, offset: k }).catch((er) => { toast(er.message, true); lastQ = ''; render(); });
          if (L.upNext[k]?.id === it.id) { L.upNext.splice(k, 1); if (k < (L.queued || 0)) L.queued--; }
          render();
        },
      });
      return [header({ eyebrow: 'Listening together', title: 'Up next', art: artBox('queue'), sub: 'Everyone listening together hears this queue. Add songs with ⋯ on any song.' }),
        L?.trackId ? [sec('Now playing'), h('div', { class: 'tracks q-list' }, row({ id: L.trackId, title: L.title, artist: L.artist, duration: L.duration }, 0, { now: true }))] : null,
        n ? [sec('Next in queue'), h('div', { class: 'tracks q-list' }, items.slice(0, n).map((it, i) => row(it, i + 1, pick(it, i))))] : null,
        items.length > n ? [sec(`Next from: ${L?.ctx || 'their list'}`), h('div', { class: 'tracks q-list' }, items.slice(n).map((it, i) => row(it, n + i + 1, pick(it, n + i))))] : null,
        !n ? h('div', { class: 'empty', style: { padding: '24px 0' } }, 'Tap ⋯ on a song and choose Add to shared queue.') : null];
    }
    const n = queuedBlock().length;
    const items = S.queue.slice(S.qi + 1, S.qi + 101).map((id, k) => ({ ...trackInfo(id), id, at: S.qi + 1 + k }));
    const cur = currentId && trackInfo(currentId);
    const opts = (it) => ({
      onPick: () => jumpTo(it.at),
      onRemove: (e) => { e.stopPropagation(); removeAt(it.at); },
    });
    return [header({ eyebrow: 'Your queue', title: 'Up next', art: artBox('queue'), sub: 'Add songs with ⋯ on any song.' }),
      cur ? [sec('Now playing'), h('div', { class: 'tracks q-list' }, row({ ...cur, id: currentId }, 0, { now: true }))] : null,
      n ? [sec('Next in queue'), h('div', { class: 'tracks q-list' }, items.slice(0, n).map((it, i) => row(it, i + 1, opts(it))))] : null,
      items.length > n ? [sec(`Next from: ${S.ctx || 'your list'}`), h('div', { class: 'tracks q-list' }, items.slice(n).map((it, i) => row(it, n + i + 1, opts(it))))] : null,
      !items.length ? h('div', { class: 'empty' }, h('h3', null, 'Nothing up next'), 'Play a song, or tap ⋯ on a song and choose Add to queue.') : null];
  }
  // Add tags to a song. Tags added from this link can be taken off again here; everyone else's stay.
  function tagEditor(id) {
    const t = S.tracks.get(id);
    if (!t) return;
    const scrim = h('div', { class: 'scrim' });
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); render(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const chips = h('div', { class: 'g-tags' });
    const all = [...new Set(S.lib.tracks.flatMap((x) => x.tags))].sort();
    const listId = 'gtags' + Math.random().toString(36).slice(2, 7);
    const input = h('input', { class: 'input', placeholder: 'e.g. mood/chill', list: listId, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    const datalist = h('datalist', { id: listId }, all.map((x) => h('option', { value: x })));
    const draw = () => {
      const mine = new Set(S.lib.myTags[id] || []);
      chips.replaceChildren(...(t.tags.length ? t.tags.map((x) => h('span', { class: 'chip' + (mine.has(x) ? ' mine' : '') }, '#' + x,
        mine.has(x) ? h('button', { type: 'button', 'aria-label': `Remove #${x}`, title: 'Remove', onclick: () => save({ remove: [x] }) }, '×') : null))
        : [h('span', { class: 'sub' }, 'No tags yet')]));
    };
    async function save(change) {
      try {
        const r = await post('/api/g/tags', { trackId: id, ...change });
        t.tags = r.tags; S.lib.myTags[id] = r.mine;
        draw();
      } catch (e) { toast(e.message, true); }
    }
    const add = () => {
      const v = input.value.split(/,+/).map((x) => x.replace(/^#+/, '').trim()).filter(Boolean);
      input.value = '';
      if (v.length) save({ add: v });
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) close(); });
    scrim.append(h('div', { class: 'modal', role: 'dialog', 'aria-label': 'Tags' },
      h('h2', null, t.title), h('div', { class: 'g-tags-sub' }, 'Tags help everyone find and group songs. Ones you add can be removed here.'),
      chips, h('div', { class: 'g-tag-add' }, input, datalist, h('button', { class: 'btn', type: 'button', onclick: add }, 'Add')),
      h('div', { class: 'foot' }, h('button', { class: 'btn primary', type: 'button', onclick: close }, 'Done'))));
    document.body.append(scrim);
    draw();
    if (matchMedia('(pointer: fine)').matches) input.focus();
  }
  const total = (ids) => ids.reduce((s, id) => s + (S.tracks.get(id)?.duration || 0), 0);

  let graph = null;
  function graphView() {
    const lib = S.lib;
    const wrap = h('div', { class: 'graph-wrap' });
    const nodes = [], links = [], seen = new Set();
    const add = (n) => { if (!seen.has(n.id)) { seen.add(n.id); nodes.push(n); } };
    const addTag = (full) => {
      const parts = full.split('/');
      for (let i = 1; i <= parts.length; i++) {
        const name = parts.slice(0, i).join('/');
        if (seen.has('t:' + name)) continue;
        add({ id: 't:' + name, type: 'tag', label: '#' + parts[i - 1], sub: '#' + name, ref: name });
        if (i > 1) links.push({ source: 't:' + name, target: 't:' + parts.slice(0, i - 1).join('/'), kind: 'parent' });
      }
    };
    for (const t of lib.tracks) for (const tg of t.tags) addTag(tg);
    for (const pl of lib.playlists) {
      add({ id: 'p:' + pl.id, type: 'playlist', label: pl.name, sub: plural(pl.trackIds.length, 'song'), ref: pl.id });
      for (const tg of pl.tags || []) { addTag(tg); links.push({ source: 'p:' + pl.id, target: 't:' + tg, kind: 'tag' }); }
      for (const id of pl.trackIds) links.push({ source: 's:' + id, target: 'p:' + pl.id, kind: 'playlist' });
    }
    for (const t of lib.tracks) {
      add({ id: 's:' + t.id, type: 'track', label: t.title, sub: t.artist, ref: t.id });
      for (const tg of t.tags) links.push({ source: 's:' + t.id, target: 't:' + tg, kind: 'tag' });
    }
    wrap.append(h('div', { class: 'graph-ui' }, h('div', { class: 'legend', style: { borderTop: '0', paddingTop: '0' } },
      h('span', null, h('i', { class: 'shape song' }), 'Song · tap to play'),
      seen.size > lib.tracks.length ? h('span', null, h('i', { class: 'shape tag' }), 'Tag') : null,
      lib.playlists.length ? h('span', null, h('i', { class: 'shape playlist' }), 'Playlist') : null)));
    setTimeout(() => {
      const css = getComputedStyle(document.documentElement);
      const v = (n) => css.getPropertyValue(n).trim();
      graph = window.MusicGraph.mount(wrap, { nodes, links }, {
        colors: { line: v('--graph-link'), text: v('--text'), text2: v('--text-2'), text3: v('--text-3'), bg: v('--bg') },
        current: () => (currentId ? 's:' + currentId : null),
        onClick: (n) => {
          if (n.type === 'track') { const ids = lib.tracks.map((t) => t.id); playList(ids, ids.indexOf(n.ref)); }
          else if (n.type === 'tag') go({ type: 'tag', tag: n.ref });
          else if (n.type === 'playlist') go({ type: 'pl', id: n.ref });
        },
      });
    }, 0);
    return wrap;
  }

  async function reloadLibrary() {
    const lib = await get('/api/g/library');
    lib.tracks.sort((a, b) => a.title.localeCompare(b.title));
    S.lib = lib; S.tracks = new Map(lib.tracks.map((t) => [t.id, t]));
  }

  // ---- render
  function render() {
    graph?.destroy(); graph = null;
    renderSidebar();
    const lib = S.lib, v = S.view;
    const isGraph = !S.q && v.type === 'graph';
    mainEl.style.overflow = isGraph ? 'hidden' : '';
    let out;
    if (S.q) {
      const ids = visibleIds();
      out = [header({ eyebrow: 'Search', title: `“${S.q.trim()}”`, sub: plural(ids.length, 'song'), art: artBox('search'), actions: playButtons(ids) }), trackList(ids)];
    } else if (isGraph) out = [graphView()];
    else if (v.type === 'queue') out = queueView();
    else if (v.type === 'pl') {
      const pl = lib.playlists.find((p) => p.id === v.id);
      const ids = pl ? pl.trackIds.filter((id) => S.tracks.has(id)) : [];
      out = [header({ eyebrow: 'Playlist', title: pl?.name || 'Playlist', sub: `${plural(ids.length, 'song')} · ${fmtLong(total(ids))}`, art: mosaic(ids), actions: playButtons(ids) }), trackList(ids)];
    } else if (v.type === 'tag') {
      const ids = visibleIds();
      out = [header({ eyebrow: 'Tag', title: '#' + v.tag, sub: plural(ids.length, 'song'), art: h('div', { class: 'art g-hash' }, '#'), actions: playButtons(ids) }), trackList(ids)];
    } else {
      const ids = visibleIds();
      out = [header({
        eyebrow: lib.scope.type === 'playlist' ? 'Shared playlist' : 'Shared library', title: lib.scope.type === 'playlist' ? lib.scope.name : 'All songs',
        sub: `${plural(ids.length, 'song')} · ${fmtLong(total(ids))}`, art: lib.scope.type === 'playlist' ? mosaic(ids) : artBox('music'), actions: playButtons(ids),
      }), trackList(ids)];
    }
    $('#content').replaceChildren(...[isGraph ? null : liveBox, isGraph ? null : peopleBox,
      !isGraph && lib.listenAlong ? h('p', { class: 'g-note' }, 'Whoever shared this link, and other guests with listen-along, can see what you play and listen along with you.') : null,
      ...out].flat().filter(Boolean));
  }

  // ------------------------------------------------------------ boot
  (async () => {
    buildPlayer();
    $('#menuBtn').innerHTML = icon('menu');
    $('#searchIcon').outerHTML = icon('search');
    $('#menuBtn').addEventListener('click', () => app.classList.toggle('nav-open'));
    $('#scrimNav').addEventListener('click', () => app.classList.remove('nav-open'));
    mainEl.addEventListener('scroll', () => $('#topbar').classList.toggle('scrolled', mainEl.scrollTop > 4), { passive: true });
    let qt = 0;
    $('#search').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value; if (S.view.type === 'graph') S.view = { type: 'all' }; render(); }, 120); });
    try { await reloadLibrary(); } catch { return; }
    render(); renderLive();
    syncClock(3);
    connectLive();
    setInterval(() => { if (Date.now() > S.lib.expiresAt) expired(); else if (!document.hidden) get('/api/g/ping').catch(() => {}); }, 20000);
  })();
})();
