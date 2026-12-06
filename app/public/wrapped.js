'use strict';
// Wrapped: the owner's listening stats (minutes, top songs/artists/tags, when you listen) as a page plus a
// tap-through story. Data comes from /api/wrapped (seconds per song per local day, plays, seconds per hour).
window.MusicWrapped = (() => {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDay = (k, year) => parseDay(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined });
  const mins = (s) => Math.round(s / 60);
  const num = (n) => Math.round(n).toLocaleString();
  const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  const plural = (n, w) => `${num(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`;
  const minText = (s) => (s > 0 && s < 60 ? 'under a minute' : plural(mins(s), 'minute'));

  // ---------------------------------------------------------------- periods
  function periods(data) {
    const now = new Date(), ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const years = new Set(Object.keys(data.days).map((k) => k.slice(0, 4)));
    if (data.legacyDay) years.add(data.legacyDay.slice(0, 4));
    years.add(String(now.getFullYear()));
    return [
      { id: 'month', label: MONTHS[now.getMonth()], title: `${MONTHS[now.getMonth()]} ${now.getFullYear()}`, kind: 'month', key: ym, has: (k) => k.startsWith(ym) },
      ...[...years].sort().reverse().map((y) => ({ id: 'y' + y, label: y, title: y, kind: 'year', key: y, has: (k) => k.startsWith(y) })),
      { id: 'all', label: 'All time', title: 'All time', kind: 'all', has: () => true },
    ];
  }

  // ---------------------------------------------------------------- crunch the numbers
  function aggregate(data, P, tracks) {
    const info = (id) => {
      const t = tracks.get(id), m = data.meta[id] || {};
      return { id, title: t?.title || m.title || 'Deleted song', artist: (t ? t.artist : m.artist) || '', tags: (t ? t.tags : m.tags) || [], gone: !t };
    };
    const per = new Map();
    const add = (id, s, p) => { const e = per.get(id) || { s: 0, p: 0 }; e.s += s; e.p += p; per.set(id, e); };
    const days = new Map(), hours = Array(24).fill(0);
    let repeat = null;
    for (const [day, d] of Object.entries(data.days)) {
      if (!P.has(day)) continue;
      let tot = 0;
      for (const [id, s] of Object.entries(d.s || {})) { add(id, s, 0); tot += s; }
      for (const [id, p] of Object.entries(d.p || {})) { add(id, 0, p); if (!repeat || p > repeat.p) repeat = { id, day, p }; }
      (d.h || []).forEach((s, i) => { hours[i] += s; });
      if (tot) days.set(day, tot);
    }
    let legacy = null;
    if (data.legacy && data.legacyDay && P.has(data.legacyDay)) {
      legacy = { s: 0, p: 0 };
      for (const [id, e] of Object.entries(data.legacy.tracks || {})) { add(id, e.s, e.p); legacy.s += e.s; legacy.p += e.p; }
      if (!legacy.p) legacy = null;
    }
    const songs = [...per].map(([id, e]) => ({ ...info(id), ...e })).filter((x) => x.s >= 1 || x.p).sort((a, b) => b.p - a.p || b.s - a.s);
    const am = new Map(), tm = new Map();
    for (const x of songs) {
      if (x.artist) {
        const a = am.get(x.artist) || { name: x.artist, s: 0, p: 0, n: 0, top: x };
        a.s += x.s; a.p += x.p; a.n++; if (x.s > a.top.s) a.top = x;
        am.set(x.artist, a);
      }
      for (const t of x.tags) tm.set(t, (tm.get(t) || 0) + x.s);
    }
    const artists = [...am.values()].sort((a, b) => b.s - a.s || b.p - a.p);
    const tagSec = songs.reduce((a, x) => a + (x.tags.length ? x.s : 0), 0);
    const tags = [...tm].map(([tag, s]) => ({ tag, s, share: tagSec ? s / tagSec : 0 })).sort((a, b) => b.s - a.s);
    const sec = songs.reduce((a, x) => a + x.s, 0), plays = songs.reduce((a, x) => a + x.p, 0);
    // listening days, the biggest day, the longest run of days in a row
    const dayList = [...days].filter(([, s]) => s >= 30).map(([k]) => k).sort();
    let topDay = null;
    for (const [k, s] of days) if (!topDay || s > topDay.s) topDay = { day: k, s };
    let streak = { len: 0 }, run = 0, start = null, prev = null;
    for (const k of dayList) {
      const d = parseDay(k);
      run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
      if (run === 1) start = k;
      if (run > streak.len) streak = { len: run, from: start, to: k };
      prev = d;
    }
    // when you listen
    const hourTot = hours.reduce((a, b) => a + b, 0);
    let peak = 0;
    hours.forEach((s, i) => { if (s > hours[peak]) peak = i; });
    const band = (from, to) => { let s = 0; for (let i = from; i !== to; i = (i + 1) % 24) s += hours[i]; return s; };
    const moods = [
      { name: 'an early bird', short: 'Early bird', s: band(5, 11), text: 'Most of your music happens in the morning.' },
      { name: 'a daytime listener', short: 'Daytime listener', s: band(11, 17), text: 'You keep the music going through the day.' },
      { name: 'an evening listener', short: 'Evening listener', s: band(17, 21), text: 'Evenings are when you press play.' },
      { name: 'a night owl', short: 'Night owl', s: band(21, 5), text: 'Your music comes out after dark.' },
    ];
    const mood = hourTot ? moods.reduce((a, b) => (b.s > a.s ? b : a)) : null;
    return { songs, artists, tags, sec, plays, days, hours, hourTot, peak, mood, dayList, topDay, streak, repeat: repeat && repeat.p >= 3 ? { ...repeat, ...info(repeat.id) } : null, legacy };
  }

  // timeline values for the period: days of the month, or months
  function timeline(A, P) {
    const now = new Date();
    if (P.kind === 'month') {
      const [y, m] = P.key.split('-').map(Number);
      const last = new Date(y, m, 0).getDate();
      return Array.from({ length: last }, (_, i) => {
        const k = `${P.key}-${pad(i + 1)}`;
        return { v: (A.days.get(k) || 0) / 60, label: String(i + 1), tip: fmtDay(k), future: parseDay(k) > now };
      });
    }
    const months = new Map();
    for (const [k, s] of A.days) months.set(k.slice(0, 7), (months.get(k.slice(0, 7)) || 0) + s);
    let keys;
    if (P.kind === 'year') keys = MONTHS.map((_, i) => `${P.key}-${pad(i + 1)}`);
    else {
      const first = [...months.keys()].sort()[0] || dayKey(now).slice(0, 7);
      keys = [];
      for (let d = new Date(+first.slice(0, 4), +first.slice(5) - 1, 1); d <= now; d.setMonth(d.getMonth() + 1)) keys.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    }
    return keys.map((k) => {
      const d = new Date(+k.slice(0, 4), +k.slice(5) - 1, 1);
      return { v: (months.get(k) || 0) / 60, label: MONTHS[d.getMonth()].slice(0, P.kind === 'year' ? 1 : 3), tip: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, future: d > now };
    });
  }

  // ---------------------------------------------------------------- a small single-series bar chart (SVG)
  function barChart(h, bars, { unit = 'min', labelEvery = 1 } = {}) {
    const wrap = h('div', { class: 'wr-chart' });
    const tip = h('div', { class: 'wr-tip', role: 'status' });
    let hover = -1, geom = null;
    function draw() {
      const W = wrap.clientWidth || 600, H = 160, L = 34, B = 20, T = 8;
      const max = Math.max(1, ...bars.map((b) => b.v));
      const step = niceStep(max / 3), top = Math.ceil(max / step) * step;
      const n = bars.length, slot = (W - L) / n, bw = Math.max(2, Math.min(28, slot - 2));
      const y = (v) => T + (H - T - B) * (1 - v / top);
      let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
      for (let g = 0; g <= top + 1e-9; g += step) s += `<line x1="${L}" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="g${g ? '' : ' base'}"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end">${num(g)}</text>`;
      bars.forEach((b, i) => {
        const x = L + i * slot + (slot - bw) / 2, yv = y(b.v), base = y(0), r = Math.min(4, bw / 2, base - yv);
        if (b.v > 0) {
          const hgt = base - yv;
          s += hgt < 1.5 ? `<rect x="${x}" y="${base - 1.5}" width="${bw}" height="1.5" class="bar${i === hover ? ' on' : ''}"/>`
            : `<path d="M${x},${base}V${yv + r}Q${x},${yv} ${x + r},${yv}H${x + bw - r}Q${x + bw},${yv} ${x + bw},${yv + r}V${base}Z" class="bar${i === hover ? ' on' : ''}"/>`;
        }
        if (i % labelEvery === 0) s += `<text x="${x + bw / 2}" y="${H - 5}" text-anchor="middle" class="${b.future ? 'dim' : ''}">${b.label}</text>`;
      });
      wrap.innerHTML = s + '</svg>';
      wrap.append(tip);
      geom = { L, slot, W, y };
      if (hover >= 0) {
        const b = bars[hover];
        tip.textContent = `${b.tip} · ${b.v > 0 && b.v < 1 ? '<1' : num(b.v)} ${unit}`;
        tip.style.display = 'block';
        const cx = L + hover * slot + slot / 2;
        tip.style.left = Math.min(Math.max(cx, 70), W - 70) + 'px';
        tip.style.top = Math.max(0, y(b.v) - 34) + 'px';
      } else tip.style.display = 'none';
    }
    const pick = (e) => {
      if (!geom) return;
      const r = wrap.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geom.L) / geom.slot);
      const nh = i >= 0 && i < bars.length ? i : -1;
      if (nh !== hover) { hover = nh; draw(); }
    };
    wrap.addEventListener('pointermove', pick);
    wrap.addEventListener('pointerdown', pick);
    wrap.addEventListener('pointerleave', () => { hover = -1; draw(); });
    new ResizeObserver(draw).observe(wrap);
    return wrap;
  }
  function niceStep(x) {
    const p = 10 ** Math.floor(Math.log10(Math.max(x, 1e-9))), f = x / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }

  // ---------------------------------------------------------------- the page
  let cache = null; // the page re-renders now and then; don't refetch (and flash) each time
  function render(root, ctx) {
    const { h, icon } = ctx;
    const show = (data) => {
      data.legacyDay = data.legacy?.at ? dayKey(new Date(data.legacy.at)) : null;
      const list = periods(data);
      const pid = ctx.store.get('wrappedPeriod', 'y' + new Date().getFullYear());
      draw(data, list, list.find((p) => p.id === pid) || list[1]);
    };
    if (cache && Date.now() - cache.at < 30000) return show(cache.data);
    root.replaceChildren(h('div', { class: 'empty' }, 'Counting…'));
    Promise.resolve(ctx.flush?.()).catch(() => {}).then(() => ctx.api('GET', '/api/wrapped')).then((data) => {
      cache = { at: Date.now(), data };
      if (root.isConnected) show(data);
    }).catch((e) => root.replaceChildren(h('div', { class: 'empty' }, h('h3', null, "Couldn't load your stats"), e.message)));

    function draw(data, list, P) {
      const A = aggregate(data, P, ctx.tracks);
      const since = new Date(data.since).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
      const chips = h('div', { class: 'wr-periods', role: 'tablist' }, list.map((p) => h('button', {
        class: 'wr-period' + (p === P ? ' on' : ''), role: 'tab', 'aria-selected': p === P ? 'true' : 'false',
        onclick: () => { ctx.store.set('wrappedPeriod', p.id); draw(data, list, p); },
      }, p.label)));
      const playBtn = h('button', { class: 'btn primary', disabled: !A.songs.length, onclick: () => story(ctx, A, P) },
        h('span', { html: icon('play'), style: { display: 'contents' } }), 'Play your Wrapped');
      const head = ctx.header({ eyebrow: 'Just for you', title: 'Wrapped', art: ctx.artBox('spark'), sub: `Minutes counted since ${since}`, actions: [playBtn] });
      if (!A.songs.length) {
        root.replaceChildren(head, chips, h('div', { class: 'empty' }, h('h3', null, `Nothing for ${P.title} yet`), 'Play some music and come back. Every minute you listen gets counted.'));
        return;
      }
      const tile = (label, value, sub) => h('div', { class: 'wr-tile' }, h('div', { class: 'lbl' }, label), h('div', { class: 'val' }, value), sub ? h('div', { class: 'sub' }, sub) : null);
      const tiles = h('div', { class: 'wr-tiles' },
        tile('Minutes listened', num(mins(A.sec)), A.sec >= 3600 ? `${(A.sec / 3600).toFixed(1)} hours` : null),
        tile('Plays', num(A.plays)),
        tile('Different songs', num(A.songs.length), A.artists.length ? plural(A.artists.length, 'artist') : null),
        tile('Days listening', num(A.dayList.length), A.streak.len > 1 ? `Best run ${A.streak.len} days` : null));
      const ids = A.songs.slice(0, 5).map((x) => x.id);
      const songRow = (x, i) => h('button', { class: 'wr-row', disabled: x.gone, title: x.gone ? 'This song was deleted' : 'Play', onclick: () => ctx.play(ids.filter((id) => ctx.tracks.has(id)), Math.max(0, ids.filter((id) => ctx.tracks.has(id)).indexOf(x.id))) },
        h('span', { class: 'rank' }, i + 1), ctx.cover(ctx.tracks.get(x.id)),
        h('span', { class: 'meta' }, h('span', { class: 't' }, x.title), h('span', { class: 'a' }, x.artist || '—')),
        h('span', { class: 'num' }, plural(x.p, 'play'), h('br'), minText(x.s)));
      const topA = A.artists[0]?.s || 1;
      const artistRow = (a, i) => h('div', { class: 'wr-row' },
        h('span', { class: 'rank' }, i + 1),
        h('span', { class: 'meta' }, h('span', { class: 't' }, a.name), h('span', { class: 'meter' }, h('i', { style: { width: Math.max(2, (a.s / topA) * 100) + '%' } }))),
        h('span', { class: 'num' }, minText(a.s), h('br'), plural(a.n, 'song')));
      const tl = timeline(A, P);
      const hours = A.hours.map((s, i) => ({ v: s / 60, label: ['12a', '', '', '', '', '', '6a', '', '', '', '', '', '12p', '', '', '', '', '', '6p', '', '', '', '', ''][i], tip: hourName(i) }));
      root.replaceChildren(head, chips, tiles,
        h('div', { class: 'wr-cols' },
          h('section', { class: 'wr-card' }, h('h3', null, 'Top songs'), A.songs.slice(0, 5).map(songRow)),
          h('section', { class: 'wr-card' }, h('h3', null, 'Top artists'), A.artists.length ? A.artists.slice(0, 5).map(artistRow) : h('p', { class: 'wr-note' }, 'No artist names on these songs.'))),
        h('section', { class: 'wr-card' }, h('h3', null, P.kind === 'month' ? 'Minutes per day' : 'Minutes per month'), barChart(h, tl, { labelEvery: P.kind === 'month' ? 5 : 1 })),
        h('div', { class: 'wr-cols' },
          h('section', { class: 'wr-card' }, h('h3', null, 'When you listen'),
            A.hourTot ? [h('p', { class: 'wr-note' }, `You're ${A.mood.name}. Your busiest hour is around ${hourName(A.peak)}.`), barChart(h, hours)] : h('p', { class: 'wr-note' }, 'Not enough listening yet.')),
          h('section', { class: 'wr-card' }, h('h3', null, 'Your tags'),
            A.tags.length ? h('div', { class: 'wr-tags' }, A.tags.slice(0, 8).map((t) => h('span', { class: 'chip' }, `#${t.tag}`, h('b', null, Math.round(t.share * 100) + '%'))))
              : h('p', { class: 'wr-note' }, 'Tag your songs to see your sound here.'),
            A.topDay ? h('p', { class: 'wr-note' }, `Biggest day: ${fmtDay(A.topDay.day, P.kind === 'all')} with ${minText(A.topDay.s)}.`) : null,
            A.repeat ? h('p', { class: 'wr-note' }, `On repeat: “${A.repeat.title}” ${A.repeat.p} times on ${fmtDay(A.repeat.day)}.`) : null)),
        A.legacy ? h('p', { class: 'wr-note wr-foot' }, `Includes ${plural(A.legacy.p, 'play')} from before minutes were counted (before ${since}). Those count as full listens and aren't in the charts.`) : null);
    }
  }

  // ---------------------------------------------------------------- the story (full screen, tap through)
  async function coverHue(id) {
    try {
      const img = new Image();
      img.src = `/api/tracks/${id}/cover`;
      await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16);
      const px = g.getImageData(0, 0, 16, 16).data;
      let x = 0, y = 0;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx - mn;
        if (sat < 0.12) continue;
        let hh = mx === r ? ((gg - b) / sat) % 6 : mx === gg ? (b - r) / sat + 2 : (r - gg) / sat + 4;
        hh *= 60;
        x += Math.cos(hh * Math.PI / 180) * sat; y += Math.sin(hh * Math.PI / 180) * sat;
      }
      if (Math.hypot(x, y) < 1) return null;
      return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    } catch { return null; }
  }

  async function story(ctx, A, P) {
    const { h, icon } = ctx;
    const base = (await coverHue(A.songs[0].id)) ?? 265;
    const bigCover = (id) => { const c = ctx.cover(ctx.tracks.get(id)); c.classList.add('wr-bigcover'); return c; };
    const count = (n) => h('span', { class: 'wr-count', 'data-n': Math.round(n) }, '0');
    const slides = [];
    const S = (cls, ...kids) => slides.push(h('div', { class: 'wr-slide ' + cls }, ...kids));
    const forWhen = P.kind === 'all' ? 'of all time' : P.kind === 'month' ? `in ${MONTHS[+P.key.slice(5) - 1]}` : `in ${P.key}`;

    S('intro', h('div', { class: 'wr-kicker' }, 'Your Wrapped'), h('div', { class: 'wr-huge' }, P.title),
      h('p', null, 'Here’s what you listened to.'), h('div', { class: 'wr-hint' }, 'Tap to continue'));
    const hours = A.sec / 3600;
    S('minutes', h('div', { class: 'wr-kicker' }, `You listened ${forWhen} for`), h('div', { class: 'wr-huge' }, count(mins(A.sec))), h('div', { class: 'wr-big' }, 'minutes'),
      h('p', null, hours >= 1 ? `That’s ${hours.toFixed(1)} hours of music` : 'A good start', A.dayList.length ? `, across ${plural(A.dayList.length, 'day')}.` : '.'),
      A.streak.len > 1 ? h('p', null, `Your longest run: ${A.streak.len} days in a row.`) : null);
    const s1 = A.songs[0];
    S('song1', h('div', { class: 'wr-kicker' }, 'Your top song'), bigCover(s1.id), h('div', { class: 'wr-big' }, s1.title), h('p', { class: 'wr-dim' }, s1.artist),
      h('p', null, `${plural(s1.p, 'play')} · ${minText(s1.s)}`));
    if (A.songs.length > 1) S('songs', h('div', { class: 'wr-kicker' }, 'Your top songs'), h('ol', { class: 'wr-list' }, A.songs.slice(0, 5).map((x, i) =>
      h('li', { style: { animationDelay: `${0.15 + i * 0.12}s` } }, h('span', { class: 'n' }, i + 1), ctx.cover(ctx.tracks.get(x.id)), h('span', { class: 'm' }, h('b', null, x.title), h('span', null, x.artist || plural(x.p, 'play')))))));
    if (A.artists.length) {
      const a = A.artists[0];
      S('artist', h('div', { class: 'wr-kicker' }, 'Your top artist'), bigCover(a.top.id), h('div', { class: 'wr-big' }, a.name),
        h('p', null, `${minText(a.s)} across ${plural(a.n, 'song')}`),
        A.artists.length > 1 ? h('ol', { class: 'wr-list small' }, A.artists.slice(1, 5).map((x, i) => h('li', { style: { animationDelay: `${0.4 + i * 0.1}s` } }, h('span', { class: 'n' }, i + 2), h('span', { class: 'm' }, h('b', null, x.name), h('span', null, minText(x.s)))))) : null);
    }
    if (A.tags.length) S('tags', h('div', { class: 'wr-kicker' }, 'Your sound'), h('div', { class: 'wr-big' }, '#' + A.tags[0].tag),
      h('p', null, `${Math.round(A.tags[0].share * 100)}% of your tagged listening.`),
      h('div', { class: 'wr-chips' }, A.tags.slice(1, 6).map((t, i) => h('span', { style: { animationDelay: `${0.3 + i * 0.1}s` } }, `#${t.tag}`, h('b', null, Math.round(t.share * 100) + '%')))));
    if (A.hourTot && A.mood) {
      const mx = Math.max(...A.hours) || 1;
      S('clock', h('div', { class: 'wr-kicker' }, 'Your listening clock'), h('div', { class: 'wr-big' }, `You’re ${A.mood.name}`), h('p', null, A.mood.text),
        h('div', { class: 'wr-clock', 'aria-label': `Busiest around ${hourName(A.peak)}` }, A.hours.map((s, i) => h('i', { class: i === A.peak ? 'pk' : '', style: { height: Math.max(3, (s / mx) * 100) + '%', animationDelay: `${0.2 + i * 0.03}s` } }))),
        h('div', { class: 'wr-axis' }, h('span', null, '12 AM'), h('span', null, '6 AM'), h('span', null, '12 PM'), h('span', null, '6 PM'), h('span', null, '')),
        h('p', null, `Busiest around ${hourName(A.peak)}.`));
    }
    if (A.repeat || A.topDay) S('repeat', h('div', { class: 'wr-kicker' }, A.repeat ? 'On repeat' : 'Your biggest day'),
      A.repeat ? [bigCover(A.repeat.id), h('div', { class: 'wr-big' }, `${A.repeat.p} times`), h('p', null, `You played “${A.repeat.title}” ${A.repeat.p} times on ${fmtDay(A.repeat.day)}.`)] : null,
      A.topDay ? h(A.repeat ? 'p' : 'div', { class: A.repeat ? '' : 'wr-big' }, `${A.repeat ? 'Your biggest day: ' : ''}${fmtDay(A.topDay.day, P.kind === 'all')}, with ${minText(A.topDay.s)}.`) : null);
    S('summary', h('div', { class: 'wr-kicker' }, `Wrapped · ${P.title}`),
      h('div', { class: 'wr-sum' },
        h('div', { class: 'col' }, h('h4', null, 'Top songs'), h('ol', null, A.songs.slice(0, 5).map((x) => h('li', null, x.title)))),
        h('div', { class: 'col' }, h('h4', null, 'Top artists'), A.artists.length ? h('ol', null, A.artists.slice(0, 5).map((x) => h('li', null, x.name))) : h('p', null, '—')),
        h('div', { class: 'col' }, h('h4', null, 'Minutes'), h('div', { class: 'v' }, num(mins(A.sec)))),
        h('div', { class: 'col' }, h('h4', null, A.tags.length ? 'Top tag' : 'Plays'), h('div', { class: 'v' }, A.tags.length ? '#' + A.tags[0].tag : num(A.plays)))),
      A.mood ? h('p', { class: 'wr-dim' }, A.mood.short) : null,
      h('div', { class: 'wr-end' }, h('button', { class: 'wr-btn', onclick: (e) => { e.stopPropagation(); go(0); } }, 'Watch again'), h('button', { class: 'wr-btn solid', onclick: (e) => { e.stopPropagation(); close(); } }, 'Done')));

    const bars = h('div', { class: 'wr-bars' }, slides.map(() => h('span', null, h('i'))));
    const stage = h('div', { class: 'wr-stage' }, slides);
    const closeBtn = h('button', { class: 'wr-x', 'aria-label': 'Close', html: icon('x'), onclick: (e) => { e.stopPropagation(); close(); } });
    const el = h('div', { class: 'wr-story', role: 'dialog', 'aria-label': `Your Wrapped, ${P.title}` }, h('div', { class: 'wr-phone' }, bars, closeBtn, stage));
    const DUR = 7000;
    let i = 0, t0 = 0, held = 0, raf = 0, paused = false;
    function go(n) {
      i = Math.max(0, Math.min(slides.length - 1, n));
      slides.forEach((s, k) => s.classList.toggle('on', k === i));
      const hue = (base + i * 38) % 360;
      el.querySelector('.wr-phone').style.background =
        `radial-gradient(120% 70% at 15% 0%, hsl(${hue} 75% 48% / .9), transparent 65%), radial-gradient(90% 60% at 100% 100%, hsl(${(hue + 50) % 360} 70% 40% / .8), transparent 70%), hsl(${(hue + 20) % 360} 45% 10%)`;
      [...bars.children].forEach((b, k) => { b.firstChild.style.width = k < i ? '100%' : '0%'; });
      for (const c of slides[i].querySelectorAll('.wr-count')) countUp(c);
      t0 = performance.now(); held = 0;
    }
    function countUp(c) {
      const n = Number(c.dataset.n), st = performance.now();
      const f = (t) => { const k = Math.min(1, (t - st) / 1400); c.textContent = num(n * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }
    function frame(t) {
      if (!el.isConnected) return;
      if (paused) { t0 += t - (held || t); held = t; } else held = 0;
      const k = Math.min(1, (t - t0) / DUR);
      bars.children[i].firstChild.style.width = (i === slides.length - 1 ? 100 : k * 100) + '%';
      if (k >= 1 && i < slides.length - 1 && !paused) go(i + 1);
      raf = requestAnimationFrame(frame);
    }
    let downAt = 0, downX = 0;
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; downAt = performance.now(); downX = e.clientX; paused = true; });
    el.addEventListener('pointerup', (e) => {
      if (!downAt) return;
      paused = false;
      const long = performance.now() - downAt > 350;
      downAt = 0;
      if (long) return; // a hold just pauses
      const r = el.querySelector('.wr-phone').getBoundingClientRect();
      if (downX < r.left) return close();
      if (downX > r.right) return close();
      go(downX - r.left < r.width * 0.3 ? i - 1 : i + 1);
    });
    el.addEventListener('pointercancel', () => { paused = false; downAt = 0; });
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(i + 1); }
      else if (e.key === 'ArrowLeft') go(i - 1);
    };
    function close() { cancelAnimationFrame(raf); el.remove(); document.removeEventListener('keydown', onKey); }
    document.addEventListener('keydown', onKey);
    document.body.append(el);
    go(0);
    raf = requestAnimationFrame(frame);
  }

  return { render, aggregate, periods };
})();
