// One Web Audio graph per <audio> element, used by the volume control on iOS: a media element can only ever be
// connected to Web Audio once. audio -> volume -> speakers.
// Created only on demand (and only from a tap, or the context starts suspended and the music goes silent).
window.audioGraph = (() => {
  const graphs = new WeakMap();
  function make(audio) {
    if (graphs.has(audio)) return graphs.get(audio);
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      src.connect(gain); gain.connect(ctx.destination);
      const g = {
        ctx, gain,
        wake() { if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
      };
      audio.addEventListener('play', g.wake);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) g.wake(); });
      graphs.set(audio, g);
      return g;
    } catch { return null; }
  }
  make.peek = (audio) => graphs.get(audio) || null;
  return make;
})();

// Volume control shared by the app and guest pages.
// - Desktop: the slider on the right of the player (the speaker icon mutes).
// - Phones: a speaker button next to play opens a slider above the player.
// - iPhone/iPad don't let web pages set audio.volume, so there the sound goes through Web Audio instead, but only
//   once you turn it below 100%: iOS can silence Web Audio when the screen locks, so at 100% we stay off it.
window.makeVolume = function makeVolume({ audio, h, icon, get, set }) {
  const UA = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  let v = Number(get('vol', 1));
  if (!(v >= 0 && v <= 1)) v = 1;
  let before = v > 0 ? v : 1; // level to restore when un-muting
  const graph = () => window.audioGraph.peek(audio);
  function route() { if (IOS && !graph()) window.audioGraph(audio); } // iOS only, and only from a tap
  const wake = () => graph()?.wake();

  const slider = () => {
    const s = h('input', { type: 'range', min: 0, max: 1, step: 0.01, class: 'vol', 'aria-label': 'Volume' });
    s.addEventListener('input', () => setVol(Number(s.value), true));
    return s;
  };
  const desk = slider(), mob = slider();
  const deskIcon = h('button', { class: 'ctrl vol-ic', 'aria-label': 'Mute', title: 'Mute', onclick: () => toggleMute(true) });
  const pct = h('span', { class: 'pct' });
  const popIcon = h('button', { class: 'ctrl', 'aria-label': 'Mute', onclick: () => toggleMute(true) });
  const pop = h('div', { class: 'volpop', role: 'dialog', 'aria-label': 'Volume' },
    h('div', { class: 'row' }, popIcon, mob, pct),
    IOS ? h('div', { class: 'note' }, 'Your side buttons work too. If music goes quiet when you lock the screen, set this to 100% and reload.') : null);
  const button = h('button', { class: 'ctrl volbtn', 'aria-label': 'Volume', title: 'Volume', 'aria-expanded': 'false',
    onclick: (e) => { e.stopPropagation(); open(!pop.classList.contains('open')); } });
  document.body.append(pop);

  function open(on) {
    pop.classList.toggle('open', on);
    button.setAttribute('aria-expanded', String(on));
    button.classList.toggle('on', on);
  }
  document.addEventListener('pointerdown', (e) => { if (pop.classList.contains('open') && !pop.contains(e.target) && !button.contains(e.target)) open(false); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });

  function render() {
    const name = v === 0 ? 'mute' : 'volume';
    for (const s of [desk, mob]) { s.value = v; s.style.setProperty('--p', v * 100 + '%'); }
    for (const b of [deskIcon, popIcon, button]) {
      b.innerHTML = icon(name);
      if (b !== button) { b.setAttribute('aria-label', v === 0 ? 'Unmute' : 'Mute'); b.title = v === 0 ? 'Unmute' : 'Mute'; }
    }
    pct.textContent = Math.round(v * 100) + '%';
  }
  function apply(fromTap) {
    if (IOS && v < 1 && fromTap) route();
    const g = graph();
    if (g) { g.gain.gain.value = v; if (!IOS) audio.volume = 1; if (fromTap) wake(); } // once on Web Audio, volume is set there
    else if (!IOS) audio.volume = v;
  }
  function setVol(x, fromTap) {
    v = Math.min(1, Math.max(0, Math.round(x * 100) / 100));
    if (v > 0) before = v;
    set('vol', v);
    apply(fromTap);
    render();
  }
  function toggleMute(fromTap) { setVol(v === 0 ? before : 0, fromTap); }

  // A level saved from last time takes effect immediately everywhere except iOS, where it waits for the first tap.
  apply(false);
  if (IOS) {
    const first = () => { apply(true); };
    document.addEventListener('pointerup', first, { once: true, capture: true });
  }
  render();
  return { desk, deskIcon, button, pop, get value() { return v; } };
};
