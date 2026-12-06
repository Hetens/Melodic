'use strict';
// Obsidian-style force-directed graph on <canvas>. No dependencies.
// MusicGraph.mount(container, {nodes, links}, {colors, onClick, current}) -> {destroy}
window.MusicGraph = (() => {
  const TAU = Math.PI * 2;

  function mount(wrap, data, opts) {
    const C = opts.colors;
    const canvas = document.createElement('canvas');
    const tip = document.createElement('div');
    tip.className = 'graph-tip hidden';
    wrap.append(canvas, tip);
    const ctx = canvas.getContext('2d');

    // ---- model
    const golden = Math.PI * (3 - Math.sqrt(5));
    const nodes = data.nodes.map((n, i) => {
      const r = 12 * Math.sqrt(i + 0.5), a = i * golden;
      return { ...n, x: r * Math.cos(a), y: r * Math.sin(a), vx: 0, vy: 0, deg: 0, fx: null, fy: null };
    });
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links = [];
    for (const l of data.links) {
      const s = byId.get(l.source), t = byId.get(l.target);
      if (s && t && s !== t) { links.push({ s, t, kind: l.kind }); s.deg++; t.deg++; }
    }
    const nbrs = new Map(nodes.map((n) => [n, new Set()]));
    for (const l of links) { nbrs.get(l.s).add(l.t); nbrs.get(l.t).add(l.s); }
    for (const n of nodes) {
      // Sizes stay close together: type is shown by shape, hubs only grow a little.
      const grow = Math.min(2.2, Math.log2(1 + n.deg) * 0.55);
      n.r = n.type === 'track' ? 3.4 + Math.min(0.8, n.deg * 0.2) : n.type === 'tag' ? 2.9 + grow * 0.6 : (n.type === 'cat' ? 4.2 : 3.4) + grow * 0.8;
      n.charge = n.type === 'track' ? 60 : 150 + n.deg * 6;
      n.fill = n.type === 'track' ? (n.deg ? C.text2 : C.text3) : C.text;
    }
    // pre-compute spring targets
    for (const l of links) {
      l.rest = l.kind === 'parent' ? 55 : l.kind === 'cat' ? 140 : 42 + Math.min(40, Math.sqrt(Math.max(l.s.deg, l.t.deg)) * 4);
      l.bias = l.s.deg / (l.s.deg + l.t.deg);
      l.strength = (l.kind === 'cat' ? 0.15 : 1) / Math.min(l.s.deg, l.t.deg);
    }

    // ---- simulation (velocity Verlet-ish, like d3-force)
    let alpha = 1, alphaTarget = 0;
    const alphaMin = 0.002, alphaDecay = 1 - Math.pow(alphaMin, 1 / 320), velDecay = 0.55;
    const CELL = 140;
    function tick() {
      // repulsion with spatial hashing (cutoff ~ 2 cells)
      const grid = new Map();
      for (const n of nodes) {
        const k = Math.floor(n.x / CELL) + ',' + Math.floor(n.y / CELL);
        (grid.get(k) || grid.set(k, []).get(k)).push(n);
      }
      for (const [key, cell] of grid) {
        const [cx, cy] = key.split(',').map(Number);
        for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const other = grid.get(gx + ',' + gy);
          if (!other) continue;
          for (const a of cell) for (const b of other) {
            if (a === b || (other === cell && a.id > b.id) || (other !== cell && (gx < cx || (gx === cx && gy < cy)))) continue;
            let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
            if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
            if (d2 > CELL * CELL * 2.5) continue;
            const f = alpha * Math.sqrt(a.charge * b.charge) / d2;
            const fx = dx * f, fy = dy * f;
            a.vx -= fx / (1 + a.deg * 0.05); a.vy -= fy / (1 + a.deg * 0.05);
            b.vx += fx / (1 + b.deg * 0.05); b.vy += fy / (1 + b.deg * 0.05);
          }
        }
      }
      // springs
      for (const l of links) {
        const dx = l.t.x + l.t.vx - l.s.x - l.s.vx, dy = l.t.y + l.t.vy - l.s.y - l.s.vy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = ((d - l.rest) / d) * alpha * l.strength * 0.9;
        l.t.vx -= dx * f * l.bias; l.t.vy -= dy * f * l.bias;
        l.s.vx += dx * f * (1 - l.bias); l.s.vy += dy * f * (1 - l.bias);
      }
      // gravity toward center (weaker for big hubs so they spread)
      for (const n of nodes) {
        const g = n.deg ? 0.02 : 0.035;
        n.vx -= n.x * g * alpha; n.vy -= n.y * g * alpha;
      }
      for (const n of nodes) {
        if (n.fx != null) { n.x = n.fx; n.y = n.fy; n.vx = n.vy = 0; continue; }
        n.vx *= velDecay; n.vy *= velDecay;
        n.x += n.vx; n.y += n.vy;
      }
      alpha += (alphaTarget - alpha) * alphaDecay;
    }
    // warm up off-screen so the first frame is already laid out
    const warm = Math.min(300, Math.max(60, Math.round(60000 / Math.max(1, nodes.length))));
    for (let i = 0; i < warm; i++) tick();

    // ---- camera
    let W = 0, H = 0, dpr = 1;
    let hover = null, dirty = true, dragNode = null;
    const cam = { x: 0, y: 0, k: 1 };
    const toWorld = (sx, sy) => ({ x: (sx - W / 2 - cam.x) / cam.k, y: (sy - H / 2 - cam.y) / cam.k });
    function fit() {
      if (!nodes.length) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const n of nodes) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); }
      const pad = 80;
      cam.k = Math.max(0.15, Math.min(2.2, Math.min((W - pad) / (x1 - x0 || 1), (H - pad) / (y1 - y0 || 1))));
      cam.x = -((x0 + x1) / 2) * cam.k; cam.y = -((y0 + y1) / 2) * cam.k;
    }
    function resize() {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      dirty = true;
    }
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize(); fit();

    // ---- drawing
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
      ctx.scale(cam.k, cam.k);
      const focus = hover || dragNode;
      const near = focus ? nbrs.get(focus) : null;
      const curId = opts.current?.();
      // links
      ctx.lineWidth = 1 / cam.k;
      ctx.strokeStyle = C.line;
      ctx.globalAlpha = focus ? 0.35 : 1;
      ctx.beginPath();
      for (const l of links) { ctx.moveTo(l.s.x, l.s.y); ctx.lineTo(l.t.x, l.t.y); }
      ctx.stroke();
      if (focus) {
        ctx.globalAlpha = 0.85; ctx.strokeStyle = C.text2; ctx.lineWidth = 1.2 / cam.k;
        ctx.beginPath();
        for (const l of links) if (l.s === focus || l.t === focus) { ctx.moveTo(l.s.x, l.s.y); ctx.lineTo(l.t.x, l.t.y); }
        ctx.stroke();
      }
      // nodes
      for (const n of nodes) {
        const dim = focus && n !== focus && !near.has(n);
        ctx.globalAlpha = dim ? 0.18 : 1;
        const hot = n === focus;
        ctx.fillStyle = hot ? C.text : n.fill;
        ctx.beginPath();
        if (n.type === 'playlist') {
          const s = n.r * 1.6;
          ctx.rect(n.x - s / 2, n.y - s / 2, s, s);
          ctx.fill();
        } else if (n.type === 'cat') {
          const s = n.r * 1.35;
          ctx.moveTo(n.x, n.y - s); ctx.lineTo(n.x + s, n.y); ctx.lineTo(n.x, n.y + s); ctx.lineTo(n.x - s, n.y); ctx.closePath();
          ctx.fill();
        } else if (n.type === 'tag') {
          ctx.arc(n.x, n.y, n.r, 0, TAU);
          ctx.fillStyle = C.bg; ctx.fill();
          ctx.lineWidth = Math.min(1.6, 1.3 / Math.sqrt(cam.k)); ctx.strokeStyle = C.text; ctx.stroke();
          if (hot) { ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 0.45, 0, TAU); ctx.fillStyle = C.text; ctx.fill(); }
        } else { ctx.arc(n.x, n.y, n.r, 0, TAU); ctx.fill(); }
        if (n.id === curId) {
          ctx.globalAlpha = 1; ctx.lineWidth = 1.5 / cam.k; ctx.strokeStyle = C.text;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 4 / cam.k, 0, TAU); ctx.stroke();
        }
      }
      // labels — constant screen size
      const fs = 11.5 / cam.k;
      ctx.font = `${fs}px ui-sans-serif, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const n of nodes) {
        const isFocus = focus && (n === focus || near.has(n));
        const show = isFocus || n.id === curId || (n.type !== 'track' ? cam.k > 0.35 : cam.k > 1.5);
        if (!show) continue;
        ctx.globalAlpha = focus && !isFocus ? 0.2 : n.type === 'track' && !isFocus ? 0.75 : 1;
        ctx.fillStyle = n.type === 'track' ? C.text2 : C.text;
        const label = n.label.length > 32 ? n.label.slice(0, 30) + '…' : n.label;
        ctx.fillText(label, n.x, n.y + n.r + 3 / cam.k);
      }
      ctx.globalAlpha = 1;
    }

    let raf = 0, dead = false;
    function frame() {
      if (dead || !canvas.isConnected) { cleanup(); return; }
      if (alpha > alphaMin || alphaTarget > 0) { tick(); dirty = true; }
      if (dirty) { draw(); dirty = false; }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    // ---- interaction
    const pointers = new Map();
    let pan = null, pinch = null, downAt = null, moved = 0;
    function hit(sx, sy) {
      const w = toWorld(sx, sy);
      let best = null, bd = Infinity;
      for (const n of nodes) {
        const dx = n.x - w.x, dy = n.y - w.y, d = Math.sqrt(dx * dx + dy * dy);
        const rr = n.r + 6 / cam.k;
        if (d < rr && d < bd) { best = n; bd = d; }
      }
      return best;
    }
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function showTip(n, p, touch) {
      if (!n) { tip.classList.add('hidden'); return; }
      tip.replaceChildren();
      const b = document.createElement('strong'); b.textContent = n.type === 'tag' ? n.sub : n.label;
      tip.append(b);
      if (n.sub && n.type !== 'tag') { const s = document.createElement('div'); s.style.color = 'var(--text-2)'; s.textContent = n.sub; tip.append(s); }
      const hint = document.createElement('div'); hint.style.color = 'var(--text-3)';
      hint.textContent = n.type === 'track' ? (touch ? 'Playing' : 'Click to play') : `${n.deg} connection${n.deg === 1 ? '' : 's'} · ${touch ? 'tap again' : 'click'} to open`;
      tip.append(hint);
      tip.classList.remove('hidden');
      tip.style.left = Math.min(p.x + 14, W - tip.offsetWidth - 8) + 'px';
      tip.style.top = Math.min(p.y + 14, H - tip.offsetHeight - 8) + 'px';
    }
    function onDown(e) {
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: cam.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, camx: cam.x, camy: cam.y };
        if (dragNode) { dragNode.fx = dragNode.fy = null; dragNode = null; alphaTarget = 0; }
        pan = null;
        return;
      }
      downAt = p; moved = 0;
      const n = hit(p.x, p.y);
      if (n) { dragNode = n; n.fx = n.x; n.fy = n.y; alphaTarget = 0.25; alpha = Math.max(alpha, 0.25); }
      else pan = { x: p.x, y: p.y, camx: cam.x, camy: cam.y };
      canvas.classList.add('dragging');
    }
    function onMove(e) {
      const p = pos(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const k = Math.max(0.08, Math.min(6, pinch.k * d / pinch.d));
        const wx = (pinch.cx - W / 2 - pinch.camx) / pinch.k, wy = (pinch.cy - H / 2 - pinch.camy) / pinch.k;
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        cam.k = k; cam.x = cx - W / 2 - wx * k; cam.y = cy - H / 2 - wy * k;
        dirty = true; return;
      }
      if (downAt) moved = Math.max(moved, Math.hypot(p.x - downAt.x, p.y - downAt.y));
      if (dragNode) {
        const w = toWorld(p.x, p.y); dragNode.fx = w.x; dragNode.fy = w.y; dirty = true;
        tip.classList.add('hidden');
      } else if (pan) {
        cam.x = pan.camx + p.x - pan.x; cam.y = pan.camy + p.y - pan.y; dirty = true;
      } else if (e.pointerType === 'mouse') {
        const n = hit(p.x, p.y);
        if (n !== hover) { hover = n; dirty = true; canvas.style.cursor = n ? 'pointer' : ''; }
        showTip(n, p);
      }
    }
    function onUp(e) {
      pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) pinch = null; downAt = null; return; }
      const wasNode = dragNode;
      if (dragNode) { dragNode.fx = dragNode.fy = null; dragNode = null; alphaTarget = 0; }
      pan = null;
      canvas.classList.remove('dragging');
      if (wasNode && downAt && moved < 6) {
        // Touch: songs play on the first tap; tags/playlists preview first, open on the second tap.
        if (e.pointerType === 'mouse') opts.onClick?.(wasNode);
        else {
          const second = hover === wasNode;
          hover = wasNode; dirty = true; showTip(wasNode, pos(e), true);
          if (second || wasNode.type === 'track') opts.onClick?.(wasNode);
        }
      } else if (!wasNode && moved < 6 && e.pointerType !== 'mouse') { hover = null; showTip(null); dirty = true; }
      downAt = null;
    }
    function onWheel(e) {
      e.preventDefault();
      const p = pos(e);
      const w = toWorld(p.x, p.y);
      const k = Math.max(0.08, Math.min(6, cam.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
      cam.k = k; cam.x = p.x - W / 2 - w.x * k; cam.y = p.y - H / 2 - w.y * k;
      dirty = true;
    }
    function onLeave() { if (hover) { hover = null; dirty = true; } showTip(null); }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', () => { fit(); dirty = true; });

    function cleanup() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect();
    }
    return { destroy() { cleanup(); canvas.remove(); tip.remove(); }, fit() { fit(); dirty = true; } };
  }
  return { mount };
})();
