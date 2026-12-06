// Listen-along sync, shared by the app and guest pages.
//
// We line up only at the moments where a small skip goes unnoticed: when you join, when the song changes, when
// playback starts again after a pause, and when someone jumps to another part of the song. In between, the music
// is left completely alone: no speed changes, no corrections. Two players running the same file barely drift
// apart, and if they ever do (say a connection buffered), pause and play lines everyone up again.
window.makeFollowSync = function makeFollowSync(audio) {
  // SETTLE: how close is close enough. WINDOW: how long after a join/resume/song change we may still adjust (the
  // person we follow sends a more exact position ~1.5 s after they start, so we keep listening for a few seconds).
  const SETTLE = 0.08, JUMP = 3, WINDOW = 7000, MAX_TRIES = 3;
  let samples = [], settled = false, tries = 0, lastSeek = 0, quietUntil = 0, key = null, wasPlaying = false, windowEnd = 0;
  let seekCost = 0.25, seekAt = 0;
  const S = { drift: 0, inSync: false };

  audio.addEventListener('waiting', () => { quietUntil = Date.now() + 1500; samples = []; });
  audio.addEventListener('playing', () => { quietUntil = Math.max(quietUntil, Date.now() + 700); });
  audio.addEventListener('seeked', () => { // learn how long a seek takes here, so the next one aims ahead by that much
    if (seekAt) seekCost = Math.min(1.5, Math.max(0.05, seekCost * 0.5 + ((Date.now() - seekAt) / 1000) * 0.5));
    seekAt = 0;
  });

  function reset() { samples = []; settled = false; tries = 0; S.inSync = false; quietUntil = Date.now() + 700; windowEnd = Date.now() + WINDOW; }
  function seekBy(d) {
    lastSeek = seekAt = Date.now();
    samples = [];
    try { audio.currentTime = Math.max(0, audio.currentTime + d + seekCost); } catch {}
  }
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

  // target: where the person we follow is right now (seconds), or null if we shouldn't touch playback.
  // trackKey: changes whenever the song changes, so we line up again.
  function check(target, trackKey) {
    if (audio.playbackRate !== 1) audio.playbackRate = 1;
    if (trackKey !== key) { key = trackKey; reset(); }
    const playing = target != null && !audio.paused;
    if (playing && !wasPlaying) reset(); // started or resumed after a pause: line up again
    wasPlaying = playing;
    if (!playing || audio.readyState < 3 || Date.now() < quietUntil) return S;
    samples.push(target - audio.currentTime); // + means we're behind
    if (samples.length > 3) samples.shift();
    const n = samples.length;
    // they jumped to another part of the song: two readings agreeing is enough
    if (n >= 2 && Math.abs(samples[n - 1]) > JUMP && Math.abs(samples[n - 2]) > JUMP && Math.abs(samples[n - 1] - samples[n - 2]) < 1) {
      tries = 1; settled = false; windowEnd = Date.now() + WINDOW; seekBy(samples[n - 1]); return S;
    }
    if (n < 3) return S; // a few readings first, so one noisy report can't move us
    const d = median(samples);
    S.drift = d;
    if (!settled) {
      const open = Date.now() < windowEnd && tries < MAX_TRIES;
      if (!open) settled = true; // window over: leave the music alone until the next pause/play or song change
      else if (Math.abs(d) > SETTLE && Date.now() - lastSeek > 2000) { tries++; seekBy(d); }
    }
    S.inSync = settled || Math.abs(d) <= SETTLE;
    return S;
  }
  return { check, reset, state: S };
};
