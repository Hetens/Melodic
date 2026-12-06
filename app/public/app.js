'use strict';
(() => {
  // ============================================================ utilities
  const ICONS = {
    play: '<path d="M7 4.5v15l13-7.5z"/>',
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>',
    next: '<path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/>',
    prev: '<path d="M19 5L9 12l10 7z"/><path d="M5 5v14"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    graph: '<circle cx="5" cy="6" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M6.2 8.3l4.6 7.4M17 7.3l-4 8.4M7.5 5.8l8-.6"/>',
    download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
    spark: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M19 16v4M17 18h4"/>',
    queue: '<path d="M3 6h13M3 12h13M3 18h8"/><path d="M17 15v6l5-3z"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    volume: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  };
  const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const $ = (s, el = document) => el.querySelector(s);

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'value') value = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (typeof v === 'boolean' || typeof v === 'number' && k in el) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    if (value !== undefined) el.value = value;
    return el;
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem('music:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('music:' + k, JSON.stringify(v)); } catch {} },
  };
  async function api(method, url, body) {
    const opt = { method, headers: { 'X-Requested-With': 'music' } };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const r = await fetch(url, opt);
    if (r.status === 401) { location.href = '/login.html'; throw new Error('Signed out'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
    return data;
  }
  const fmt = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, '0');
    return hh ? `${hh}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  };
  const fmtLong = (s) => {
    const m = Math.round((s || 0) / 60);
    return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
  };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const normTag = (s) => String(s || '').trim().replace(/^#+/, '').toLowerCase()
    .replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_\-/]/gu, '').replace(/\/+/g, '/').replace(/^\/|\/$/g, '').slice(0, 80);
  const tagHit = (tags, prefix) => tags.some((t) => t === prefix || t.startsWith(prefix + '/'));
  const shuffleArr = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const deviceName = /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad'
    : /Mac/.test(navigator.userAgent) ? 'Mac' : /Windows/.test(navigator.userAgent) ? 'PC' : 'Browser';

  function toast(msg, err = false) {
    const t = h('div', { class: 'toast' + (err ? ' err' : '') }, msg);
    $('#toasts').append(t);
    setTimeout(() => t.remove(), err ? 4500 : 2600);
  }

  // ============================================================ state
  const S = {
    cats: [], tracks: new Map(), playlists: new Map(), settings: {},
    view: { type: 'all', arg: '' }, query: '', sort: store.get('sort', 'added'),
    queue: [], qi: -1, orig: null, shuffle: false, repeat: 'off',
    select: null, openTags: new Set(store.get('openTags', [])),
  };
  const currentId = () => S.queue[S.qi];
  const catName = (id) => S.cats.find((c) => c.id === id)?.name || id;
  const catColor = (id) => `var(--cat-${Math.max(0, S.cats.findIndex((c) => c.id === id)) % 6})`;

  async function loadLibrary() {
    const lib = await api('GET', '/api/library');
    S.cats = lib.categories;
    S.tracks = new Map(lib.tracks.map((t) => [t.id, t]));
    S.playlists = new Map(lib.playlists.map((p) => [p.id, p]));
    S.settings = lib.settings;
  }

  const SORTS = {
    added: ['Recently added', (a, b) => b.addedAt - a.addedAt],
    title: ['Title', (a, b) => a.title.localeCompare(b.title)],
    artist: ['Artist', (a, b) => (a.artist || '~').localeCompare(b.artist || '~') || a.title.localeCompare(b.title)],
    plays: ['Most played', (a, b) => (b.plays || 0) - (a.plays || 0) || b.addedAt - a.addedAt],
    recent: ['Recently played', (a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0)],
  };
  const sorted = (tracks) => [...tracks].sort(SORTS[S.sort]?.[1] || SORTS.added[1]);

  // ---- tags
  function allTagNames() {
    const set = new Set();
    const addAll = (t) => { const parts = t.split('/'); for (let i = 1; i <= parts.length; i++) set.add(parts.slice(0, i).join('/')); };
    for (const t of S.tracks.values()) t.tags.forEach(addAll);
    for (const p of S.playlists.values()) (p.tags || []).forEach(addAll);
    return [...set].sort();
  }
  function tagTree() {
    const root = { children: new Map(), ids: new Set() };
    const node = (full) => {
      let n = root;
      const parts = full.split('/');
      parts.forEach((name, i) => {
        if (!n.children.has(name)) n.children.set(name, { name, full: parts.slice(0, i + 1).join('/'), children: new Map(), ids: new Set() });
        n = n.children.get(name);
      });
      return n;
    };
    const mark = (tag, id) => { const parts = tag.split('/'); for (let i = 1; i <= parts.length; i++) node(parts.slice(0, i).join('/')).ids.add(id); };
    for (const t of S.tracks.values()) for (const tag of t.tags) mark(tag, t.id);
    for (const p of S.playlists.values()) for (const tag of p.tags || []) mark(tag, 'p:' + p.id);
    return root;
  }

  // ---- search
  function parseQuery(q) {
    const out = { tags: [], cats: [], words: [] };
    for (const tok of q.match(/"[^"]+"|\S+/g) || []) {
      if (tok.startsWith('#') && tok.length > 1) out.tags.push(normTag(tok));
      else if (/^(cat|in):./i.test(tok)) out.cats.push(tok.split(':')[1].toLowerCase());
      else out.words.push(tok.replace(/"/g, '').toLowerCase());
    }
    return out;
  }
  function matchTrack(t, pq) {
    if (pq.tags.length && !pq.tags.every((tg) => tagHit(t.tags, tg))) return false;
    if (pq.cats.length) {
      const c = (t.category + ' ' + catName(t.category).toLowerCase().replace(/\s+/g, '-'));
      if (!pq.cats.some((x) => c.includes(x))) return false;
    }
    if (pq.words.length) {
      const hay = `${t.title} ${t.artist} ${t.album} ${t.tags.map((x) => '#' + x).join(' ')}`.toLowerCase();
      if (!pq.words.every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  // ============================================================ UI primitives
  let menuEl = null;
  function closeMenu() { menuEl?.remove(); menuEl = null; document.removeEventListener('pointerdown', outsideMenu, true); }
  function outsideMenu(e) { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }
  function openMenu(e, items) {
    e.stopPropagation();
    closeMenu();
    menuEl = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map((it) =>
      it === '-' ? h('hr') : it.label ? h('div', { class: 'menu-label' }, it.label)
        : h('button', { class: it.danger ? 'danger' : '', onclick: () => { closeMenu(); it.action(); } },
          it.dot ? h('span', { class: 'dot', style: { background: it.dot } }) : it.icon ? h('span', { html: icon(it.icon) }) : null,
          it.text, it.checked ? h('span', { html: icon('check'), style: { marginLeft: 'auto', color: 'var(--accent)' } }) : null)));
    document.body.append(menuEl);
    const r = e.currentTarget?.getBoundingClientRect?.();
    const mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    let x = r ? r.right - mw : e.clientX, y = r ? r.bottom + 4 : e.clientY;
    if (y + mh > innerHeight - 8) y = Math.max(8, (r ? r.top - 4 : e.clientY) - mh);
    menuEl.style.left = Math.max(8, Math.min(x, innerWidth - mw - 8)) + 'px';
    menuEl.style.top = y + 'px';
    setTimeout(() => document.addEventListener('pointerdown', outsideMenu, true));
  }

  function modal(title, body, buttons) {
    const scrim = h('div', { class: 'scrim' });
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); };
    const run = async (b) => {
      if (!b.action) return close();
      try { if ((await b.action()) !== false) close(); } catch (err) { toast(err.message, true); }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.target.closest('.taginput')) {
        const primary = buttons.find((b) => b.primary); if (primary) { e.preventDefault(); run(primary); }
      }
    };
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) close(); });
    scrim.append(h('div', { class: 'modal', role: 'dialog', 'aria-label': title }, h('h2', null, title), body,
      h('div', { class: 'foot' }, buttons.map((b) => h('button', {
        class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), onclick: () => run(b),
      }, b.text)))));
    document.body.append(scrim);
    if (matchMedia('(pointer: fine)').matches) $('input, select', scrim)?.focus();
    return close;
  }
  const field = (label, control) => h('label', { class: 'field' }, h('span', null, label), control);
  const confirmModal = (title, text, okText, fn) =>
    modal(title, h('p', { style: { color: 'var(--text-2)', margin: 0 } }, text), [{ text: 'Cancel' }, { text: okText, primary: true, action: fn }]);

  function catSelect(value) {
    return h('select', { class: 'input', value }, S.cats.map((c) => h('option', { value: c.id }, c.name)));
  }

  // Obsidian-style tag input: type, Enter/space/comma to add, nested with "/"
  function tagInput(initial = [], onChange) {
    let tags = [...initial];
    let sug = null, items = [], active = -1;
    const input = h('input', { placeholder: 'add tag, e.g. genre/hip-hop', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    const box = h('div', { class: 'taginput', onclick: () => input.focus() });
    const draw = () => {
      box.querySelectorAll(':scope > .chip').forEach((c) => c.remove());
      tags.forEach((t, i) => box.insertBefore(h('span', { class: 'chip' }, '#' + t,
        h('button', { type: 'button', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); tags.splice(i, 1); draw(); onChange?.(tags); } }, '×')), input));
    };
    const hideSug = () => { sug?.remove(); sug = null; active = -1; };
    const add = (raw) => {
      const t = normTag(raw);
      if (t && !tags.includes(t)) { tags.push(t); draw(); onChange?.(tags); }
      input.value = ''; hideSug();
    };
    const showSug = () => {
      const q = normTag(input.value);
      items = allTagNames().filter((t) => !tags.includes(t) && (!q || t.includes(q))).slice(0, 8);
      hideSug();
      if (!items.length || (!q && document.activeElement !== input)) return;
      sug = h('div', { class: 'suggest' }, items.map((t, i) => h('button', {
        type: 'button', class: i === active ? 'active' : '', onpointerdown: (e) => { e.preventDefault(); add(t); },
      }, '#' + t)));
      box.append(sug);
    };
    input.addEventListener('input', () => { if (/[\s,]$/.test(input.value)) add(input.value); else { active = -1; showSug(); } });
    input.addEventListener('focus', showSug);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!items.length) return;
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; showSug();
      } else if (e.key === 'Enter' || (e.key === 'Tab' && input.value)) {
        e.preventDefault();
        if (active >= 0 && items[active]) add(items[active]); else if (input.value.trim()) add(input.value);
      } else if (e.key === 'Backspace' && !input.value && tags.length) {
        tags.pop(); draw(); onChange?.(tags);
      } else if (e.key === 'Escape') hideSug();
    });
    input.addEventListener('blur', () => setTimeout(() => { if (input.value.trim()) add(input.value); hideSug(); }, 120));
    box.append(input); draw();
    box.getTags = () => { if (input.value.trim()) add(input.value); return [...tags]; };
    return box;
  }

  const noCover = new Set();
  function coverEl(t) {
    const d = h('div', { class: 'cover' });
    if (!t || noCover.has(t.id)) { d.classList.add('ph'); return d; }
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', src: `/api/tracks/${t.id}/cover` });
    img.onerror = () => { noCover.add(t.id); img.remove(); d.classList.add('ph'); };
    d.append(img);
    return d;
  }
  const chip = (tag) => h('span', { class: 'chip', onclick: (e) => { e.stopPropagation(); clearSearch(); go('#/tag/' + encodeURIComponent(tag)); } }, '#' + tag);

  // ============================================================ actions
  async function patchTrack(t, body) {
    const updated = await api('PATCH', `/api/tracks/${t.id}`, body);
    S.tracks.set(t.id, updated);
    return updated;
  }
  async function patchPlaylist(p, body) {
    const updated = await api('PATCH', `/api/playlists/${p.id}`, body);
    S.playlists.set(p.id, updated);
    return updated;
  }
  function categoryMenu(e, ids) {
    const list = [].concat(ids);
    const cur = list.length === 1 ? S.tracks.get(list[0])?.category : null;
    openMenu(e, [{ label: 'Move to category' }, ...S.cats.map((c) => ({
      text: c.name, dot: catColor(c.id), checked: c.id === cur,
      action: async () => {
        try {
          await api('POST', '/api/tracks/bulk', { ids: list, category: c.id });
          list.forEach((id) => { const t = S.tracks.get(id); if (t) t.category = c.id; });
          toast(list.length > 1 ? `${list.length} songs → ${c.name}` : `Moved to ${c.name}`);
          render();
        } catch (err) { toast(err.message, true); }
      },
    }))]);
  }
  function addToPlaylistMenu(e, ids) {
    const list = [].concat(ids);
    const pls = [...S.playlists.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    openMenu(e, [{ label: 'Add to playlist' }, { text: 'New playlist…', icon: 'plus', action: () => newPlaylist(list) },
      pls.length ? '-' : null,
      ...pls.map((p) => ({
        text: p.name, icon: 'list',
        action: async () => {
          try { await patchPlaylist(p, { addTrackIds: list }); toast(`Added to ${p.name}`); renderSidebar(); } catch (err) { toast(err.message, true); }
        },
      }))]);
  }
  function newPlaylist(trackIds = []) {
    const name = h('input', { class: 'input', placeholder: 'Late night drives' });
    const tags = tagInput([]);
    modal('New playlist', h('div', null, field('Name', name), field('Tags', tags)), [
      { text: 'Cancel' },
      {
        text: 'Create', primary: true, action: async () => {
          if (!name.value.trim()) { toast('Give it a name', true); return false; }
          const p = await api('POST', '/api/playlists', { name: name.value, tags: tags.getTags(), trackIds });
          S.playlists.set(p.id, p);
          toast(trackIds.length ? `Created ${p.name} with ${plural(trackIds.length, 'song')}` : `Created ${p.name}`);
          go('#/pl/' + p.id); render();
        },
      },
    ]);
  }
  function editTrack(t) {
    const title = h('input', { class: 'input', value: t.title });
    const artist = h('input', { class: 'input', value: t.artist });
    const album = h('input', { class: 'input', value: t.album || '' });
    const cat = catSelect(t.category);
    const tags = tagInput(t.tags);
    modal('Edit song', h('div', null, field('Title', title), field('Artist', artist), field('Album', album),
      field('Category', cat), field('Tags', tags),
      h('div', { class: 'sub', style: { fontSize: '12px' } }, t.path)), [
      { text: 'Cancel' },
      {
        text: 'Save', primary: true, action: async () => {
          await patchTrack(t, { title: title.value, artist: artist.value, album: album.value, category: cat.value, tags: tags.getTags() });
          render(); toast('Saved');
        },
      },
    ]);
  }
  function deleteTrack(t) {
    const fileToo = h('input', { type: 'checkbox', checked: true });
    modal('Delete song?', h('div', null, h('p', { style: { color: 'var(--text-2)', marginTop: 0 } }, `“${t.title}” will be removed from your library and all playlists.`),
      h('label', { class: 'check' }, fileToo, 'Also delete the audio file from disk')), [
      { text: 'Cancel' },
      {
        text: 'Delete', primary: true, action: async () => {
          await api('DELETE', `/api/tracks/${t.id}${fileToo.checked ? '?file=1' : ''}`);
          S.tracks.delete(t.id);
          for (const p of S.playlists.values()) p.trackIds = p.trackIds.filter((x) => x !== t.id);
          render(); toast('Deleted');
        },
      },
    ]);
  }
  function trackMenu(e, t, ctx) {
    const pl = ctx.playlist;
    const i = pl ? pl.trackIds.indexOf(t.id) : -1;
    openMenu(e, [
      { text: 'Play next', icon: 'next', action: () => enqueue([t.id], true) },
      { text: 'Add to queue', icon: 'queue', action: () => enqueue([t.id], false) },
      { text: 'Add to playlist…', icon: 'list', action: () => addToPlaylistMenu(e, [t.id]) },
      { text: 'Edit details & tags…', icon: 'edit', action: () => editTrack(t) },
      { text: 'Move to category…', icon: 'folder', action: () => categoryMenu(e, [t.id]) },
      pl ? '-' : null,
      pl && i > 0 ? { text: 'Move up', icon: 'up', action: () => movePl(pl, i, i - 1) } : null,
      pl && i < pl.trackIds.length - 1 ? { text: 'Move down', icon: 'down', action: () => movePl(pl, i, i + 1) } : null,
      pl ? { text: 'Remove from playlist', icon: 'x', action: async () => { await patchPlaylist(pl, { removeTrackIds: [t.id] }); render(); } } : null,
      ctx.queueIndex != null ? { text: 'Remove from queue', icon: 'x', action: () => { removeFromQueue(ctx.queueIndex); } } : null,
      ctx.removeShared ? { text: 'Remove from queue', icon: 'x', action: ctx.removeShared } : null,
      '-',
      { text: 'Delete…', icon: 'trash', danger: true, action: () => deleteTrack(t) },
    ]);
  }
  async function movePl(pl, from, to) {
    const ids = [...pl.trackIds];
    const [x] = ids.splice(from, 1);
    ids.splice(to, 0, x);
    pl.trackIds = ids; render();
    try { await patchPlaylist(pl, { trackIds: ids }); } catch (err) { toast(err.message, true); }
  }

  // ============================================================ navigation
  const go = (hash) => { if (location.hash !== hash) location.hash = hash; else render(); };
  function parseHash() {
    const [type, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
    return { type: type || 'all', arg: decodeURIComponent(rest.join('/')) };
  }
  const app = $('#app');
  const closeNav = () => app.classList.remove('nav-open');
  function clearSearch() { S.query = ''; $('#search').value = ''; }

  function renderSidebar() {
    const v = S.view;
    const counts = {};
    for (const t of S.tracks.values()) counts[t.category] = (counts[t.category] || 0) + 1;
    const nav = (hash, lead, label, count, active) => h('button', {
      class: 'nav-item' + (active ? ' active' : ''), onclick: () => { clearSearch(); go(hash); closeNav(); },
    }, typeof lead === 'string' ? h('span', { html: lead, style: { display: 'contents' } }) : lead, h('span', { class: 'label' }, label),
      count != null ? h('span', { class: 'count' }, count) : null);
    const section = (label, onAdd, title) => h('div', { class: 'nav-section' }, label,
      onAdd ? h('button', { html: icon('plus'), title, 'aria-label': title, onclick: onAdd }) : null);
    const noQuery = !S.query;

    const tree = tagTree();
    const tagNode = (n) => {
      const open = S.openTags.has(n.full);
      const kids = [...n.children.values()].sort((a, b) => a.name.localeCompare(b.name));
      const caret = h('span', {
        class: 'caret', html: kids.length ? icon('chevron') : '',
        onclick: (e) => {
          if (!kids.length) return;
          e.stopPropagation();
          open ? S.openTags.delete(n.full) : S.openTags.add(n.full);
          store.set('openTags', [...S.openTags]); renderSidebar();
        },
      });
      return h('div', { class: open ? 'open' : '' },
        nav('#/tag/' + encodeURIComponent(n.full), h('span', { style: { display: 'contents' } }, caret, h('span', { class: 'hash' }, '#')), n.name, n.ids.size,
          noQuery && v.type === 'tag' && v.arg === n.full),
        open && kids.length ? h('div', { class: 'tag-children' }, kids.map(tagNode)) : null);
    };
    const topTags = [...tree.children.values()].sort((a, b) => a.name.localeCompare(b.name));

    $('#sidebar').replaceChildren(...[
      h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }), 'Melodic'),
      nav('#/all', icon('music'), 'All songs', S.tracks.size, noQuery && v.type === 'all'),
      nav('#/queue', icon('queue'), 'Up next', null, noQuery && v.type === 'queue'),
      nav('#/graph', icon('graph'), 'Graph', null, noQuery && v.type === 'graph'),
      nav('#/wrapped', icon('spark'), 'Wrapped', null, noQuery && v.type === 'wrapped'),
      nav('#/add', icon('plus'), 'Add songs', null, noQuery && v.type === 'add'),
      section('Categories', () => newCategory(), 'New category'),
      S.cats.map((c) => nav('#/cat/' + c.id, h('span', { class: 'dot', style: { background: catColor(c.id) } }), c.name, counts[c.id] || 0,
        noQuery && v.type === 'cat' && v.arg === c.id)),
      section('Playlists', () => newPlaylist(), 'New playlist'),
      [...S.playlists.values()].sort((a, b) => a.name.localeCompare(b.name)).map((p) =>
        nav('#/pl/' + p.id, icon('list'), p.name, p.trackIds.length, noQuery && v.type === 'pl' && v.arg === p.id)),
      S.playlists.size ? null : h('div', { class: 'nav-item', style: { color: 'var(--text-3)', fontSize: '13px' } }, 'No playlists yet'),
      section('Tags'),
      topTags.length ? h('div', { class: 'tag-tree' }, topTags.map(tagNode))
        : h('div', { class: 'nav-item', style: { color: 'var(--text-3)', fontSize: '13px' } }, 'Tag songs to build your tree'),
      h('div', { style: { flex: 1, minHeight: '16px' } }),
      nav('#/settings', icon('settings'), 'Settings', null, noQuery && v.type === 'settings'),
    ].flat(Infinity).filter(Boolean));
  }
  function newCategory() {
    const name = h('input', { class: 'input', placeholder: 'e.g. Workout' });
    modal('New category', field('Name', name), [{ text: 'Cancel' }, {
      text: 'Create', primary: true, action: async () => {
        const c = await api('POST', '/api/categories', { name: name.value });
        S.cats.push(c); go('#/cat/' + c.id); render();
      },
    }]);
  }

  // ============================================================ views
  const content = $('#content');
  const mainEl = $('#main');

  function header({ eyebrow, title, sub, art, editable, onRename, extra, actions }) {
    const h1 = h('h1', { contenteditable: editable ? 'true' : null, spellcheck: 'false' }, title);
    if (editable) {
      h1.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); h1.blur(); } });
      h1.addEventListener('blur', () => { const v = h1.textContent.trim(); if (v && v !== title) onRename(v); else h1.textContent = title; });
    }
    return h('div', { class: 'view-head' }, art,
      h('div', { class: 'info' }, h('div', { class: 'eyebrow' }, eyebrow), h1, sub ? h('div', { class: 'sub' }, sub) : null, extra,
        actions ? h('div', { class: 'actions' }, actions) : null));
  }
  const artBox = (iconName) => h('div', { class: 'art', html: icon(iconName) });
  // Playlist art: 2x2 mosaic of the first covers (or one cover), monochrome icon when empty.
  const mosaic = (ids) => {
    const ts = ids.map((id) => S.tracks.get(id)).filter(Boolean);
    const withArt = ts.filter((t) => t.hasCover !== false && !noCover.has(t.id));
    const pick = (withArt.length >= 4 ? withArt : ts).slice(0, withArt.length >= 4 ? 4 : 1);
    if (!pick.length) return artBox('list');
    return h('div', { class: 'art mosaic' + (pick.length === 1 ? ' one' : '') }, pick.map(coverEl));
  };
  const sortSelect = () => h('select', {
    class: 'sort', value: S.sort, 'aria-label': 'Sort',
    onchange: (e) => { S.sort = e.target.value; store.set('sort', S.sort); renderView(); },
  }, Object.entries(SORTS).map(([k, [label]]) => h('option', { value: k }, label)));
  function playButtons(ids, extra = []) {
    return [
      h('button', { class: 'btn primary play-big', html: icon('play'), title: 'Play', disabled: !ids.length, onclick: () => playList(ids, 0, false) }),
      h('button', { class: 'btn', disabled: !ids.length, onclick: () => playList(ids, Math.floor(Math.random() * ids.length), true) },
        h('span', { html: icon('shuffle'), style: { display: 'contents' } }), 'Shuffle'),
      h('button', { class: 'btn' + (S.select ? ' primary' : ''), disabled: !ids.length, onclick: () => toggleSelectMode(ids) }, S.select ? 'Done' : 'Select'),
      ...extra,
    ];
  }

  function trackList(ids, ctx = {}) {
    const wrap = h('div', { class: 'tracks' });
    if (!ids.length) {
      wrap.append(h('div', { class: 'empty' }, h('h3', null, ctx.emptyTitle || 'Nothing here yet'), ctx.emptyText || ''));
      return wrap;
    }
    const cur = currentId();
    const canDrag = !!ctx.playlist && matchMedia('(pointer: fine)').matches;
    let dragFrom = -1;
    ids.forEach((id, i) => {
      const t = S.tracks.get(id);
      if (!t) return;
      const row = h('div', {
        class: 'track' + (id === cur && (ctx.shared ? ctx.shared.now : ctx.queueIndex == null || i + ctx.queueIndex === S.qi) ? ' playing' : '') + (S.select?.has(id) ? ' selected' : ''),
        'data-id': id, draggable: canDrag ? 'true' : null,
        onclick: (e) => {
          if (e.target.closest('button, .chip')) return;
          if (S.select) { toggleSelected(id, row); return; }
          if (ctx.shared) { ctx.shared.pick?.(i); return; }
          if (ctx.queueIndex != null) { jumpTo(ctx.queueIndex + i); return; }
          playList(ids, i); // keeps your Shuffle setting
        },
      },
      canDrag ? h('span', { class: 'handle', html: icon('grip') }) : h('span', { class: 'idx' }, i + 1),
      coverEl(t),
      h('div', { class: 't-main' }, h('div', { class: 't-title' }, t.title), h('div', { class: 't-artist' }, t.artist || 'Unknown artist')),
      h('div', { class: 't-tags' }, t.tags.map(chip)),
      h('button', { class: 'pill', onclick: (e) => categoryMenu(e, [id]) }, h('span', { class: 'dot', style: { background: catColor(t.category) } }), catName(t.category)),
      h('span', { class: 'dur' }, fmt(t.duration)),
      h('button', { class: 'more', html: icon('more'), 'aria-label': 'More', onclick: (e) => trackMenu(e, t, { ...ctx, queueIndex: ctx.queueIndex != null ? ctx.queueIndex + i : null, removeShared: ctx.shared?.remove ? () => ctx.shared.remove(i) : null }) }));
      if (canDrag) {
        row.addEventListener('dragstart', (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; });
        row.addEventListener('dragover', (e) => { e.preventDefault(); row.classList.add('drag-over'); });
        row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
        row.addEventListener('drop', (e) => { e.preventDefault(); row.classList.remove('drag-over'); if (dragFrom >= 0 && dragFrom !== i) movePl(ctx.playlist, dragFrom, dragFrom < i ? i - 1 : i); });
      }
      wrap.append(row);
    });
    return wrap;
  }

  // ---- selection mode (bulk tag / categorize / add to playlist)
  let selectIds = [];
  function toggleSelectMode(ids) {
    S.select = S.select ? null : new Set();
    selectIds = ids;
    renderView();
  }
  function toggleSelected(id, row) {
    S.select.has(id) ? S.select.delete(id) : S.select.add(id);
    row.classList.toggle('selected', S.select.has(id));
    updateSelbar();
  }
  function selbar() {
    const n = () => S.select.size;
    const bar = h('div', { class: 'selbar', id: 'selbar' },
      h('strong', { id: 'selcount' }, `${n()} selected`),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn', onclick: () => { selectIds.forEach((id) => S.select.add(id)); renderView(); } }, 'All'),
      h('button', { class: 'btn', onclick: () => { S.select.clear(); renderView(); } }, 'None'),
      h('button', { class: 'btn', onclick: () => n() && bulkTags() }, '#', ' Tags…'),
      h('button', { class: 'btn', onclick: (e) => n() && categoryMenu(e, [...S.select]) }, 'Category…'),
      h('button', { class: 'btn', onclick: (e) => n() && addToPlaylistMenu(e, [...S.select]) }, 'Playlist…'),
      h('button', { class: 'btn primary', onclick: () => { S.select = null; renderView(); } }, 'Done'));
    return bar;
  }
  function updateSelbar() { const el = $('#selcount'); if (el) el.textContent = `${S.select.size} selected`; }
  function bulkTags() {
    const add = tagInput([]), remove = tagInput([]);
    modal(`Tag ${plural(S.select.size, 'song')}`, h('div', null, field('Add tags', add), field('Remove tags', remove)), [
      { text: 'Cancel' },
      {
        text: 'Apply', primary: true, action: async () => {
          const addTags = add.getTags(), removeTags = remove.getTags();
          await api('POST', '/api/tracks/bulk', { ids: [...S.select], addTags, removeTags });
          for (const id of S.select) {
            const t = S.tracks.get(id);
            t.tags = [...new Set([...t.tags.filter((x) => !removeTags.includes(x)), ...addTags])];
          }
          render(); toast('Tags updated');
        },
      },
    ]);
  }

  function viewTracks({ eyebrow, title, sub, art, tracks, extraActions = [], emptyTitle, emptyText, before }) {
    const ids = sorted(tracks).map((t) => t.id);
    const dur = tracks.reduce((s, t) => s + (t.duration || 0), 0);
    return [
      header({ eyebrow, title, art, sub: sub ?? `${plural(ids.length, 'song')} · ${fmtLong(dur)}`, actions: [...playButtons(ids, extraActions), h('span', { style: { flex: 1 } }), sortSelect()] }),
      before,
      S.select ? selbar() : null,
      trackList(ids, { emptyTitle, emptyText }),
    ];
  }

  const VIEWS = {
    all() {
      return viewTracks({
        eyebrow: 'Library', title: 'All songs', art: artBox('music'), tracks: [...S.tracks.values()],
        emptyTitle: 'Your library is empty', emptyText: 'Add songs: upload audio files, or copy them into the library folder.',
      });
    },
    cat(id) {
      const c = S.cats.find((x) => x.id === id);
      if (!c) return notFound();
      const more = h('button', {
        class: 'btn icon', html: icon('more'), 'aria-label': 'Category options',
        onclick: (e) => openMenu(e, [
          { text: 'Rename…', icon: 'edit', action: () => renameCategory(c) },
          c.id !== 'uncategorized' ? { text: 'Delete category…', icon: 'trash', danger: true, action: () => deleteCategory(c) } : null,
        ]),
      });
      return viewTracks({
        eyebrow: 'Category', title: c.name, art: artBox('folder'),
        tracks: [...S.tracks.values()].filter((t) => t.category === id), extraActions: [more],
        emptyTitle: 'No songs in this category', emptyText: 'Use the category pill on any song to move it here.',
      });
    },
    pl(id) {
      const p = S.playlists.get(id);
      if (!p) return notFound();
      const tracks = p.trackIds.map((x) => S.tracks.get(x)).filter(Boolean);
      const dur = tracks.reduce((s, t) => s + (t.duration || 0), 0);
      let tagTimer;
      const tags = tagInput(p.tags || [], (list) => {
        clearTimeout(tagTimer);
        tagTimer = setTimeout(async () => { try { await patchPlaylist(p, { tags: list }); renderSidebar(); } catch (err) { toast(err.message, true); } }, 500);
      });
      tags.style.maxWidth = '460px'; tags.style.marginTop = '10px';
      const more = h('button', {
        class: 'btn icon', html: icon('more'), 'aria-label': 'Playlist options',
        onclick: (e) => openMenu(e, [
          { text: 'Add all to queue', icon: 'queue', action: () => enqueue(p.trackIds, false) },
          { text: 'Delete playlist…', icon: 'trash', danger: true, action: () => confirmModal('Delete playlist?', `“${p.name}” will be deleted. Songs stay in your library.`, 'Delete', async () => { await api('DELETE', `/api/playlists/${p.id}`); S.playlists.delete(p.id); go('#/all'); render(); }) },
        ]),
      });
      const ids = tracks.map((t) => t.id);
      return [
        header({
          eyebrow: 'Playlist', title: p.name, art: mosaic(p.trackIds), editable: true,
          onRename: async (name) => { await patchPlaylist(p, { name }); render(); },
          sub: `${plural(ids.length, 'song')} · ${fmtLong(dur)}`, extra: tags, actions: playButtons(ids, [more]),
        }),
        S.select ? selbar() : null,
        trackList(ids, { playlist: p, emptyTitle: 'This playlist is empty', emptyText: 'Add songs from the ⋯ menu on any song, or use Select for many at once.' }),
      ];
    },
    tag(tag) {
      const tracks = [...S.tracks.values()].filter((t) => tagHit(t.tags, tag));
      const pls = [...S.playlists.values()].filter((p) => tagHit(p.tags || [], tag));
      const children = allTagNames().filter((t) => t.startsWith(tag + '/') && !t.slice(tag.length + 1).includes('/'));
      const more = h('button', {
        class: 'btn icon', html: icon('more'), 'aria-label': 'Tag options',
        onclick: (e) => openMenu(e, [
          { text: 'Rename tag…', icon: 'edit', action: () => renameTag(tag) },
          { text: 'Remove tag everywhere…', icon: 'trash', danger: true, action: () => deleteTag(tag) },
        ]),
      });
      return viewTracks({
        eyebrow: 'Tag', title: '#' + tag, art: artBox('hash'), tracks, extraActions: [more],
        sub: `${plural(tracks.length, 'song')}${pls.length ? ' · ' + plural(pls.length, 'playlist') : ''}`,
        before: [
          children.length ? h('div', { class: 'chips', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' } }, children.map(chip)) : null,
          pls.length ? [h('div', { class: 'section-title' }, 'Playlists'), playlistCards(pls), h('div', { class: 'section-title' }, 'Songs')] : null,
        ],
        emptyTitle: 'No songs with this tag', emptyText: '',
      });
    },
    queue() {
      if (F.follow) return sharedQueueView();
      const upcoming = S.queue.slice(Math.max(0, S.qi));
      const shuffleBtn = h('button', { class: 'btn' + (S.shuffle ? ' primary' : ''), onclick: () => { toggleShuffle(); renderView(); } }, h('span', { html: icon('shuffle'), style: { display: 'contents' } }), 'Shuffle');
      const repeatBtn = h('button', { class: 'btn' + (S.repeat !== 'off' ? ' primary' : ''), onclick: () => { cycleRepeat(); renderView(); } },
        h('span', { html: icon('repeat'), style: { display: 'contents' } }), { off: 'Repeat off', all: 'Repeat all', one: 'Repeat one' }[S.repeat]);
      const clear = h('button', { class: 'btn', disabled: S.queue.length <= 1, onclick: () => { S.queue = currentId() ? [currentId()] : []; S.qi = S.queue.length ? 0 : -1; S.orig = null; added = []; persist(); report(); renderView(); } }, 'Clear');
      const qi = Math.max(0, S.qi), n = queuedBlock().length;
      const queued = S.queue.slice(qi + 1, qi + 1 + n), rest = S.queue.slice(qi + 1 + n);
      return [
        header({ eyebrow: 'Playing from your queue', title: 'Up next', art: artBox('queue'), sub: plural(Math.max(0, upcoming.length - 1), 'song') + ' after this', actions: [shuffleBtn, repeatBtn, clear] }),
        upcoming.length ? [h('div', { class: 'section-title' }, 'Now playing'), trackList(upcoming.slice(0, 1), { queueIndex: qi })]
          : trackList([], { emptyTitle: 'Queue is empty', emptyText: 'Play something from your library.' }),
        queued.length ? [h('div', { class: 'section-title' }, 'Next in queue'), trackList(queued, { queueIndex: qi + 1 })] : null,
        rest.length ? [h('div', { class: 'section-title' }, `Next from: ${S.ctx || 'your list'}`), trackList(rest, { queueIndex: qi + 1 + n })] : null,
      ];
    },
    graph() { return graphView(); },
    wrapped() {
      const root = h('div', { class: 'wrapped' });
      window.MusicWrapped.render(root, {
        h, icon, api, store, header, artBox, cover: coverEl, tracks: S.tracks, flush: () => listen.flush(),
        play: (ids, i) => { if (ids.length) playList(ids, i); },
      });
      return root;
    },
    add() { return addView(); },
    settings() { return settingsView(); },
  };
  function notFound() { return h('div', { class: 'empty' }, h('h3', null, 'Not found'), h('a', { href: '#/all' }, 'Back to library')); }
  function playlistCards(pls) {
    return h('div', { class: 'cards' }, pls.map((p) => h('button', { class: 'card', onclick: () => { clearSearch(); go('#/pl/' + p.id); } },
      h('div', { class: 'name' }, p.name), h('div', { class: 'meta' }, plural(p.trackIds.length, 'song')),
      (p.tags || []).length ? h('div', { class: 'chips' }, p.tags.map(chip)) : null)));
  }
  function searchView() {
    const pq = parseQuery(S.query);
    const tracks = [...S.tracks.values()].filter((t) => matchTrack(t, pq));
    const words = pq.words;
    const pls = [...S.playlists.values()].filter((p) =>
      (pq.tags.length ? pq.tags.every((tg) => tagHit(p.tags || [], tg)) : true) &&
      (words.length ? words.every((w) => `${p.name} ${(p.tags || []).join(' ')}`.toLowerCase().includes(w)) : true) &&
      (words.length || pq.tags.length));
    return viewTracks({
      eyebrow: 'Search', title: S.query, art: artBox('search'), tracks,
      before: pls.length ? [h('div', { class: 'section-title' }, 'Playlists'), playlistCards(pls), h('div', { class: 'section-title' }, 'Songs')] : null,
      emptyTitle: 'No matches', emptyText: 'Try fewer words, a #tag, or cat:on-repeat.',
    });
  }

  function renameCategory(c) {
    const name = h('input', { class: 'input', value: c.name });
    modal('Rename category', field('Name', name), [{ text: 'Cancel' }, {
      text: 'Save', primary: true, action: async () => { const u = await api('PATCH', `/api/categories/${c.id}`, { name: name.value }); c.name = u.name; render(); },
    }]);
  }
  function deleteCategory(c) {
    confirmModal('Delete category?', `Songs in “${c.name}” will move to Uncategorized.`, 'Delete', async () => {
      await api('DELETE', `/api/categories/${c.id}`);
      for (const t of S.tracks.values()) if (t.category === c.id) t.category = 'uncategorized';
      S.cats = S.cats.filter((x) => x !== c); go('#/cat/uncategorized'); render();
    });
  }
  function renameTag(tag) {
    const to = h('input', { class: 'input', value: tag, autocapitalize: 'off' });
    modal('Rename tag', h('div', null, field('New name (nested tags move too)', to)), [{ text: 'Cancel' }, {
      text: 'Rename', primary: true, action: async () => {
        const next = normTag(to.value);
        await api('POST', '/api/tags/rename', { from: tag, to: next });
        await loadLibrary(); go('#/tag/' + encodeURIComponent(next)); render();
      },
    }]);
  }
  function deleteTag(tag) {
    confirmModal('Remove tag?', `#${tag} and its nested tags will be removed from every song and playlist.`, 'Remove', async () => {
      await api('POST', '/api/tags/delete', { tag });
      await loadLibrary(); go('#/all'); render();
    });
  }

  // ---- graph
  let graphHandle = null;
  function graphView() {
    const opts = Object.assign({ tracks: true, tags: true, playlists: true, cats: false, orphans: true }, store.get('graphOpts', {}));
    const wrap = h('div', { class: 'graph-wrap' });
    const css = getComputedStyle(document.documentElement);
    const v = (n) => css.getPropertyValue(n).trim();
    const catColors = Object.fromEntries(S.cats.map((c, i) => [c.id, v(`--cat-${i % 6}`)]));
    const build = () => {
      graphHandle?.destroy();
      const nodes = [], links = [], seen = new Set();
      const add = (n) => { if (!seen.has(n.id)) { seen.add(n.id); nodes.push(n); } };
      if (opts.tags) {
        for (const full of allTagNames()) {
          const parts = full.split('/');
          add({ id: 't:' + full, type: 'tag', label: '#' + parts[parts.length - 1], sub: '#' + full, ref: full });
          if (parts.length > 1) links.push({ source: 't:' + full, target: 't:' + parts.slice(0, -1).join('/'), kind: 'parent' });
        }
      }
      if (opts.cats) for (const c of S.cats) add({ id: 'c:' + c.id, type: 'cat', label: c.name, ref: c.id, color: catColors[c.id] });
      if (opts.playlists) {
        for (const p of S.playlists.values()) {
          add({ id: 'p:' + p.id, type: 'playlist', label: p.name, sub: plural(p.trackIds.length, 'song'), ref: p.id });
          if (opts.tags) for (const tg of p.tags || []) links.push({ source: 'p:' + p.id, target: 't:' + tg, kind: 'tag' });
        }
      }
      if (opts.tracks) {
        const inPl = new Map();
        for (const p of S.playlists.values()) for (const id of p.trackIds) (inPl.get(id) || inPl.set(id, []).get(id)).push(p.id);
        for (const t of S.tracks.values()) {
          const ls = [];
          if (opts.tags) for (const tg of t.tags) ls.push({ source: 's:' + t.id, target: 't:' + tg, kind: 'tag' });
          if (opts.playlists) for (const pid of inPl.get(t.id) || []) ls.push({ source: 's:' + t.id, target: 'p:' + pid, kind: 'playlist' });
          if (opts.cats) ls.push({ source: 's:' + t.id, target: 'c:' + t.category, kind: 'cat' });
          if (!ls.length && !opts.orphans) continue;
          add({ id: 's:' + t.id, type: 'track', label: t.title, sub: t.artist, ref: t.id, color: catColors[t.category] });
          links.push(...ls);
        }
      }
      graphHandle = window.MusicGraph.mount(wrap, { nodes, links }, {
        colors: { line: v('--graph-link'), text: v('--text'), text2: v('--text-2'), text3: v('--text-3'), tag: v('--text'), accent: v('--text'), playlist: v('--text'), bg: v('--bg') },
        current: () => currentId() ? 's:' + currentId() : null,
        onClick: (n) => {
          if (n.type === 'track') { const ids = sorted([...S.tracks.values()]).map((t) => t.id); playList(ids, ids.indexOf(n.ref)); }
          else if (n.type === 'tag') go('#/tag/' + encodeURIComponent(n.ref));
          else if (n.type === 'playlist') go('#/pl/' + n.ref);
          else if (n.type === 'cat') go('#/cat/' + n.ref);
        },
      });
    };
    const toggle = (key, label) => h('label', { class: 'check' }, h('input', {
      type: 'checkbox', checked: !!opts[key], onchange: (e) => { opts[key] = e.target.checked; store.set('graphOpts', opts); build(); },
    }), label);
    const ui = h('div', { class: 'graph-ui' },
      toggle('tracks', 'Songs'), toggle('tags', 'Tags'), toggle('playlists', 'Playlists'), toggle('cats', 'Categories'), toggle('orphans', 'Untagged songs'),
      h('div', { class: 'legend' },
        h('span', null, h('i', { class: 'shape song' }), 'Song'),
        h('span', null, h('i', { class: 'shape tag' }), 'Tag'),
        h('span', null, h('i', { class: 'shape playlist' }), 'Playlist'),
        opts.cats ? h('span', null, h('i', { class: 'shape cat' }), 'Category') : null));
    wrap.append(ui);
    setTimeout(build, 0); // after the wrap is in the DOM so it has a size
    return wrap;
  }

  // ---- add songs: upload audio files, or copy them into the library folder on the computer
  function addView() {
    const fileInput = h('input', { type: 'file', multiple: true, accept: 'audio/*,.mp3,.m4a,.flac,.wav,.ogg,.opus', class: 'hidden' });
    const upCat = catSelect('uncategorized');
    const upStatus = h('div', { class: 'sub', style: { marginTop: '8px' } });
    const upload = async (files) => {
      files = [...files];
      let ok = 0;
      for (const [i, f] of files.entries()) {
        upStatus.textContent = `Uploading ${i + 1}/${files.length}: ${f.name}`;
        try {
          const r = await fetch('/api/upload', {
            method: 'POST', body: f,
            headers: { 'X-Requested-With': 'music', 'X-Filename': encodeURIComponent(f.name), 'X-Category': upCat.value, 'Content-Type': 'application/octet-stream' },
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
          ok++;
        } catch (err) { toast(`${f.name}: ${err.message}`, true); }
      }
      upStatus.textContent = `Uploaded ${ok} of ${files.length}`;
      await loadLibrary(); render();
    };
    fileInput.addEventListener('change', () => fileInput.files.length && upload(fileInput.files));
    const drop = h('div', { class: 'drop' }, 'Drop audio files here or ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); fileInput.click(); } }, 'choose files'), fileInput);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); upload(e.dataTransfer.files); });


    return [
      header({ eyebrow: 'Your music', title: 'Add songs', art: artBox('plus'), sub: 'Upload audio files from this device, or copy them into the library folder on the computer.' }),
      h('div', { class: 'panel' }, h('h3', null, 'Upload files'),
        h('p', null, 'Files go to library/Uploads on the computer. You can also copy files straight into the library folder; they show up within 10 minutes or after a rescan.'),
        h('div', { class: 'row', style: { marginBottom: '10px' } }, field('Category for uploads', upCat)), drop, upStatus,
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async (e) => { e.target.disabled = true; try { const r = await api('POST', '/api/rescan'); await loadLibrary(); render(); toast(`Scan done: +${r.added} −${r.removed}`); } finally { e.target.disabled = false; } } }, 'Rescan library folder'))),
    ];
  }

  // ---- settings
  // ---- guest links (Settings panel)
  const untilText = (t) => {
    const m = Math.round((t - Date.now()) / 6e4);
    if (m <= 0) return 'expired';
    return m >= 1440 ? `${Math.round(m / 1440)}d left` : m >= 60 ? `${Math.round(m / 60)}h left` : `${m}m left`;
  };
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('Link copied'); }
    catch { window.prompt('Copy this link', text); }
  }
  async function shareLink(l) {
    if (navigator.share) { try { await navigator.share({ title: 'Listen with me', url: l.url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    copyText(l.url);
  }
  function guestPanel() {
    const panel = h('div', { class: 'panel' }, h('h3', null, 'Guest links'));
    const list = h('div', { class: 'glinks' });
    const label = h('input', { class: 'input', placeholder: 'e.g. Sam', maxlength: '60' });
    const scope = h('select', { class: 'input' }, h('option', { value: 'all' }, 'Whole library'),
      [...S.playlists.values()].map((p) => h('option', { value: 'pl:' + p.id }, 'Playlist: ' + p.name)));
    const hours = h('select', { class: 'input' },
      [[1, '1 hour'], [3, '3 hours'], [12, '12 hours'], [24, '1 day'], [72, '3 days'], [168, '1 week']].map(([v, t]) => h('option', { value: v }, t)));
    hours.value = '24';
    const along = h('input', { type: 'checkbox', checked: true });
    const canTag = h('input', { type: 'checkbox' });
    const intro = h('p', null, 'Make a temporary link so friends can listen without your password. They can play what you share, listen along with you and with each other, and, if you allow it, add tags. They cannot edit or delete your things. Turn a link off at any time.');

    const draw = (data) => {
      if (!data.enabled) {
        panel.replaceChildren(panel.firstChild, h('p', null, 'Guest links are not switched on in the server settings.'));
        return;
      }
      list.replaceChildren(...(data.links.length ? data.links.map((l) => {
        const live = l.status === 'active';
        return h('div', { class: 'glink' + (live ? '' : ' off') },
          h('div', null,
            h('div', { class: 'name' }, l.label),
            h('div', { class: 'meta' }, [l.scopeName, l.listenAlong ? 'listen along' : null, l.canTag ? 'can add tags' : null, live ? untilText(l.expiresAt) : l.status,
              l.opens ? `opened ${l.opens}×` : 'not opened yet', live && l.lastSeen && Date.now() - l.lastSeen < 120000 ? 'listening now' : null].filter(Boolean).join(' · '))),
          h('div', { class: 'acts' },
            live ? h('button', { class: 'btn', onclick: () => shareLink(l) }, navigator.share ? 'Share' : 'Copy') : null,
            h('button', {
              class: 'btn' + (live ? ' danger' : ''), onclick: async () => {
                if (live && !confirm(`Turn off ${l.label}'s link? They lose access right away.`)) return;
                await api('DELETE', `/api/guest-links/${l.id}`).catch((e) => toast(e.message, true)); refresh();
              },
            }, live ? 'Turn off' : 'Remove')),
          live ? h('div', { class: 'url' }, l.url) : null);
      }) : [h('div', { class: 'meta', style: { color: 'var(--text-3)', fontSize: '13px' } }, 'No guest links yet')]));
    };
    const create = async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      try {
        const sc = scope.value.startsWith('pl:') ? { type: 'playlist', id: scope.value.slice(3) } : { type: 'all' };
        const l = await api('POST', '/api/guest-links', { label: label.value, hours: Number(hours.value), scope: sc, listenAlong: along.checked, canTag: canTag.checked });
        label.value = '';
        await refresh();
        shareLink(l);
      } catch (err) { toast(err.message, true); }
      btn.disabled = false;
    };
    async function refresh() { try { draw(await api('GET', '/api/guest-links')); } catch {} }
    panel.append(intro,
      h('div', { class: 'row' }, field('Name (for you)', label), field('Share', scope), field('Expires after', hours)),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('div', { class: 'row', style: { gap: '16px' } },
          h('label', { class: 'check' }, along, 'Listen along together'),
          h('label', { class: 'check', title: 'They can add tags to songs, and remove only the ones they added' }, canTag, 'Let them add tags')),
        h('button', { class: 'btn primary', onclick: create }, 'Create link')),
      list);
    refresh();
    return panel;
  }

  function settingsView() {
    const status = h('dl', { class: 'kv' }, h('dt', null, 'Loading…'));
    api('GET', '/api/status').then((s) => {
      const ago = s.bridgeSeen ? Math.round((Date.now() - s.bridgeSeen) / 1000) : null;
      status.replaceChildren(
        h('dt', null, 'Songs'), h('dd', null, s.tracks),
        h('dt', null, 'Last scan'), h('dd', null, s.lastScan.at ? new Date(s.lastScan.at).toLocaleString() : '—'),
        h('dt', null, 'Discord status'), h('dd', null, ago == null ? 'Bridge not running' : ago < 30 ? 'Connected' : `Last seen ${ago}s ago`),
        h('dt', null, 'Now playing'), h('dd', null, s.presence.playing ? `${s.presence.title} — ${s.presence.artist}` : 'Nothing'));
    }).catch(() => {});

    const cur = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' });
    const nw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password' });
    const nw2 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password' });
    const changePw = async () => {
      if (nw.value !== nw2.value) return toast('New passwords do not match', true);
      try { await api('POST', '/api/password', { current: cur.value, next: nw.value }); cur.value = nw.value = nw2.value = ''; toast('Password changed. Other devices were signed out.'); }
      catch (err) { toast(err.message, true); }
    };

    const catRows = h('div', null, S.cats.map((c) => {
      const inp = h('input', { class: 'input', value: c.name });
      return h('div', { class: 'cat-row' }, h('span', { class: 'dot', style: { background: catColor(c.id) } }), inp,
        h('button', { class: 'btn', onclick: async () => { try { const u = await api('PATCH', `/api/categories/${c.id}`, { name: inp.value }); c.name = u.name; render(); toast('Renamed'); } catch (err) { toast(err.message, true); } } }, 'Save'),
        c.id !== 'uncategorized' ? h('button', { class: 'btn icon danger', html: icon('trash'), 'aria-label': 'Delete', onclick: () => deleteCategory(c) }) : null);
    }));

    return [
      header({ eyebrow: 'Server', title: 'Settings', art: artBox('settings') }),
      h('div', { class: 'panel' }, h('h3', null, 'Status'), status),
      guestPanel(),
      h('div', { class: 'panel' }, h('h3', null, 'Categories'), catRows,
        h('button', { class: 'btn', onclick: newCategory }, h('span', { html: icon('plus'), style: { display: 'contents' } }), 'Add category')),
      h('div', { class: 'panel' }, h('h3', null, 'Password'),
        field('Current password', cur), h('div', { class: 'row' }, field('New password', nw), field('Repeat new password', nw2)),
        h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: changePw }, 'Change password'),
          h('button', { class: 'btn', onclick: async () => { await api('POST', '/api/logout'); location.href = '/login.html'; } }, 'Sign out this device'))),
    ];
  }

  // ---- render
  function renderView() {
    graphHandle?.destroy(); graphHandle = null;
    const v = S.view;
    const isGraph = !S.query && v.type === 'graph';
    mainEl.style.overflow = isGraph ? 'hidden' : '';
    let out;
    if (S.query) out = searchView();
    else out = (VIEWS[v.type] || VIEWS.all)(v.arg);
    content.replaceChildren(...[].concat(out).flat(Infinity).filter(Boolean));
  }
  function render() { renderSidebar(); renderView(); renderPlayerMeta(); }

  // ============================================================ player
  const audio = new Audio();
  audio.preload = 'auto';
  let pendingStart = false;
  const P = {};

  function buildPlayer() {
    const btn = (name, cls, label, fn) => h('button', { class: 'ctrl ' + cls, html: icon(name), 'aria-label': label, title: label, onclick: fn });
    P.cover = h('div', { class: 'cover ph' });
    P.title = h('div', { class: 'np-title' }, 'Nothing playing');
    P.artist = h('div', { class: 'np-artist' }, '');
    P.shuffle = btn('shuffle', 'opt', 'Shuffle', () => toggleShuffle());
    P.prev = btn('prev', '', 'Previous', prev);
    P.play = btn('play', 'play', 'Play', togglePlay);
    P.next = btn('next', '', 'Next', () => next(false));
    P.repeat = btn('repeat', 'opt', 'Repeat', () => cycleRepeat());
    P.cur = h('span', null, '0:00');
    P.dur = h('span', null, '0:00');
    P.seek = h('input', { type: 'range', min: 0, max: 1, step: 0.1, value: 0, 'aria-label': 'Seek' });
    const V = window.makeVolume({ audio, h, icon, get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v) });
    let seeking = false;
    P.seek.addEventListener('input', () => { seeking = true; P.cur.textContent = fmt(P.seek.value); P.seek.style.setProperty('--p', (P.seek.value / (P.seek.max || 1)) * 100 + '%'); });
    P.seek.addEventListener('change', () => { seeking = false; if (F.follow) ctl('seek', { position: Number(P.seek.value) }); else audio.currentTime = Number(P.seek.value); });
    P.isSeeking = () => seeking;
    const np = h('div', { class: 'np', style: { cursor: 'pointer' }, onclick: () => { clearSearch(); go('#/queue'); } }, P.cover, h('div', { class: 'np-text' }, P.title, P.artist));
    $('#player').replaceChildren(np,
      h('div', { class: 'center' }, h('div', { class: 'controls' }, P.shuffle, P.prev, P.play, P.next, P.repeat, V.button), h('div', { class: 'seek' }, P.cur, P.seek, P.dur)),
      h('div', { class: 'right' }, h('button', { class: 'ctrl', html: icon('queue'), title: 'Up next', onclick: () => { clearSearch(); go('#/queue'); } }),
        V.deskIcon, V.desk));
  }
  function renderControls() {
    P.play.innerHTML = icon(audio.paused ? 'play' : 'pause');
    P.play.title = audio.paused ? 'Play' : 'Pause';
    P.shuffle.classList.toggle('on', S.shuffle);
    P.repeat.classList.toggle('on', S.repeat !== 'off');
    P.repeat.innerHTML = icon('repeat') + (S.repeat === 'one' ? '<span class="badge">1</span>' : '');
  }
  function renderPlayerMeta() {
    const t = S.tracks.get(currentId());
    const c = coverEl(t);
    P.cover.replaceWith(c); P.cover = c;
    P.title.textContent = t ? t.title : 'Nothing playing';
    P.artist.textContent = t ? (t.artist || 'Unknown artist') : '';
    document.title = t && !audio.paused ? `${t.title} · ${t.artist || 'Melodic'}` : 'Melodic';
    renderControls();
  }
  function highlightPlaying() {
    const id = currentId();
    document.querySelectorAll('.track').forEach((r) => r.classList.toggle('playing', r.dataset.id === id));
  }
  function updateSeek() {
    if (P.isSeeking()) return;
    const d = audio.duration || S.tracks.get(currentId())?.duration || 0;
    P.seek.max = d || 1;
    P.seek.value = audio.currentTime || 0;
    P.seek.style.setProperty('--p', d ? (audio.currentTime / d) * 100 + '%' : '0%');
    P.cur.textContent = fmt(audio.currentTime);
    P.dur.textContent = fmt(d);
  }

  // Listening together is shared: while following a friend, play/pause/seek/skip and picking a song are sent to
  // their player (which leads) and ours follows. Only Leave in the friend bar ends it.
  function playList(ids, i, shuffle) {
    if (!ids.length) return;
    if (F.follow) { ctl('track', { trackId: ids[i], queue: ids.slice(0, 500), ctx: viewName() }); return; }
    playLocal(ids, i, shuffle);
  }
  // what the list you're playing from is called ("Next from: On Repeat")
  function viewName() {
    const v = S.view;
    if (S.query) return `Search “${S.query}”`;
    if (v.type === 'cat') return catName(v.arg);
    if (v.type === 'pl') return S.playlists.get(v.arg)?.name || 'Playlist';
    if (v.type === 'tag') return '#' + v.arg;
    if (v.type === 'queue') return S.ctx || 'Your queue';
    if (v.type === 'graph') return 'Graph';
    return 'All songs';
  }
  // Tapping a song plays that list from there, but songs queued by hand stay queued: they play right after it,
  // then the list carries on (like Spotify).
  function playLocal(ids, i, shuffle, ctx = viewName()) {
    const keep = queuedBlock();
    const k = keep.indexOf(ids[i]); if (k >= 0) keep.splice(k, 1);
    S.ctx = ctx;
    if (shuffle != null && shuffle !== S.shuffle) S.shuffle = shuffle;
    if (S.shuffle) {
      const first = ids[i];
      S.orig = [...ids];
      S.queue = [first, ...shuffleArr(ids.filter((_, j) => j !== i))];
      S.qi = 0;
    } else { S.queue = [...ids]; S.orig = null; S.qi = i; }
    S.queue.splice(S.qi + 1, 0, ...keep);
    added = keep;
    loadAndPlay(true);
  }
  function loadAndPlay(autoplay, startAt = 0) {
    const t = S.tracks.get(currentId());
    if (!t) return;
    audio.src = `/api/tracks/${t.id}/stream`;
    listen.loaded(t.id);
    if (startAt) audio.addEventListener('loadedmetadata', () => { try { audio.currentTime = startAt; } catch {} updateSeek(); }, { once: true });
    pendingStart = autoplay;
    if (autoplay) audio.play().catch((e) => { if (e.name !== 'AbortError') toast('Tap play to start', true); });
    else audio.load();
    setMediaSession(t);
    renderPlayerMeta(); highlightPlaying(); updateSeek(); persist();
    if (S.view.type === 'queue' && !S.query) renderView();
  }
  function togglePlay() {
    if (F.follow) { ctl(audio.paused ? 'play' : 'pause'); return; }
    if (!currentId()) { const ids = sorted([...S.tracks.values()]).map((t) => t.id); if (ids.length) playList(ids, 0, S.shuffle); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function next(auto) {
    if (F.follow) { if (auto) pollFriends(); else ctl('next'); return; }
    nextLocal(auto);
  }
  function nextLocal(auto) {
    if (auto && S.repeat === 'one') { audio.currentTime = 0; pendingStart = true; audio.play(); return; }
    if (S.qi < S.queue.length - 1) { const blk = queuedBlock(); if (blk.length) added.splice(added.indexOf(blk[0]), 1); S.qi++; loadAndPlay(true); }
    else if (S.repeat === 'all' && S.queue.length) { S.qi = 0; loadAndPlay(true); }
    else if (!auto) toast('End of queue');
  }
  function prev() {
    if (F.follow) { ctl('prev'); return; }
    prevLocal();
  }
  function prevLocal() {
    if (audio.currentTime > 3 || S.qi <= 0) { audio.currentTime = 0; return; }
    const keep = queuedBlock(); // going back: the queued songs still come right after
    S.queue.splice(S.qi + 1, keep.length); S.qi--; S.queue.splice(S.qi + 1, 0, ...keep);
    loadAndPlay(true);
  }
  function toggleShuffle() {
    S.shuffle = !S.shuffle;
    const cur = currentId();
    const keep = queuedBlock();
    S.queue.splice(S.qi + 1, keep.length);
    if (S.shuffle && S.queue.length > 1) {
      S.orig = [...S.queue];
      const rest = S.queue.filter((_, j) => j !== S.qi);
      S.queue = cur ? [cur, ...shuffleArr(rest)] : shuffleArr(rest);
      S.qi = cur ? 0 : -1;
    } else if (!S.shuffle && S.orig) {
      S.queue = S.orig; S.orig = null; S.qi = Math.max(0, S.queue.indexOf(cur));
    }
    S.queue.splice(S.qi + 1, 0, ...keep);
    renderControls(); persist();
    toast(S.shuffle ? 'Shuffle on' : 'Shuffle off');
  }
  function cycleRepeat() {
    S.repeat = { off: 'all', all: 'one', one: 'off' }[S.repeat];
    renderControls(); persist();
    toast({ off: 'Repeat off', all: 'Repeat all', one: 'Repeat one' }[S.repeat]);
  }
  // Queued songs play right after the current one, in the order they were added ("Play next" jumps in front),
  // and then the list you were playing carries on, like Spotify's queue.
  let added = store.get('player', {})?.added || []; // songs queued by hand that haven't played yet
  function queuedBlock() { // the hand-queued songs waiting right after the current one
    const left = [...added], out = [];
    for (let at = S.qi + 1; at < S.queue.length; at++) { const k = left.indexOf(S.queue[at]); if (k < 0) break; left.splice(k, 1); out.push(S.queue[at]); }
    return out;
  }
  const queueSpot = (playNext) => S.qi + 1 + (playNext ? 0 : queuedBlock().length);
  function jumpTo(i) { // tapping a song further down Up next: the hand-queued songs stay queued
    const keep = queuedBlock();
    if (i > S.qi + keep.length) { S.queue.splice(S.qi + 1, keep.length); i -= keep.length; S.qi = i; S.queue.splice(i + 1, 0, ...keep); }
    else { added = keep.slice(i - S.qi); S.qi = i; } // tapped one of the queued songs: the ones before it are skipped
    loadAndPlay(true);
  }
  function enqueue(ids, playNext) {
    if (F.follow) { // listening along with a friend: it goes into the shared queue at the front of the group
      for (const trackId of (playNext ? [...ids].reverse() : ids)) api('POST', '/api/guest-control', { id: F.follow, action: 'queue', trackId, next: playNext }).catch((e) => toast(e.message, true));
      toast(playNext ? 'Playing next for everyone' : 'Added to the shared queue');
      return;
    }
    enqueueLocal(ids, playNext);
    toast(playNext ? 'Playing next' : 'Added to queue');
  }
  function enqueueLocal(ids, playNext) {
    if (!currentId()) { playList(ids, 0, false); return; }
    S.queue.splice(queueSpot(playNext), 0, ...ids);
    added.push(...ids);
    persist(); report();
    if (S.view.type === 'queue') renderView();
  }
  // Up next while we listen along with a friend: everyone in the group sees and edits the same queue.
  // Tap a song to jump there for everyone; Remove from queue (⋯) takes it out for everyone.
  let sharedKey = '';
  const sharedOf = (g) => { const items = (g?.upNext || []).filter((x) => S.tracks.has(x.id)); return { items, n: Math.min(g?.queued || 0, items.length) }; };
  function sharedQueueView() {
    const g = F.guests.find((x) => x.id === F.follow);
    const { items, n } = sharedOf(g);
    sharedKey = JSON.stringify([g?.trackId, items.map((x) => x.id), n, g?.ctx]);
    const ids = items.map((x) => x.id);
    const shared = (from) => ({
      pick: (i) => ctl('jump', { trackId: ids[from + i], offset: from + i }),
      remove: (i) => {
        const k = from + i, id = ids[k];
        api('POST', '/api/guest-control', { id: F.follow, action: 'remove', trackId: id, offset: k }).catch((e) => toast(e.message, true));
        if (g.upNext[k]?.id === id) { g.upNext.splice(k, 1); if (k < (g.queued || 0)) g.queued--; } // gone right away; their player confirms
        renderView();
      },
    });
    const who = g ? (g.via ? `${g.label} (with ${g.via.label})` : g.label) : 'your friend';
    return [
      header({ eyebrow: `Listening together with ${who}`, title: 'Up next', art: artBox('queue'), sub: 'Everyone listening together hears this queue. Tap a song to jump there, or use ⋯ to remove it.' }),
      g?.trackId && S.tracks.has(g.trackId) ? [h('div', { class: 'section-title' }, 'Now playing'), trackList([g.trackId], { shared: { now: true } })] : null,
      n ? [h('div', { class: 'section-title' }, 'Next in queue'), trackList(ids.slice(0, n), { shared: shared(0) })] : null,
      ids.length > n ? [h('div', { class: 'section-title' }, `Next from: ${g?.ctx || 'their list'}`), trackList(ids.slice(n), { shared: shared(n) })] : null,
      !ids.length ? trackList([], { emptyTitle: 'Nothing up next', emptyText: 'Use ⋯ on any song and choose Add to queue: it goes into the shared queue.' }) : null,
    ];
  }
  function removeFromQueue(i) {
    if (i === S.qi) return toast('That song is playing', true);
    const blockLen = queuedBlock().length;
    if (i > S.qi && i <= S.qi + blockLen) added.splice(added.indexOf(S.queue[i]), 1);
    S.queue.splice(i, 1);
    if (i < S.qi) S.qi--;
    persist(); report(); // report: the people listening along see it gone too
    if (S.view.type === 'queue') renderView();
  }

  // ---- reporting to server (powers the Discord status) + persistence
  // A position reported at the instant playback starts is ~0.1 s early (audio output is still spinning up),
  // so send a "settled" report shortly after any start/seek. Report more often while a friend follows us.
  let lastReport = 0, settleTimer = 0;
  const settle = () => { clearTimeout(settleTimer); settleTimer = setTimeout(() => { if (!audio.paused) report(); }, 1500); };
  const DEV = store.get('devId', null) || (() => { const d = Math.random().toString(36).slice(2, 14); store.set('devId', d); return d; })();
  let seq = Date.now() * 10; // monotonic across reloads
  function report(started = false) {
    lastReport = Date.now();
    const id = currentId();
    if (!id) return;
    api('POST', '/api/now-playing', { trackId: id, position: audio.currentTime || 0, paused: audio.paused, device: deviceName, started, followId: F.follow, at: serverNow(), dev: DEV, seq: ++seq, upNext: S.queue.slice(S.qi + 1, S.qi + 16), queued: queuedBlock().length, ctx: S.ctx || '', q: 3 }).catch(() => {});
  }
  function persist() {
    store.set('player', { added, ctx: S.ctx, queue: S.queue.slice(0, 2000), qi: S.qi, orig: S.orig?.slice(0, 2000) || null, shuffle: S.shuffle, repeat: S.repeat, pos: audio.currentTime || 0, cur: currentId() });
  }
  function restore() {
    const s = store.get('player', null);
    if (!s) return;
    S.queue = (s.queue || []).filter((id) => S.tracks.has(id));
    S.orig = s.orig ? s.orig.filter((id) => S.tracks.has(id)) : null;
    S.shuffle = !!s.shuffle; S.repeat = s.repeat || 'off'; S.ctx = s.ctx || '';
    S.qi = Math.max(-1, S.queue.indexOf(s.cur));
    if (S.qi < 0 && S.queue.length) S.qi = 0;
    if (currentId()) loadAndPlay(false, s.pos || 0);
  }

  function setMediaSession(t) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title, artist: t.artist || '', album: t.album || catName(t.category),
        artwork: noCover.has(t.id) ? [] : [{ src: `${location.origin}/api/tracks/${t.id}/cover`, sizes: '600x600', type: 'image/jpeg' }],
      });
    } catch {}
  }
  function initMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const set = (a, fn) => { try { navigator.mediaSession.setActionHandler(a, fn); } catch {} };
    set('play', () => { if (audio.paused) togglePlay(); });
    set('pause', () => { if (!audio.paused) togglePlay(); });
    set('previoustrack', prev);
    set('nexttrack', () => next(false));
    set('seekto', (d) => { if (F.follow) ctl('seek', { position: d.seekTime }); else { audio.currentTime = d.seekTime; updateSeek(); } });
  }

  audio.addEventListener('playing', () => { report(pendingStart); pendingStart = false; settle(); renderPlayerMeta(); });
  audio.addEventListener('play', renderControls);
  audio.addEventListener('pause', () => { report(); renderPlayerMeta(); persist(); });
  audio.addEventListener('seeked', () => { report(); settle(); });
  audio.addEventListener('ended', () => next(true));
  audio.addEventListener('loadedmetadata', updateSeek);
  audio.addEventListener('error', () => {
    if (!audio.src || !currentId()) return;
    const t = S.tracks.get(currentId());
    toast(`Can't play “${t?.title || 'this song'}”`, true);
  });
  let lastUi = 0;
  audio.addEventListener('timeupdate', () => {
    const now = performance.now();
    if (now - lastUi < 250) return;
    lastUi = now; updateSeek();
    if ('mediaSession' in navigator && audio.duration && isFinite(audio.duration)) {
      try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch {}
    }
  });
  // ---- listening stats for Wrapped: count only the seconds that actually played (media time moving forward at
  // about wall-clock speed, so seeks don't count), bucketed by local day + hour. Sent in batches with an id, so a
  // retry after a lost response isn't counted twice. Unsent batches survive a reload in localStorage.
  const listen = (() => {
    const pad = (n) => String(n).padStart(2, '0');
    let buf = {}, out = store.get('listenOut', []), id = null, heard = 0, counted = false, lastCT = null, lastWall = 0, sending = false;
    const mark = () => { lastCT = audio.currentTime; lastWall = performance.now(); };
    function tick() {
      if (!id) return;
      const ct = audio.currentTime, wall = performance.now();
      const prev = lastCT, d = ct - prev, el = (wall - lastWall) / 1000;
      lastCT = ct; lastWall = wall;
      if (audio.paused || prev == null || !(d > 0) || d > el * 1.25 + 1.5) return;
      heard += d;
      const now = new Date();
      const key = `${id}|${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}|${now.getHours()}`;
      const e = buf[key] ||= { s: 0, p: 0 };
      e.s += d;
      const len = S.tracks.get(id)?.duration || audio.duration || 60;
      if (!counted && heard >= Math.min(30, len / 2)) { counted = true; e.p++; }
    }
    function pack() {
      const items = Object.entries(buf).filter(([, e]) => e.s >= 0.5 || e.p).map(([k, e]) => {
        const [tid, day, hour] = k.split('|');
        return { id: tid, day, hour: Number(hour), s: Math.round(e.s * 10) / 10, p: e.p };
      });
      buf = {};
      if (items.length) out.push({ batch: Math.random().toString(36).slice(2, 14) + Date.now().toString(36), items });
      out = out.slice(-50);
      store.set('listenOut', out);
    }
    async function flush(leaving = false) {
      tick(); pack();
      if (sending || !out.length) return;
      sending = true;
      try {
        for (const b of [...out]) {
          const r = await fetch('/api/listen', { method: 'POST', keepalive: leaving, headers: { 'X-Requested-With': 'music', 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
          if (!r.ok) break;
          out = out.filter((x) => x !== b); store.set('listenOut', out);
        }
      } catch {} finally { sending = false; }
    }
    audio.addEventListener('timeupdate', tick);
    audio.addEventListener('playing', mark);
    audio.addEventListener('pause', () => { tick(); flush(); });
    audio.addEventListener('seeking', () => { tick(); lastCT = null; });
    audio.addEventListener('seeked', mark);
    audio.addEventListener('ended', () => { tick(); heard = 0; counted = false; flush(); }); // a replay is a new play
    window.addEventListener('pagehide', () => flush(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });
    setInterval(() => { if (Object.keys(buf).length || out.length) flush(); }, 60000);
    setTimeout(flush, 3000); // anything left over from last time
    return {
      loaded(tid) { tick(); id = tid; heard = 0; counted = false; lastCT = null; },
      flush,
    };
  })();

  setInterval(() => {
    if (audio.paused) return;
    const followed = F.guests.some((g) => g.following);
    if (Date.now() - lastReport > (followed ? 6000 : 20000)) { report(); persist(); }
  }, 2000);

  // ============================================================ friends on guest links: listen along with them
  // Updates are pushed by the server (server-sent events); positions are in server time, synced NTP-style.
  // Drift is corrected like Jellyfin SyncPlay: small drift -> nudge playback speed, large drift -> seek.
  const F = { guests: [], follow: null, saved: null, serverAt: 0, recvAt: 0 };
  const friendsEl = h('div', { class: 'friends' });
  let clockOffset = 0, clockRtt = Infinity;
  async function syncClock(n = 3) {
    clockRtt = Infinity;
    for (let i = 0; i < n; i++) {
      const t0 = Date.now();
      let r; try { r = await api('GET', '/api/ping'); } catch { return; }
      const t1 = Date.now();
      if (t1 - t0 < clockRtt) { clockOffset = r.now - (t0 + t1) / 2; clockRtt = t1 - t0; }
    }
  }
  const serverNow = () => Date.now() + clockOffset;
  let pending = null;
  function ctl(action, extra = {}) {
    pending = { action, ...extra, from: currentId(), until: Date.now() + 6000 };
    api('POST', '/api/guest-control', { id: F.follow, action, ...extra }).catch((e) => { pending = null; toast(e.message, true); followSync(); });
    if (action === 'pause') audio.pause();
    else if (action === 'play') audio.play().catch(() => {});
    else if (action === 'seek') { audio.currentTime = extra.position; updateSeek(); }
  }
  function pendingBlocks(g) {
    if (!pending) return false;
    const done = pending.action === 'pause' ? g.paused : pending.action === 'play' ? !g.paused
      : pending.action === 'seek' ? Math.abs(friendTarget(g) - pending.position) < 1.5
      : pending.action === 'track' ? g.trackId === pending.trackId : g.trackId !== pending.from;
    if (done || Date.now() > pending.until) { pending = null; return false; }
    return true;
  }
  function onControl(c) { // a friend listening along with us pressed something
    if (c.dev && c.dev !== DEV) return; // only the device that's actually playing acts
    const who = c.from || 'Your friend';
    if (c.action === 'pause') { audio.pause(); toast(`${who} paused`); }
    else if (c.action === 'play') audio.play().catch(() => toast('Tap play to resume', true));
    else if (c.action === 'seek') { audio.currentTime = c.position; updateSeek(); }
    else if (c.action === 'next') nextLocal(false);
    else if (c.action === 'prev') prevLocal();
    else if (c.action === 'track' && S.tracks.has(c.trackId)) {
      const q = (c.queue || []).filter((id) => S.tracks.has(id));
      playLocal(q.length ? q : [c.trackId], Math.max(0, q.indexOf(c.trackId)), null, c.ctx ? `${c.ctx} (${who})` : `${who}'s pick`);
      toast(`${who} played “${S.tracks.get(c.trackId).title}”`);
    } else if (c.action === 'jump') { // tapped a song further down the shared Up next
      const want = S.qi + 1 + (c.offset || 0);
      const at = S.queue[want] === c.trackId ? want : S.queue.indexOf(c.trackId, S.qi + 1);
      if (at > S.qi) jumpTo(at);
    } else if (c.action === 'remove') { // a friend took a song out of the shared Up next
      const want = S.qi + 1 + (c.offset || 0);
      const at = S.queue[want] === c.trackId ? want : S.queue.indexOf(c.trackId, S.qi + 1);
      if (at > S.qi) { removeFromQueue(at); const t = S.tracks.get(c.trackId); if (t) toast(`${who} removed “${t.title}” from the queue`); }
    } else if (c.action === 'queue' && S.tracks.has(c.trackId)) {
      enqueueLocal([c.trackId], c.next);
      toast(`${who} ${c.next ? 'is playing' : 'queued'} “${S.tracks.get(c.trackId).title}”${c.next ? ' next' : ''}`);
    }
  }
  let ctlSeen = null;
  function takeControl(c) { // apply each command once, whichever channel brings it; never replay on load
    if (!c?.seq) return;
    if (ctlSeen == null) { ctlSeen = c.seq; return; }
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
    if (document.hidden && audio.paused && !F.follow) { location.reload(); return; }
    updShown = true;
    document.body.append(h('div', { class: 'update-bar', role: 'status' }, h('span', null, 'Melodic was updated.'), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload')));
  }
  function applyControls(d) { // every recent command, oldest first; on first contact just remember where we are
    const list = (d.controls || (d.control ? [d.control] : [])).filter((c) => c?.seq).sort((a, b) => a.seq - b.seq);
    if (ctlSeen == null) { ctlSeen = list.length ? list[list.length - 1].seq : 0; return; }
    for (const c of list) takeControl(c);
  }
  function onGuests(d) {
    applyControls(d); checkBuild(d.build);
    F.guests = d.guests; F.serverAt = d.now; F.recvAt = Date.now(); F.up = d.up || 0;
    if (F.follow) followSync();
    renderFriends();
    if (F.follow && S.view.type === 'queue' && !S.query) { // the shared Up next changed
      const g = F.guests.find((x) => x.id === F.follow), { items, n } = sharedOf(g);
      if (JSON.stringify([g?.trackId, items.map((x) => x.id), n, g?.ctx]) !== sharedKey) renderView();
    }
  }
  let fes = null, fTimer = 0;
  function connectFriends() {
    if (window.EventSource && !fes) {
      fes = new EventSource('/api/events');
      fes.addEventListener('guests', (e) => { try { onGuests(JSON.parse(e.data)); } catch {} });
      fes.addEventListener('control', (e) => { try { F.recvAt = Date.now(); takeControl(JSON.parse(e.data)); } catch {} });
      fes.addEventListener('hb', () => { F.recvAt = Date.now(); });
    }
    pollFriends();
  }
  async function pollFriends(force) {
    // While listening together (either direction) also check in every 4 s, so a pause lands even if the push
    // connection silently died; otherwise only when the push connection looks dead.
    clearTimeout(fTimer);
    const together = () => F.follow || F.guests.some((g) => g.following);
    const pushDead = () => !fes || fes.readyState !== 1 || Date.now() - F.recvAt > 25000;
    if (force || together() || pushDead()) {
      try { onGuests(await api('GET', '/api/guest-live')); } catch {}
      if (window.EventSource && fes && (fes.readyState === 2 || Date.now() - F.recvAt > 25000)) { try { fes.close(); } catch {} fes = null; F.recvAt = Date.now(); connectFriends(); return; }
    }
    // decide the next check-in from what we know *now*: quick while together or while the push link is down
    fTimer = setTimeout(pollFriends, together() || pushDead() ? 4000 : document.hidden ? 30000 : 12000);
  }
  const friendTarget = (g) => {
    const t = g.paused ? g.position : g.position + (serverNow() - F.serverAt) / 1000;
    return g.duration ? Math.min(t, g.duration) : t;
  };
  let fixTimer = 0;
  const follower = window.makeFollowSync(audio);
  function followSync() {
    const g = F.guests.find((x) => x.id === F.follow);
    if (!g && F.up && serverNow() - F.up < 90000) return; // the server just restarted: they'll be back in a moment
    if (!g || g.following) return stopFollowing(g ? `${g.label} is listening along with you now` : 'They stopped playing');
    if (!S.tracks.has(g.trackId)) return stopFollowing("Can't find that song in your library");
    if (pendingBlocks(g)) return;
    if (currentId() !== g.trackId) { S.queue = [g.trackId]; S.qi = 0; S.orig = null; loadAndPlay(!g.paused, friendTarget(g) + 0.2); return; }
    if (g.paused) { if (!audio.paused) audio.pause(); if (Math.abs(audio.currentTime - g.position) > 0.5) audio.currentTime = g.position; return; }
    if (audio.paused) audio.play().catch(() => toast('Tap play to listen along', true));
    fixDrift();
  }
  function fixDrift() {
    clearTimeout(fixTimer);
    const g = F.follow && F.guests.find((x) => x.id === F.follow);
    if (!g) { audio.playbackRate = 1; return; }
    const ok = !g.following && !g.paused && currentId() === g.trackId && !pending;
    follower.check(ok ? friendTarget(g) : null, g.trackId);
    fixTimer = setTimeout(fixDrift, 700);
  }
  function startFollowing(id) {
    if (!F.follow) F.saved = { queue: [...S.queue], qi: S.qi };
    F.follow = id;
    follower.reset();
    followSync(); report(); renderFriends(); pollFriends();
    if (S.view.type === 'queue' && !S.query) renderView(); // Up next turns into the shared queue
    syncClock(3).then(() => F.follow && followSync());
  }
  function stopFollowing(msg) {
    if (!F.follow) return;
    F.follow = null; pending = null; clearTimeout(fixTimer); audio.playbackRate = 1;
    // keep the current song, then carry on with what was up next before
    if (F.saved) { const cur = currentId(); S.queue = [cur, ...F.saved.queue.slice(F.saved.qi + 1)].filter(Boolean); S.qi = S.queue.length ? 0 : -1; S.orig = null; F.saved = null; }
    persist(); report(); renderFriends();
    if (S.view.type === 'queue' && !S.query) renderView(); // back to your own queue
    if (typeof msg === 'string') toast(msg);
  }
  function renderFriends() {
    // the front of the group we're in (if we follow Ben who follows Ana, it's Ana): everyone with the same front is
    // already listening with us, so they get no "Listen along" button
    const followed = F.follow && F.guests.find((x) => x.id === F.follow);
    const myRoot = followed ? followed.via?.id || followed.id : null;
    friendsEl.replaceChildren(...F.guests.slice(0, 4).map((g) => {
      const on = F.follow === g.id;
      const who = g.multi ? `${g.label} · ${g.device}` : g.label;
      const song = `${g.paused ? 'Paused · ' : ''}${g.title}${g.artist ? ' — ' + g.artist : ''}`;
      const sameGroup = !on && !!myRoot && (g.via?.id === myRoot || g.id === myRoot);
      // who they're with goes first, so a long song title can't cut it off
      const what = g.following ? 'Listening together with you · can control your music'
        : sameGroup ? `Listening together with you · ${song}`
        : g.via ? `With ${g.via.label} · ${song}` : song;
      return h('div', { class: 'friend' + (on || sameGroup ? ' on' : '') + (g.paused && !on && !sameGroup ? ' idle' : '') },
        h('span', { class: 'live-dot' }),
        h('div', { class: 'txt' }, h('div', { class: 'who' }, on ? `Listening together with ${who}` : who), h('div', { class: 'what' }, what)),
        g.following || sameGroup ? null : on ? h('button', { class: 'btn', title: 'Stop listening together', onclick: () => stopFollowing() }, 'Leave')
          : h('button', { class: 'btn primary', onclick: () => startFollowing(g.id) }, 'Listen along'));
    }));
  }

  // ============================================================ boot
  async function boot() {
    $('#menuBtn').innerHTML = icon('menu');
    $('#searchIcon').outerHTML = icon('search');
    $('#menuBtn').addEventListener('click', () => app.classList.toggle('nav-open'));
    $('#scrimNav').addEventListener('click', closeNav);
    mainEl.addEventListener('scroll', () => $('#topbar').classList.toggle('scrolled', mainEl.scrollTop > 4), { passive: true });
    let qTimer;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(qTimer);
      qTimer = setTimeout(() => { S.query = e.target.value.trim(); S.select = null; renderSidebar(); renderView(); mainEl.scrollTop = 0; }, 120);
    });
    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === '/' && !typing) { e.preventDefault(); $('#search').focus(); }
      else if (e.key === ' ' && !typing && !e.target.closest('button')) { e.preventDefault(); togglePlay(); }
      else if (e.key === 'Escape' && e.target.id === 'search') { e.target.value = ''; S.query = ''; render(); e.target.blur(); }
    });
    window.addEventListener('hashchange', () => { S.view = parseHash(); S.select = null; closeMenu(); render(); mainEl.scrollTop = 0; });
    window.addEventListener('pagehide', persist);

    buildPlayer();
    initMediaSession();
    try { await loadLibrary(); } catch (err) { content.replaceChildren(h('div', { class: 'empty' }, h('h3', null, 'Could not load library'), err.message)); return; }
    S.view = parseHash();
    restore();
    render();
    document.body.append(friendsEl);
    syncClock(3);
    connectFriends();
    // pick up changes made on other devices when coming back to the app
    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState !== 'visible') return;
      pollFriends(true);
      try { await loadLibrary(); renderSidebar(); if (S.view.type !== 'graph' && !S.select) renderView(); } catch {}
    });
  }
  boot();
})();
