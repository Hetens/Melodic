'use strict';
// Self-hosted music server: library, playlists, Obsidian-style tags,
// range streaming, uploads from your own files, guest links, and a now-playing feed for Discord.
// Zero npm dependencies — Node >= 22 built-ins only.

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { execFile } = require('node:child_process');

const PORT = Number(process.env.PORT) || 8090;
const HOST = process.env.HOST || '0.0.0.0';
const MUSIC_DIR = path.resolve(process.env.MUSIC_DIR || path.join(__dirname, '..', 'library'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const PUBLIC_DIR = path.join(__dirname, 'public');
// Which version of the pages is being served: open pages compare it and offer a reload after an update.
const STARTED = Date.now(); // after a restart, listen-along groups get a minute to find each other again
const BUILD = (() => { try { const h = crypto.createHash('sha256'); for (const f of fs.readdirSync(PUBLIC_DIR).sort()) h.update(f).update(fs.readFileSync(path.join(PUBLIC_DIR, f))); return h.digest('hex').slice(0, 12); } catch { return String(Date.now()); } })();
const COVER_DIR = path.join(DATA_DIR, 'covers');
const SESSION_DAYS = 180;
// Guest links: a second, listen-only server on its own port. Only this port is exposed publicly (Tailscale Funnel).
const GUEST_PORT = Number(process.env.GUEST_PORT) || 0;
const GUEST_BASE_URL = String(process.env.GUEST_BASE_URL || '').replace(/\/+$/, '');

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.flac', '.wav', '.ogg', '.oga', '.opus', '.webm']);
const MIME = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.webm': 'audio/webm',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

fs.mkdirSync(MUSIC_DIR, { recursive: true });
fs.mkdirSync(COVER_DIR, { recursive: true });

// ---------------------------------------------------------------- persistence
function loadJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')); } catch { return fallback; }
}
const pendingWrites = new Map();
function writeNow(file, obj) {
  clearTimeout(pendingWrites.get(file)?.t);
  pendingWrites.delete(file);
  const p = path.join(DATA_DIR, file);
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, file === 'db.json' ? 0 : 2));
  fs.renameSync(tmp, p);
}
function saveJson(file, obj) {
  clearTimeout(pendingWrites.get(file)?.t);
  pendingWrites.set(file, { obj, t: setTimeout(() => writeNow(file, obj), 400) });
}
function flushAll() { for (const [file, { obj }] of pendingWrites) writeNow(file, obj); }

const db = loadJson('db.json', null) || {
  version: 2, tracks: {}, playlists: {}, settings: {},
};
// Tag auto-merge: a plain tag (#metal) joins the one sub-tag that ends in the same name (#genre/metal), so a
// genre only lives in one place in the tree. Skipped when the name is ambiguous (two sub-tags end in it) and for
// the automatic #guest/<name> tags. Runs on every save, so it also catches tags added later.
function mergeLooseTags() {
  const objs = [...Object.values(db.tracks), ...Object.values(db.playlists)];
  const all = new Set();
  for (const o of objs) for (const t of o.tags || []) all.add(t);
  const byLeaf = new Map();
  for (const t of all) {
    if (!t.includes('/') || t.startsWith('guest/')) continue;
    const leaf = t.slice(t.lastIndexOf('/') + 1);
    (byLeaf.get(leaf) || byLeaf.set(leaf, []).get(leaf)).push(t);
  }
  const map = new Map();
  for (const t of all) if (!t.includes('/') && byLeaf.get(t)?.length === 1) map.set(t, byLeaf.get(t)[0]);
  if (!map.size) return;
  const fix = (list) => [...new Set(list.map((x) => map.get(x) || x))];
  for (const o of objs) if (o.tags?.some((x) => map.has(x))) o.tags = fix(o.tags);
  for (const l of Object.values(db.guest?.links || {})) for (const [id, list] of Object.entries(l.tagsAdded || {})) l.tagsAdded[id] = fix(list);
}
const saveDb = () => { mergeLooseTags(); saveJson('db.json', db); };
db.guest ||= { links: {}, sessions: {} };
// Categories were merged into playlists: each old category becomes a playlist (or joins the playlist of the same
// name) holding its songs. "Uncategorized" is now simply every song that isn't in any playlist.
if (db.categories) {
  for (const c of db.categories) {
    if (c.id === 'uncategorized') continue;
    const ids = Object.values(db.tracks).filter((t) => t.category === c.id).map((t) => t.id);
    let pl = Object.values(db.playlists).find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    if (!pl) {
      pl = { id: crypto.randomBytes(6).toString('hex'), name: c.name, tags: [], description: '', trackIds: [], createdAt: Date.now(), updatedAt: Date.now() };
      db.playlists[pl.id] = pl;
    }
    for (const id of ids) if (!pl.trackIds.includes(id)) pl.trackIds.push(id);
  }
  delete db.categories;
  db.version = 2;
  console.log('[db] migrated categories into playlists');
  saveDb();
}
for (const t of Object.values(db.tracks)) delete t.category;
saveDb();
// game mode was removed: drop what it stored (written back with the next save)
delete db.game;
for (const l of Object.values(db.guest.links)) delete l.game;
for (const t of Object.values(db.tracks)) delete t.viewsTried;

// ---------------------------------------------------------------- auth
const SCRYPT = { N: 16384, r: 8, p: 1 };
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 64, SCRYPT);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
function verifyPassword(pw, stored) {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  const calc = crypto.scryptSync(String(pw), Buffer.from(salt, 'hex'), 64, SCRYPT);
  const want = Buffer.from(hash, 'hex');
  return calc.length === want.length && crypto.timingSafeEqual(calc, want);
}
let auth = loadJson('auth.json', null);
if (!auth) {
  const pw = process.env.MUSIC_PASSWORD || crypto.randomBytes(9).toString('base64url');
  auth = { hash: hashPassword(pw), createdAt: Date.now() };
  writeNow('auth.json', auth);
  if (!process.env.MUSIC_PASSWORD) {
    fs.writeFileSync(path.join(DATA_DIR, 'initial-password.txt'), pw + '\n');
    console.log('[auth] generated initial password -> data/initial-password.txt');
  }
}
const sessions = loadJson('sessions.json', {}); // sha256(token) -> {created, seen, ua}
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
let bridge = loadJson('bridge.json', null);
if (!bridge) { bridge = { token: crypto.randomBytes(24).toString('base64url') }; writeNow('bridge.json', bridge); }

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function getSession(req) {
  const tok = parseCookies(req).sid;
  if (!tok) return null;
  const key = sha256(tok);
  const s = sessions[key];
  if (!s || Date.now() - s.created > SESSION_DAYS * 864e5) return null;
  if (Date.now() - s.seen > 36e5) { s.seen = Date.now(); saveJson('sessions.json', sessions); }
  return { key, ...s };
}
function isSecure(req) {
  return req.headers['x-forwarded-proto'] === 'https' || /\.ts\.net(:\d+)?$/.test(req.headers.host || '');
}
function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}
const loginFails = new Map(); // ip -> {n, first}
function loginBlocked(ip) {
  const f = loginFails.get(ip);
  if (!f) return false;
  if (Date.now() - f.first > 15 * 6e4) { loginFails.delete(ip); return false; }
  return f.n >= 8;
}
function noteLoginFail(ip) {
  const f = loginFails.get(ip);
  if (!f || Date.now() - f.first > 15 * 6e4) loginFails.set(ip, { n: 1, first: Date.now() });
  else f.n++;
}

// ---------------------------------------------------------------- helpers
// Compression matters for far-away guests: fewer bytes = fewer round trips during TCP slow start.
function pickEncoding(req) {
  const ae = String(req?.headers?.['accept-encoding'] || '');
  return /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : null;
}
function compress(buf, enc, quality = 5) {
  return enc === 'br'
    ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } })
    : zlib.gzipSync(buf, { level: 6 });
}
const send = (res, code, body, headers = {}) => {
  let data = Buffer.from(body === undefined ? '' : JSON.stringify(body));
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers };
  const enc = data.length > 1024 && pickEncoding(res.req);
  if (enc) { data = compress(data, enc, 4); h['Content-Encoding'] = enc; h.Vary = 'Accept-Encoding'; }
  h['Content-Length'] = data.length;
  res.writeHead(code, h);
  res.end(data);
};
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
async function readBody(req, limit = 1e6) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw new HttpError(413, 'Body too large'); chunks.push(c); }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid JSON'); }
}
const newId = () => crypto.randomBytes(6).toString('base64url');
const trackIdFor = (rel) => sha256(rel).slice(0, 12);
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function normalizeTag(t) {
  return String(t || '').trim().replace(/^#+/, '').toLowerCase()
    .replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_\-/]/gu, '')
    .replace(/\/+/g, '/').replace(/^\/|\/$/g, '').slice(0, 80);
}
function normalizeTags(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(normalizeTag).filter(Boolean))].slice(0, 50);
}
function slug(s) {
  return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || newId();
}
function safeJoin(base, rel) {
  const p = path.resolve(base, rel);
  if (p !== base && !p.startsWith(base + path.sep)) throw new HttpError(400, 'Bad path');
  return p;
}

// ---------------------------------------------------------------- media tools
function run(cmd, args, { timeout = 60000 } = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) =>
      resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || '') }));
  });
}
async function probe(file) {
  const r = await run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', file], { timeout: 30000 });
  if (!r.ok) return {};
  try {
    const f = JSON.parse(r.stdout).format || {};
    const tags = Object.fromEntries(Object.entries(f.tags || {}).map(([k, v]) => [k.toLowerCase(), v]));
    return {
      duration: Number(f.duration) || 0,
      title: str(tags.title), artist: str(tags.artist || tags.album_artist), album: str(tags.album),
    };
  } catch { return {}; }
}

// simple concurrency limiter for ffmpeg cover extraction
function limiter(max) {
  let active = 0; const q = [];
  const next = () => { if (active >= max || !q.length) return; active++; const { fn, res, rej } = q.shift(); fn().then(res, rej).finally(() => { active--; next(); }); };
  return (fn) => new Promise((res, rej) => { q.push({ fn, res, rej }); next(); });
}
const coverLimit = limiter(2);

// Guests stream over the public internet, often far away, so they get a compact copy made once per song and
// cached in data/guest-audio:
//   opus     Opus 64 kbps in WebM (Chrome, Android, Firefox, Edge) ~ 3.8x smaller than a 245 kbps MP3
//   aac      AAC-LC 96 kbps in MP4 (Safari/iOS, which plays Opus-in-WebM unreliably) ~ 2.5x smaller
//   *-lo     data saver: Opus 40 kbps / AAC 64 kbps, picked automatically after repeated buffering
// Both containers put their index up front (faststart / cues_to_front) so playback and seeking start at once.
// Falls back to the original file if conversion fails.
const GUEST_AUDIO_DIR = path.join(DATA_DIR, 'guest-audio');
const OPUS = (kbps) => ['-c:a', 'libopus', '-b:a', kbps + 'k', '-vbr', 'on', '-application', 'audio', '-cues_to_front', '1', '-f', 'webm'];
const AAC = (kbps) => ['-c:a', 'aac', '-b:a', kbps + 'k', '-movflags', '+faststart', '-f', 'mp4'];
const GUEST_FORMATS = {
  opus: { ext: 'webm', mime: 'audio/webm', args: OPUS(64) },
  aac: { ext: 'm4a', mime: 'audio/mp4', args: AAC(96) },
  'opus-lo': { ext: 'webm', mime: 'audio/webm', args: OPUS(40) },
  'aac-lo': { ext: 'm4a', mime: 'audio/mp4', args: AAC(64) },
};
const liteLimit = limiter(2);
const liteJobs = new Map();
function guestAudio(t, fmt = 'aac') {
  const F = GUEST_FORMATS[fmt] || GUEST_FORMATS.aac;
  const out = path.join(GUEST_AUDIO_DIR, `${t.id}.${fmt}.${F.ext}`);
  const src = safeJoin(MUSIC_DIR, t.path);
  try { if (fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs) return Promise.resolve(out); } catch {}
  const jk = t.id + fmt;
  if (liteJobs.has(jk)) return liteJobs.get(jk);
  const job = liteLimit(async () => {
    await fsp.mkdir(GUEST_AUDIO_DIR, { recursive: true });
    const tmp = out + '.part';
    const r = await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-vn', '-ac', '2', ...F.args, tmp], { timeout: 180000 });
    if (!r.ok) { try { fs.unlinkSync(tmp); } catch {} console.error('[guest-audio]', t.id, fmt, r.stderr.slice(-200)); return null; }
    await fsp.rename(tmp, out);
    return out;
  }).finally(() => liteJobs.delete(jk));
  liteJobs.set(jk, job);
  return job;
}
// Convert the whole library ahead of time (both main formats), one song at a time, so guests never wait.
let warming = false;
async function warmGuestAudio() {
  if (warming) return;
  warming = true;
  try { for (const t of Object.values(db.tracks)) for (const f of ['opus', 'aac']) await guestAudio(t, f).catch(() => null); }
  finally { warming = false; }
}
function pruneGuestAudio() { // drop copies of deleted songs, old-format leftovers and ones unused for 30 days
  let names = [];
  try { names = fs.readdirSync(GUEST_AUDIO_DIR); } catch { return; }
  for (const n of names) {
    const f = path.join(GUEST_AUDIO_DIR, n);
    const [id, fmt] = n.split('.');
    try { if (!db.tracks[id] || !GUEST_FORMATS[fmt] || Date.now() - fs.statSync(f).atimeMs > 30 * 864e5) fs.unlinkSync(f); } catch {}
  }
}
const noCover = new Set();
async function ensureCover(t) {
  const out = path.join(COVER_DIR, t.id + '.jpg');
  if (fs.existsSync(out)) return out;
  if (noCover.has(t.id)) return null;
  return coverLimit(async () => {
    if (fs.existsSync(out)) return out;
    const src = safeJoin(MUSIC_DIR, t.path);
    const r = await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-an', '-frames:v', '1',
      '-vf', "scale='min(600,iw)':-2", out], { timeout: 30000 });
    if (r.ok && fs.existsSync(out)) return out;
    noCover.add(t.id);
    try { fs.unlinkSync(out); } catch {}
    return null;
  });
}

// ---------------------------------------------------------------- library scan
async function* walk(dir) {
  let entries;
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase())) yield p;
  }
}
function relOf(abs) { return path.relative(MUSIC_DIR, abs).split(path.sep).join('/'); }
function titleFromFilename(rel) {
  return path.basename(rel, path.extname(rel)).replace(/\s*\[[A-Za-z0-9_-]{11}\]$/, '').trim();
}

async function indexFile(abs, overrides = null) {
  const rel = relOf(abs);
  const id = trackIdFor(rel);
  const st = await fsp.stat(abs);
  let t = db.tracks[id];
  const changed = !t || t.size !== st.size || t.mtime !== Math.floor(st.mtimeMs);
  if (changed) {
    const meta = await probe(abs);
    if (!t) {
      t = db.tracks[id] = {
        id, path: rel, title: meta.title || titleFromFilename(rel), artist: meta.artist || '', album: meta.album || '',
        duration: meta.duration || 0, tags: [], addedAt: Date.now(), plays: 0, lastPlayed: 0,
      };
    } else {
      t.duration = meta.duration || t.duration;
      noCover.delete(id);
      try { fs.unlinkSync(path.join(COVER_DIR, id + '.jpg')); } catch {}
    }
    t.size = st.size; t.mtime = Math.floor(st.mtimeMs);
  }
  if (overrides) {
    for (const k of ['title', 'artist', 'album']) if (overrides[k]) t[k] = overrides[k];
    const pl = overrides.playlistId && db.playlists[overrides.playlistId];
    if (pl && !pl.trackIds.includes(t.id)) { pl.trackIds.push(t.id); pl.updatedAt = Date.now(); }
    if (overrides.tags) t.tags = normalizeTags([...t.tags, ...overrides.tags]);
    if (overrides.source) t.source = overrides.source;
  }
  saveDb();
  return t;
}

let scanning = null;
let lastScan = { at: 0, added: 0, removed: 0, total: 0 };
function scan() {
  if (scanning) return scanning;
  scanning = (async () => {
    const seen = new Set();
    const before = Object.keys(db.tracks).length;
    let added = 0;
    for await (const abs of walk(MUSIC_DIR)) {
      const rel = relOf(abs);
      const id = trackIdFor(rel);
      const existed = !!db.tracks[id];
      try { await indexFile(abs); seen.add(id); if (!existed) added++; } catch (e) { console.warn('[scan]', rel, e.message); }
    }
    let removed = 0;
    for (const id of Object.keys(db.tracks)) {
      if (!seen.has(id)) { delete db.tracks[id]; removed++; }
    }
    if (removed) for (const p of Object.values(db.playlists)) p.trackIds = p.trackIds.filter((id) => db.tracks[id]);
    saveDb();
    lastScan = { at: Date.now(), added, removed, total: Object.keys(db.tracks).length };
    if (added || removed) console.log(`[scan] ${before} -> ${lastScan.total} tracks (+${added} -${removed})`);
    return lastScan;
  })().finally(() => { scanning = null; });
  return scanning;
}

// ---------------------------------------------------------------- now playing / presence
let nowPlaying = null; // {trackId, position, paused, at, device}
let bridgeSeen = 0;
function presence() {
  const np = nowPlaying;
  const t = np && db.tracks[np.trackId];
  if (!t || np.paused || Date.now() - np.at > 75000) return { playing: false };
  const start = np.at - np.position * 1000;
  return {
    playing: true, trackId: t.id, title: t.title, artist: t.artist, album: t.album, duration: t.duration,
    startedAt: Math.round(start), endsAt: t.duration ? Math.round(start + t.duration * 1000) : null,
    image: t.source?.thumbnail || null, playlists: Object.values(db.playlists).filter((pl) => pl.trackIds.includes(t.id)).map((pl) => pl.name),
  };
}

// ---------------------------------------------------------------- HTTP streaming
async function streamFile(req, res, file, type, cache = 'private, max-age=86400') {
  let st;
  try { st = await fsp.stat(file); } catch { return send(res, 404, { error: 'File missing' }); }
  const size = st.size;
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'Last-Modified': st.mtime.toUTCString() };
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    let start, end;
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
      else { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    }
    if (start === undefined || start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end();
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob: https://i.ytimg.com; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
const PUBLIC_FILES = new Set(['/login.html', '/styles.css', '/login.js', '/manifest.webmanifest', '/icon.svg', '/icon-180.png', '/icon-512.png', '/favicon.ico']);

async function serveStatic(req, res, pathname, authed) {
  if (pathname === '/' || pathname === '/index.html') {
    if (!authed) { res.writeHead(302, { Location: '/login.html' }); return res.end(); }
    pathname = '/index.html';
  }
  if (pathname === '/login') { res.writeHead(302, { Location: '/login.html' }); return res.end(); }
  if (!authed && !PUBLIC_FILES.has(pathname)) { res.writeHead(302, { Location: '/login.html' }); return res.end(); }
  let file;
  try { file = safeJoin(PUBLIC_DIR, '.' + pathname); } catch { return send(res, 400, { error: 'Bad path' }); }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found' });
  const ext = path.extname(file);
  const cache = ['.html', '.js', '.css'].includes(ext) ? 'no-cache' : 'public, max-age=86400';
  return sendCachedFile(req, res, file, MIME[ext] || 'application/octet-stream', cache);
}
// Static files: kept compressed in memory with an ETag, so repeat visits cost one tiny 304 round trip.
const fileCache = new Map(); // file -> {mtime, etag, raw, br, gzip}
function sendCachedFile(req, res, file, type, cache, transform) {
  const st = fs.statSync(file);
  const key = file + (transform ? '#' + transform.key : '');
  let c = fileCache.get(key);
  if (!c || c.mtime !== st.mtimeMs) {
    let raw = fs.readFileSync(file);
    if (transform) raw = Buffer.from(transform.fn(raw.toString('utf8')));
    c = { mtime: st.mtimeMs, raw, etag: '"' + sha256(raw).slice(0, 20) + '"' };
    if (/^(text\/|application\/(json|manifest|javascript))|svg/.test(type)) { c.br = compress(raw, 'br', 11); c.gzip = compress(raw, 'gzip'); }
    fileCache.set(key, c);
    if (fileCache.size > 300) fileCache.delete(fileCache.keys().next().value);
  }
  const h = { 'Content-Type': type, 'Cache-Control': cache, ETag: c.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, h); return res.end(); }
  const enc = pickEncoding(req);
  const body = enc && c[enc] ? c[enc] : c.raw;
  if (body !== c.raw) h['Content-Encoding'] = enc;
  h['Content-Length'] = body.length;
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// ---------------------------------------------------------------- API
function libraryPayload() {
  return {
    tracks: Object.values(db.tracks).map(({ size, mtime, viewsTried, ...t }) => t),
    playlists: Object.values(db.playlists),
    settings: db.settings,
  };
}
function getTrack(id) { const t = db.tracks[id]; if (!t) throw new HttpError(404, 'Track not found'); return t; }

// ---------------------------------------------------------------- listening stats ("Wrapped"), owner only
// The owner's players count the seconds they actually played (seeks and pauses don't count) and send them here in
// batches, bucketed by the player's local day and hour. A "play" is 30 s heard (or half a short song).
// days: { 'YYYY-MM-DD': { s: {trackId: seconds}, p: {trackId: plays}, h: [24 x seconds] } }
// meta keeps each song's title/artist so stats survive a song being deleted.
// legacy: the older play counter from before minutes were tracked, counted as full listens of each song.
const stats = loadJson('stats.json', null) || { v: 1, since: Date.now(), days: {}, meta: {}, batches: [] };
const saveStats = () => saveJson('stats.json', stats);
// a song's own tags plus the tags of every playlist it's in
const tagsOf = (t) => [...new Set([...(t.tags || []), ...Object.values(db.playlists).filter((p) => p.trackIds.includes(t.id)).flatMap((p) => p.tags || [])])];
const statMeta = (t) => { stats.meta[t.id] = { title: t.title, artist: t.artist || '', duration: Math.round(t.duration || 0), tags: tagsOf(t) }; };
if (!stats.legacy) {
  const tracks = {};
  for (const t of Object.values(db.tracks)) if (t.plays) { tracks[t.id] = { p: t.plays, s: Math.round(t.plays * (t.duration || 0)) }; statMeta(t); }
  stats.legacy = { at: stats.since, tracks };
  saveStats();
}
const seenBatches = new Set(stats.batches || []);
function addListens(batch, items) {
  if (batch && seenBatches.has(batch)) return 0; // a retry of something already counted
  const today = Date.now();
  let n = 0;
  for (const it of items) {
    const t = db.tracks[String(it?.id)];
    const day = String(it?.day || ''), hour = Number(it?.hour);
    if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    if (Math.abs(Date.parse(day + 'T12:00:00Z') - today) > 3 * 864e5) continue; // clocks off by days: ignore
    const s = Math.min(3700, Math.max(0, Number(it.s) || 0)), p = Math.min(20, Math.max(0, Math.floor(Number(it.p) || 0)));
    if (!s && !p) continue;
    const d = stats.days[day] ||= { s: {}, p: {}, h: Array(24).fill(0) };
    d.s[t.id] = Math.round(((d.s[t.id] || 0) + s) * 10) / 10;
    d.h[hour] = Math.round((d.h[hour] + s) * 10) / 10;
    if (p) d.p[t.id] = (d.p[t.id] || 0) + p;
    statMeta(t); n++;
  }
  if (batch) { seenBatches.add(batch); stats.batches = [...seenBatches].slice(-1000); if (seenBatches.size > 1000) seenBatches.delete(seenBatches.values().next().value); }
  saveStats();
  return n;
}
function getPlaylist(id) { const p = db.playlists[id]; if (!p) throw new HttpError(404, 'Playlist not found'); return p; }

async function api(req, res, url, session) {
  const p = url.pathname;
  const m = req.method;
  let match;

  if (p === '/api/me' && m === 'GET') return send(res, 200, { ok: true });

  if (p === '/api/logout' && m === 'POST') {
    delete sessions[session.key]; saveJson('sessions.json', sessions);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' });
  }

  if (p === '/api/password' && m === 'POST') {
    const b = await readBody(req);
    if (!verifyPassword(b.current || '', auth.hash)) throw new HttpError(403, 'Current password is wrong');
    if (typeof b.next !== 'string' || b.next.length < 8) throw new HttpError(400, 'New password must be at least 8 characters');
    auth = { hash: hashPassword(b.next), changedAt: Date.now() };
    writeNow('auth.json', auth);
    for (const k of Object.keys(sessions)) if (k !== session.key) delete sessions[k];
    writeNow('sessions.json', sessions);
    try { fs.unlinkSync(path.join(DATA_DIR, 'initial-password.txt')); } catch {}
    return send(res, 200, { ok: true });
  }

  if (p === '/api/library' && m === 'GET') return send(res, 200, libraryPayload());

  if (p === '/api/status' && m === 'GET') {
    return send(res, 200, {
      tracks: Object.keys(db.tracks).length, lastScan, scanning: !!scanning,
      bridgeSeen, presence: presence(),
    });
  }

  if (p === '/api/rescan' && m === 'POST') return send(res, 200, await scan());

  // ---- tracks
  if ((match = p.match(/^\/api\/tracks\/([\w-]+)\/stream$/)) && (m === 'GET' || m === 'HEAD')) {
    const t = getTrack(match[1]);
    return streamFile(req, res, safeJoin(MUSIC_DIR, t.path), MIME[path.extname(t.path).toLowerCase()] || 'application/octet-stream');
  }
  if ((match = p.match(/^\/api\/tracks\/([\w-]+)\/cover$/)) && m === 'GET') {
    const t = getTrack(match[1]);
    const file = await ensureCover(t);
    if (!file) return send(res, 404, { error: 'No cover' }, { 'Cache-Control': 'private, max-age=3600' });
    return streamFile(req, res, file, 'image/jpeg', 'private, max-age=604800');
  }
  if ((match = p.match(/^\/api\/tracks\/([\w-]+)$/)) && match[1] !== 'bulk') {
    const t = getTrack(match[1]);
    if (m === 'PATCH') {
      const b = await readBody(req);
      for (const k of ['title', 'artist', 'album']) if (typeof b[k] === 'string') t[k] = str(b[k]);
      if (Array.isArray(b.tags)) t.tags = normalizeTags(b.tags);
      saveDb();
      return send(res, 200, t);
    }
    if (m === 'DELETE') {
      if (url.searchParams.get('file') === '1') {
        try { await fsp.unlink(safeJoin(MUSIC_DIR, t.path)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
        try { fs.unlinkSync(path.join(COVER_DIR, t.id + '.jpg')); } catch {}
      }
      delete db.tracks[t.id];
      for (const pl of Object.values(db.playlists)) pl.trackIds = pl.trackIds.filter((x) => x !== t.id);
      saveDb();
      return send(res, 200, { ok: true });
    }
  }
  if (p === '/api/tracks/bulk' && m === 'POST') {
    const b = await readBody(req);
    const ids = Array.isArray(b.ids) ? b.ids.filter((id) => db.tracks[id]) : [];
    const addTags = normalizeTags(b.addTags || []);
    const removeTags = new Set(normalizeTags(b.removeTags || []));
    for (const id of ids) {
      const t = db.tracks[id];
      t.tags = normalizeTags([...t.tags.filter((x) => !removeTags.has(x)), ...addTags]);
    }
    saveDb();
    return send(res, 200, { updated: ids.length });
  }

  // ---- upload: raw body, filename in header
  if (p === '/api/upload' && m === 'POST') {
    const name = path.basename(decodeURIComponent(String(req.headers['x-filename'] || ''))).replace(/[<>:"\\|?*\x00-\x1f]/g, '_');
    const ext = path.extname(name).toLowerCase();
    if (!name || !AUDIO_EXT.has(ext)) throw new HttpError(400, 'Unsupported file type');
    const dir = path.join(MUSIC_DIR, 'Uploads');
    await fsp.mkdir(dir, { recursive: true });
    let dest = path.join(dir, name);
    for (let i = 2; fs.existsSync(dest); i++) dest = path.join(dir, `${path.basename(name, ext)} (${i})${ext}`);
    const tmp = dest + '.part';
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(tmp);
      let n = 0;
      req.on('data', (c) => { n += c.length; if (n > 1024 * 1024 * 1024) { req.destroy(); reject(new HttpError(413, 'File too large')); } });
      req.pipe(ws);
      ws.on('finish', resolve); ws.on('error', reject); req.on('error', reject);
    }).catch((e) => { try { fs.unlinkSync(tmp); } catch {} throw e; });
    await fsp.rename(tmp, dest);
    const playlistId = String(req.headers['x-playlist'] || '');
    const t = await indexFile(dest, { playlistId });
    return send(res, 200, t);
  }

  // ---- playlists
  if (p === '/api/playlists' && m === 'POST') {
    const b = await readBody(req);
    const name = str(b.name, 120);
    if (!name) throw new HttpError(400, 'Name required');
    const pl = {
      id: newId(), name, tags: normalizeTags(b.tags), description: str(b.description, 1000),
      trackIds: Array.isArray(b.trackIds) ? b.trackIds.filter((id) => db.tracks[id]) : [],
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    db.playlists[pl.id] = pl; saveDb();
    return send(res, 200, pl);
  }
  if ((match = p.match(/^\/api\/playlists\/([\w-]+)$/))) {
    const pl = getPlaylist(match[1]);
    if (m === 'PATCH') {
      const b = await readBody(req);
      if (typeof b.name === 'string' && str(b.name, 120)) pl.name = str(b.name, 120);
      if (typeof b.description === 'string') pl.description = str(b.description, 1000);
      if (Array.isArray(b.tags)) pl.tags = normalizeTags(b.tags);
      if (Array.isArray(b.trackIds)) pl.trackIds = b.trackIds.filter((id) => db.tracks[id]);
      if (Array.isArray(b.addTrackIds)) for (const id of b.addTrackIds) if (db.tracks[id] && !pl.trackIds.includes(id)) pl.trackIds.push(id);
      if (Array.isArray(b.removeTrackIds)) pl.trackIds = pl.trackIds.filter((id) => !b.removeTrackIds.includes(id));
      pl.updatedAt = Date.now(); saveDb();
      return send(res, 200, pl);
    }
    if (m === 'DELETE') { delete db.playlists[pl.id]; saveDb(); return send(res, 200, { ok: true }); }
  }

  // ---- tags (rename / delete, including nested children)
  if (p === '/api/tags/rename' && m === 'POST') {
    const b = await readBody(req);
    const from = normalizeTag(b.from), to = normalizeTag(b.to);
    if (!from || !to) throw new HttpError(400, 'Tag names required');
    const re = (t) => (t === from ? to : t.startsWith(from + '/') ? to + t.slice(from.length) : t);
    let n = 0;
    for (const o of [...Object.values(db.tracks), ...Object.values(db.playlists)]) {
      const before = (o.tags || []).join();
      o.tags = normalizeTags((o.tags || []).map(re));
      if (o.tags.join() !== before) n++;
    }
    saveDb();
    return send(res, 200, { updated: n });
  }
  if (p === '/api/tags/delete' && m === 'POST') {
    const b = await readBody(req);
    const tag = normalizeTag(b.tag);
    if (!tag) throw new HttpError(400, 'Tag required');
    let n = 0;
    for (const o of [...Object.values(db.tracks), ...Object.values(db.playlists)]) {
      const keep = (o.tags || []).filter((t) => t !== tag && !t.startsWith(tag + '/'));
      if (keep.length !== (o.tags || []).length) { o.tags = keep; n++; }
    }
    saveDb();
    return send(res, 200, { updated: n });
  }

  // ---- settings
  if (p === '/api/settings' && m === 'PATCH') {
    const b = await readBody(req);
    void b; saveDb();
    return send(res, 200, db.settings);
  }

  // ---- now playing (from any device's player)
  if (p === '/api/now-playing' && m === 'POST') {
    const b = await readBody(req);
    if (b.trackId === null) { nowPlaying = null; return send(res, 200, { ok: true }); }
    const t = getTrack(String(b.trackId));
    const dev = str(b.dev, 40), seq = Number(b.seq) || 0, np = nowPlaying;
    if (np && dev && np.dev === dev && seq && seq <= np.seq) return send(res, 200, { ok: true, stale: true }); // out-of-order
    if (np && dev && np.dev && np.dev !== dev && b.paused && !np.paused && Date.now() - np.at < 75000) return send(res, 200, { ok: true, ignored: true }); // another device is the one playing
    if (b.started) { t.plays = (t.plays || 0) + 1; t.lastPlayed = Date.now(); saveDb(); }
    nowPlaying = { dev, seq,
      trackId: t.id, position: Math.max(0, Number(b.position) || 0), paused: !!b.paused, at: clientAt(b.at), device: str(b.device, 40),
      followId: str(b.followId, 20) || null, // which guest the owner is listening along with
      upNext: upNextIds(b.upNext),
      q: Math.min(9, Number(b.q) || 0), // what this app version understands: 1 = queued songs, 2 = jumping in the queue, 3 = removing from it
      queued: Math.min(15, Math.max(0, Math.floor(Number(b.queued) || 0))), ctx: str(b.ctx, 80), // how many of upNext were queued by hand
    };
    pushGuests();
    return send(res, 200, { ok: true });
  }

  // ---- listening stats (Wrapped)
  if (p === '/api/listen' && m === 'POST') {
    const b = await readBody(req);
    return send(res, 200, { ok: true, added: addListens(str(b.batch, 40), Array.isArray(b.items) ? b.items.slice(0, 2000) : []) });
  }
  if (p === '/api/wrapped' && m === 'GET') return send(res, 200, { since: stats.since, days: stats.days, meta: stats.meta, legacy: stats.legacy });


  // ---- guests who are playing something right now (so the owner can listen along with them)
  if (p === '/api/guest-live' && m === 'GET') return send(res, 200, { guests: guestLive(), now: Date.now(), control: freshCtl('owner'), controls: recentCtl('owner'), build: BUILD, up: STARTED });
  if (p === '/api/events' && m === 'GET') return sseOpen(req, res, sse.owner, { res }, () => sseSend(res, 'guests', { guests: guestLive(), now: Date.now(), controls: recentCtl('owner'), build: BUILD, up: STARTED }));
  if (p === '/api/ping') return send(res, 200, { now: Date.now() });
  if (p === '/api/guest-control' && m === 'POST') { // the owner listens along with a guest and presses something
    const b = await readBody(req, 50000);
    const entry = [...guestNow].find(([, g]) => g.id === String(b.id || ''));
    const link = entry && activeLink(entry[1].linkId);
    if (!link || !link.listenAlong) throw new HttpError(404, 'They are not listening anymore');
    const r = rootOf(entry[1].id);
    if (!r) throw new HttpError(404, 'They are not listening anymore');
    if (r.host) throw new HttpError(409, "They're listening along with you");
    const c = readControl(b, () => true);
    if (needs(c) > (r.g.q || 0)) throw new HttpError(409, `${link.label}'s page needs a refresh for that. Ask them to reload it.`);
    return send(res, 200, { ok: true, pushed: controlGuest(r.key, r.g, c, 'host') });
  }

  // ---- guest links (owner side)
  if (p === '/api/guest-links' && m === 'GET') {
    pruneGuests();
    const links = Object.values(db.guest.links).sort((a, b) => b.createdAt - a.createdAt).map(publicLink);
    return send(res, 200, { enabled: !!(GUEST_PORT && GUEST_BASE_URL), links });
  }
  if (p === '/api/guest-links' && m === 'POST') {
    if (!GUEST_PORT || !GUEST_BASE_URL) throw new HttpError(400, 'Guest links are not set up on the server');
    const b = await readBody(req);
    const hours = Math.min(24 * 30, Math.max(0.25, Number(b.hours) || 24));
    let scope = { type: 'all' };
    if (b.scope?.type === 'playlist') { getPlaylist(String(b.scope.id)); scope = { type: 'playlist', id: String(b.scope.id) }; }
    const link = {
      id: newId(), token: crypto.randomBytes(18).toString('base64url'), label: str(b.label, 60) || 'Guest',
      scope, listenAlong: b.listenAlong !== false, canTag: !!b.canTag, createdAt: Date.now(), expiresAt: Date.now() + hours * 36e5, revoked: false, opens: 0, lastSeen: 0,
    };
    db.guest.links[link.id] = link;
    saveDb();
    console.log(`[guest] link "${link.label}" created (${hours}h) from ${deviceLabel(req.headers['user-agent'])}`);
    return send(res, 200, publicLink(link));
  }
  if ((match = p.match(/^\/api\/guest-links\/([\w-]+)$/)) && m === 'DELETE') {
    const link = db.guest.links[match[1]];
    if (!link) throw new HttpError(404, 'Link not found');
    const how = link.revoked || Date.now() > link.expiresAt ? 'removed' : 'turned off';
    if (how === 'removed') delete db.guest.links[link.id]; // second delete removes it from the list
    else link.revoked = true;
    console.log(`[guest] link "${link.label}" ${how} from ${deviceLabel(req.headers['user-agent'])} (${clientIp(req)})`);
    for (const [k, s] of Object.entries(db.guest.sessions)) if (s.linkId === link.id) delete db.guest.sessions[k];
    saveDb();
    closeGuestStreams(); pushOwner();
    return send(res, 200, { ok: true });
  }

  throw new HttpError(404, 'Not found');
}

// ---------------------------------------------------------------- server
const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, { error: 'Bad URL' }); }
  const p = url.pathname;
  try {
    if (p === '/healthz') return send(res, 200, { ok: true });

    // Discord bridge feed (bearer token, no cookie)
    if (p === '/api/presence' && req.method === 'GET') {
      const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const a = Buffer.from(tok), b = Buffer.from(bridge.token);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return send(res, 401, { error: 'Unauthorized' });
      bridgeSeen = Date.now();
      return send(res, 200, presence());
    }

    // CSRF guard: every state-changing request must carry our custom header (forces CORS preflight cross-site)
    if (!['GET', 'HEAD'].includes(req.method) && req.headers['x-requested-with'] !== 'music') {
      return send(res, 403, { error: 'Missing request header' });
    }

    if (p === '/api/login' && req.method === 'POST') {
      const ip = clientIp(req);
      if (loginBlocked(ip)) return send(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
      const b = await readBody(req, 10000);
      if (!verifyPassword(b.password || '', auth.hash)) {
        noteLoginFail(ip);
        await new Promise((r) => setTimeout(r, 400));
        return send(res, 401, { error: 'Wrong password' });
      }
      loginFails.delete(ip);
      const tok = crypto.randomBytes(32).toString('base64url');
      sessions[sha256(tok)] = { created: Date.now(), seen: Date.now(), ua: str(req.headers['user-agent'], 200), ip };
      writeNow('sessions.json', sessions);
      const cookie = `sid=${tok}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; SameSite=Lax${isSecure(req) ? '; Secure' : ''}`;
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookie });
    }

    const session = getSession(req);
    if (p.startsWith('/api/')) {
      if (!session) return send(res, 401, { error: 'Not logged in' });
      return await api(req, res, url, session);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
    return await serveStatic(req, res, p, !!session);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.code, { error: e.message });
    console.error('[error]', req.method, p, e);
    if (!res.headersSent) send(res, 500, { error: 'Server error' });
    else res.destroy();
  }
});

// ---------------------------------------------------------------- guest server (listen-only, public via Funnel)
// Nothing here can change data. No password login exists on this port: the only way in is a valid,
// unexpired, unrevoked guest link, which sets a guest cookie scoped to that link.
const GUEST_FILES = new Set(['/styles.css', '/guest.js', '/graph.js', '/volume.js', '/follow.js', '/icon.svg', '/icon-180.png', '/icon-512.png']);
const guestTagEdits = new Map(); // linkId -> timestamps
function guestTagAllowed(linkId) {
  const now = Date.now();
  const a = (guestTagEdits.get(linkId) || []).filter((t) => now - t < 10 * 60e3);
  if (a.length >= 120) { guestTagEdits.set(linkId, a); return false; }
  a.push(now); guestTagEdits.set(linkId, a);
  return true;
}
function publicLink(l) {
  const now = Date.now();
  return {
    id: l.id, label: l.label, scope: l.scope, listenAlong: l.listenAlong, canTag: !!l.canTag, createdAt: l.createdAt, expiresAt: l.expiresAt,
    opens: l.opens, lastSeen: l.lastSeen, status: l.revoked ? 'revoked' : now > l.expiresAt ? 'expired' : 'active',
    url: GUEST_BASE_URL ? `${GUEST_BASE_URL}/g/${l.token}` : '',
    scopeName: l.scope.type === 'playlist' ? db.playlists[l.scope.id]?.name || 'Deleted playlist' : 'Whole library',
  };
}
function activeLink(id) {
  const l = db.guest.links[id];
  return l && !l.revoked && Date.now() < l.expiresAt && (l.scope.type !== 'playlist' || db.playlists[l.scope.id]) ? l : null;
}
function pruneGuests() {
  const now = Date.now();
  let changed = false;
  for (const l of Object.values(db.guest.links)) if (now - l.expiresAt > 7 * 864e5) { delete db.guest.links[l.id]; changed = true; }
  for (const [k, s] of Object.entries(db.guest.sessions)) if (!activeLink(s.linkId)) { delete db.guest.sessions[k]; changed = true; }
  if (changed) saveDb();
}
// A link's token can arrive in the URL path (/g/<token>/...; works even where cookies are blocked)
// or as the gsid cookie from older pages. Each browser also sends a random device id so the host can
// tell "Siddhant's iPhone" from "Siddhant's laptop".
function linkByToken(tok) {
  const h = sha256(tok);
  return Object.values(db.guest.links).find((l) => sha256(l.token) === h) || null;
}
function deviceKey(req, url, link) {
  const d = String(req.headers['x-device'] || url.searchParams.get('d') || '');
  return link.id + ':' + (/^[\w-]{8,40}$/.test(d) ? d : 'ip-' + sha256(clientIp(req)).slice(0, 10));
}
function deviceLabel(ua = '') {
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet')
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux PC' : 'browser';
}
// Positions are stamped in server time. Clients estimate server time NTP-style (/ping) and send it as `at`.
function clientAt(at) {
  const now = Date.now(), n = Number(at);
  return Number.isFinite(n) && n <= now + 1000 && now - n < 10000 ? Math.min(n, now) : now;
}
// ---- server-sent events: instant pause/play/seek instead of polling
const sse = { owner: new Set(), guest: new Set() };
const SSE_MAX_TOTAL = 200, SSE_MAX_PER_LINK = 12;
function sseOpen(req, res, set, client, first) {
  if (sse.owner.size + sse.guest.size >= SSE_MAX_TOTAL) return send(res, 503, { error: 'Busy' }, { 'Retry-After': '30' });
  if (client.link && [...sse.guest].filter((c) => c.link.id === client.link.id).length >= SSE_MAX_PER_LINK) return send(res, 429, { error: 'Too many open pages' }, { 'Retry-After': '30' });
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  client.res = res;
  set.add(client);
  req.on('close', () => set.delete(client));
  first?.();
}
function sseSend(res, event, data) {
  if (res.writableLength > 64 * 1024) { res.destroy(); return; } // slow reader: drop it, the client reconnects
  try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch {}
}
function closeGuestStreams() { // links turned off or expired lose their live connection at once
  for (const c of sse.guest) if (!activeLink(c.link.id)) { sseSend(c.res, 'revoked', {}); try { c.res.end(); } catch {} sse.guest.delete(c); }
}
// ---- shared listening: whoever listens along can also control (play/pause/seek/skip/pick a song)
const CONTROL_ACTIONS = new Set(['pause', 'play', 'seek', 'next', 'prev', 'track', 'queue', 'jump', 'remove']);
// what's coming up in someone's queue (so the people listening along can see it)
const upNextIds = (ids, ok = () => true) => (Array.isArray(ids) ? ids : []).slice(0, 15).map(String).filter((id) => db.tracks[id] && ok(id));
const upNextOf = (ids) => (ids || []).map((id) => db.tracks[id]).filter(Boolean).map((t) => ({ id: t.id, title: t.title, artist: t.artist || '', duration: t.duration || 0 }));
let ctlSeq = Date.now(); // increasing across restarts
const pendingCtl = new Map(); // 'owner' | guest key -> latest command {seq, at, ...}
const freshCtl = (k) => { const c = pendingCtl.get(k); return c && Date.now() - c.at < 20000 ? c : null; };
// Every recent command, not just the last one, so nothing is lost if a player was briefly offline (a locked phone)
// or several arrive at once. Queued songs are kept for 10 minutes; play/pause/seek only for 20 s (stale ones would
// do the wrong thing). Players apply each sequence number once.
const ctlLog = new Map();
const ctlKeep = (c) => (c.action === 'queue' || c.action === 'remove' ? 6e5 : 20000);
function logCtl(k, cmd) {
  pendingCtl.set(k, cmd);
  const now = Date.now();
  const list = (ctlLog.get(k) || []).filter((c) => now - c.at < ctlKeep(c));
  list.push(cmd); ctlLog.set(k, list.slice(-30));
  if (ctlLog.size > 500) ctlLog.delete(ctlLog.keys().next().value);
}
const recentCtl = (k) => { const now = Date.now(); return (ctlLog.get(k) || []).filter((c) => now - c.at < ctlKeep(c)); };
const guestGrants = new Map(); // linkId -> Set(trackId): songs the host played for a guest outside their shared list
const controlHits = new Map();
function controlAllowed(key) { // 40 commands per 10 s per device is plenty for a person, too few for abuse
  const now = Date.now();
  const a = (controlHits.get(key) || []).filter((t) => now - t < 10000);
  a.push(now); controlHits.set(key, a);
  if (controlHits.size > 2000) controlHits.delete(controlHits.keys().next().value);
  return a.length <= 40;
}
// the player at the front of the group must be new enough for some commands (older pages ignore them)
const needs = (c) => ({ queue: 1, jump: 2, remove: 3 })[c.action] || 0;
function readControl(b, canPlay) {
  const action = String(b.action || '');
  if (!CONTROL_ACTIONS.has(action)) throw new HttpError(400, 'Unknown action');
  const c = { action, position: Math.max(0, Math.min(36000, Number(b.position) || 0)) };
  if (action === 'track' || action === 'queue' || action === 'jump' || action === 'remove') {
    const t = db.tracks[String(b.trackId || '')];
    if (!t || !canPlay(t.id, action)) throw new HttpError(404, 'Not found');
    c.trackId = t.id;
    c.track = { id: t.id, title: t.title, artist: t.artist, duration: t.duration || 0 };
  }
  if (action === 'queue') c.next = !!b.next;
  if (action === 'jump' || action === 'remove') c.offset = Math.min(500, Math.max(0, Math.floor(Number(b.offset) || 0))); // which "up next" spot (the same song can be there twice) // play next, or add after the other songs people queued
  if (action === 'track') {
    c.ctx = str(b.ctx, 80); // the list it was picked from
    c.queue = (Array.isArray(b.queue) ? b.queue : []).slice(0, 500).map(String).filter((id) => db.tracks[id] && canPlay(id));
  }
  return c;
}
function pushOwner() { if (sse.owner.size) { const d = { guests: guestLive(), now: Date.now(), control: freshCtl('owner'), controls: recentCtl('owner'), build: BUILD, up: STARTED }; for (const c of sse.owner) sseSend(c.res, 'guests', d); } }
function pushGuests() {
  closeGuestStreams();
  if (!sse.guest.size) return;
  const everyone = guestLive();
  for (const c of sse.guest) sseSend(c.res, 'live', liveFor(c.link, c.key, everyone));
}
// send a play/pause/skip to whoever is at the front of a chain, when that's a guest
function grantTrack(linkId, trackId) { // their page may stream this one song even if it's outside their shared list
  const set = guestGrants.get(linkId) || new Set();
  set.add(trackId); if (set.size > 300) set.delete(set.values().next().value);
  guestGrants.set(linkId, set);
  return set;
}
function controlGuest(rootKey, rootG, c, from) {
  if (c.action === 'queue') grantTrack(rootG.linkId, c.trackId); // so they can stream it when it comes up
  if (c.action === 'track') {
    const set = grantTrack(rootG.linkId, c.trackId);
    const link = db.guest.links[rootG.linkId];
    const mine = link ? guestTrackIds(link) : new Set();
    c.queue = (c.queue || []).filter((id) => mine.has(id) || set.has(id));
  }
  const cmd = { ...c, from, seq: ++ctlSeq, at: Date.now() };
  logCtl(rootKey, cmd);
  let n = 0;
  for (const cl of sse.guest) if (cl.key === rootKey) { sseSend(cl.res, 'control', cmd); n++; }
  return n;
}
const guestName = (link, key) => { const g = guestNow.get(key); return link.label + (g?.device && [...guestNow.values()].filter((x) => x.linkId === link.id).length > 1 ? ` (${g.device})` : ''); };
setInterval(() => { // keep connections open through proxies; refresh the host's view as paused guests age out
  closeGuestStreams();
  for (const c of [...sse.owner, ...sse.guest]) { if (c.res.writableLength > 64 * 1024) c.res.destroy(); else try { c.res.write(`event: hb\ndata: {"now":${Date.now()}}\n\n`); } catch {} }
  pushOwner();
}, 10000).unref();
function guestSession(req) {
  const tok = parseCookies(req).gsid;
  if (!tok || tok.length > 100) return null;
  const key = sha256(tok);
  const s = db.guest.sessions[key];
  const link = s && activeLink(s.linkId);
  if (!link) return null;
  if (Date.now() - link.lastSeen > 6e4) { link.lastSeen = Date.now(); saveDb(); }
  return { link, key };
}
// What each guest device is playing, in memory only. Keyed by link + device; `id` is a random public handle.
const guestNow = new Map(); // key -> {id, linkId, device, trackId, position, paused, following: 'host'|guest id, at, seen}
// Listening along can chain: C follows B while B follows A. Everyone in a chain plays what the person at the front
// (the "root") plays, and anyone's play/pause/skip is sent to the root. Returns {host} or {key, g}; null if gone.
function rootOf(startId) {
  const byId = new Map();
  for (const [k, g] of guestNow) byId.set(g.id, [k, g]);
  const path = new Set();
  let cur = startId;
  for (let i = 0; i < 30; i++) {
    path.add(cur);
    if (cur === 'host') {
      const f = nowPlaying?.followId;
      if (f && byId.has(f) && !path.has(f) && Date.now() - nowPlaying.at < 75000) { cur = f; continue; }
      return { host: true, path };
    }
    const e = byId.get(cur);
    if (!e) return null;
    const nx = e[1].following;
    if (!nx || path.has(nx)) return { key: e[0], g: e[1], path }; // a loop can't form through the UI; if it did, stop here
    cur = nx;
  }
  return null;
}
// what the root of a chain is playing right now
function rootState(r, now = Date.now()) {
  if (!r) return null;
  if (r.host) { const s = liveState(); return s.active ? s : null; }
  const g = r.g, t = db.tracks[g.trackId];
  if (!t || g.following) return null;
  let pos = g.paused ? g.position : g.position + (now - g.at) / 1000;
  if (t.duration) pos = Math.min(pos, t.duration);
  return { trackId: t.id, title: t.title, artist: t.artist, duration: t.duration || 0, paused: g.paused, position: pos, upNext: upNextOf(g.upNext), queued: g.queued || 0, ctx: g.ctx || '' };
}
const stateFields = (s) => ({ trackId: s.trackId, title: s.title, artist: s.artist, duration: s.duration, paused: s.paused, position: s.position, upNext: s.upNext || [], queued: s.queued || 0, ctx: s.ctx || '' });
function guestLive() {
  const now = Date.now();
  const all = [];
  for (const [key, g] of guestNow) {
    const link = activeLink(g.linkId);
    if (!link || !link.listenAlong || now - g.seen > 75000) guestNow.delete(key);
  }
  for (const [, g] of guestNow) {
    const link = db.guest.links[g.linkId];
    const base = { id: g.id, linkId: link.id, label: link.label, device: g.device, seen: g.seen };
    if (g.following) {
      const r = rootOf(g.id);
      if (r?.host) { all.push({ ...base, following: true }); continue; } // listening along with the host
      const st = rootState(r, now);
      if (!st || r.g.id === g.id) continue;
      // listening along with another guest: show what that group is playing
      all.push({ ...base, following: false, via: { id: r.g.id, label: db.guest.links[r.g.linkId]?.label || 'Guest' }, ...stateFields(st) });
      continue;
    }
    const st = rootState({ g }, now);
    if (st) all.push({ ...base, following: false, ...stateFields(st) });
  }
  // One person, several devices: if any of their devices is playing, hide their paused/idle ones.
  const playingLinks = new Set(all.filter((g) => !g.following && !g.paused).map((g) => g.linkId));
  const out = all.filter((g) => g.following || !g.paused || !playingLinks.has(g.linkId));
  const perLink = {};
  for (const g of out) perLink[g.linkId] = (perLink[g.linkId] || 0) + 1;
  return out.sort((a, b) => b.seen - a.seen).map(({ linkId, seen, ...g }) => ({ ...g, multi: perLink[linkId] > 1 }));
}
function guestTrackIds(link) {
  const ids = link.scope.type === 'playlist' ? db.playlists[link.scope.id]?.trackIds || [] : Object.keys(db.tracks);
  return new Set(ids.filter((id) => db.tracks[id]));
}
function liveState() {
  const np = nowPlaying;
  const t = np && db.tracks[np.trackId];
  const now = Date.now();
  if (!t || now - np.at > 75000) return { active: false, now };
  let pos = np.paused ? np.position : np.position + (now - np.at) / 1000;
  if (t.duration) pos = Math.min(pos, t.duration);
  return { active: true, paused: np.paused, trackId: t.id, title: t.title, artist: t.artist, duration: t.duration || 0, position: pos, now, upNext: upNextOf(np.upNext), queued: np.queued || 0, ctx: np.ctx || '' };
}
function liveFor(link, key, everyone = guestLive()) {
  if (!link.listenAlong) return { active: false, disabled: true, now: Date.now() };
  const live = liveState();
  const me = guestNow.get(key);
  live.me = me?.id || null;
  // the host is listening along with us (directly or through someone who listens along with us)
  live.withYou = !!(live.active && me && !me.following && rootOf('host')?.key === key);
  // other guests with listen-along on (so guests can listen along with each other too)
  live.people = everyone.filter((p) => p.id !== me?.id).slice(0, 12);
  live.listeners = me && !me.following ? [...(live.withYou ? ['The host'] : []), ...live.people.filter((p) => p.via?.id === me.id).map((p) => p.label)] : [];
  live.control = freshCtl(key);
  live.controls = recentCtl(key);
  live.build = BUILD; live.up = STARTED;
  if (live.active) {
    const t = db.tracks[live.trackId];
    live.cover = !noCover.has(t.id);
    ensureCover(t).catch(() => {});
    for (const f of ['opus', 'aac']) guestAudio(t, f).catch(() => {}); // listen-along starts instantly
  }
  return live;
}
const guestTrack = (t) => ({ id: t.id, title: t.title, artist: t.artist, album: t.album, duration: t.duration, tags: t.tags || [] });
function guestPage(res, code, title, body) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0a0a0a"><meta name="robots" content="noindex"><title>Melodic</title><link rel="stylesheet" href="/styles.css"><link rel="icon" href="/icon.svg"></head>
<body><main class="login-page"><div class="login-card"><div class="brand"><span class="brand-mark"></span>Melodic</div>
<h2 style="margin:0 0 8px;font-size:17px">${esc(title)}</h2><p class="sub" style="margin:0">${esc(body)}</p></div></main></body></html>`);
}

const guestServer = GUEST_PORT ? http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, { error: 'Bad URL' }); }
  let p = url.pathname;
  try {
    // The one write a guest can make is reporting what they are playing (in memory, never saved).
    // Guests can also control a shared player (listen along) and, if their link allows it, add tags.
    const sub = p.replace(/^\/g\/[\w-]{16,64}(?=\/)/, ''); // same rules with or without the token prefix
    const isState = sub === '/api/g/state' && req.method === 'POST';
    const isPost = isState || (req.method === 'POST' && (sub === '/api/g/control' || sub === '/api/g/tags'));
    if (req.method !== 'GET' && req.method !== 'HEAD' && !isPost) return send(res, 405, { error: 'Method not allowed' });
    if (isPost && req.headers['x-requested-with'] !== 'music') return send(res, 403, { error: 'Missing request header' });
    if (p === '/healthz') return send(res, 200, { ok: true });

    let match, gs = null;
    // /g/<token> is the page itself and /g/<token>/api/... its API: the link in the address bar is the key,
    // so it keeps working after closing the tab, in in-app browsers, and with cookies blocked.
    if ((match = p.match(/^\/g\/([\w-]{16,64})(\/.*)?$/))) {
      const link = linkByToken(match[1]);
      const rest = match[2] || '';
      if (!link || !activeLink(link.id)) {
        if (rest.startsWith('/api/')) return send(res, 401, { error: 'Link expired' });
        return guestPage(res, 410, 'This link has expired', 'Ask whoever sent it for a new one.');
      }
      if (rest === '' || rest === '/') {
        if (Date.now() - link.lastSeen > 3e4) link.opens++; // count opens, not reloads
        link.lastSeen = Date.now(); saveDb();
        const tok = encodeURIComponent(match[1]);
        return sendCachedFile(req, res, path.join(PUBLIC_DIR, 'guest.html'), 'text/html; charset=utf-8', 'no-cache',
          { key: tok, fn: (html) => html.replace('href="/guest.webmanifest"', `href="/g/${tok}/guest.webmanifest"`) });
      }
      gs = { link };
      p = rest;
    } else {
      gs = guestSession(req);
    }
    if (gs) gs.key = deviceKey(req, url, gs.link);
    if (p === '/' || p === '/index.html') {
      if (!gs) return guestPage(res, 401, 'Link expired or not valid', 'Guest links stop working when they expire or are turned off. Ask for a new one.');
      return serveStatic(req, res, '/guest.html', true);
    }
    if (p === '/guest.webmanifest') {
      // start_url carries the link so a home-screen icon keeps working (iOS gives web apps their own cookie jar)
      const start = gs ? '/g/' + encodeURIComponent(gs.link.token) : '/';
      res.writeHead(200, { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({
        name: 'Melodic', short_name: 'Melodic', start_url: start, scope: '/', display: 'standalone', background_color: '#0a0a0a', theme_color: '#0a0a0a',
        icons: [{ src: '/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
      }));
    }
    if (GUEST_FILES.has(p)) return serveStatic(req, res, p, true);
    if (!p.startsWith('/api/g/')) return send(res, 404, { error: 'Not found' });
    if (!gs) return send(res, 401, { error: 'Link expired' });
    const { link, key } = gs;

    if (p === '/api/g/ping') return send(res, 200, { now: Date.now() });
    if (p === '/api/g/control') { // a guest listening along with the host presses something: it drives the host's player
      if (!link.listenAlong) return send(res, 403, { error: 'Listening together is off for this link' });
      const meG = guestNow.get(key);
      if (!meG?.following) return send(res, 403, { error: 'Tap Listen along first' });
      if (!controlAllowed(key)) return send(res, 429, { error: 'Slow down a little' });
      const r = rootOf(meG.id);
      const live = rootState(r);
      if (!live) return send(res, 409, { error: 'Nothing is playing on the other side' });
      const mine = guestTrackIds(link);
      // anyone in the group can jump to or take out any song in the shared Up next, even one outside their own link
      const c = readControl(await readBody(req, 50000), (id, action) => mine.has(id) || id === live.trackId || ((action === 'jump' || action === 'remove') && live.upNext.some((x) => x.id === id)));
      if (needs(c) > ((r.host ? nowPlaying?.q : r.g.q) || 0)) {
        const who = r.host ? "The host's" : `${db.guest.links[r.g.linkId]?.label || 'Their'}'s`;
        return send(res, 409, { error: `${who} page needs a refresh for that. Ask them to reload it.` });
      }
      if (!r.host) return send(res, 200, { ok: true, pushed: controlGuest(r.key, r.g, c, guestName(link, key)) });
      const cmd = { ...c, from: guestName(link, key), dev: nowPlaying?.dev || null, seq: ++ctlSeq, at: Date.now() };
      logCtl('owner', cmd);
      for (const cl of sse.owner) sseSend(cl.res, 'control', cmd);
      return send(res, 200, { ok: true, pushed: sse.owner.size });
    }
    if (p === '/api/g/events') { // every page keeps one: live updates, and an instant 'revoked' if the link is turned off
      return sseOpen(req, res, sse.guest, { link, key }, () => sseSend(res, 'live', liveFor(link, key)));
    }
    if (isState) {
      if (!link.listenAlong) return send(res, 200, { ok: false });
      const b = await readBody(req, 2000);
      const prev = guestNow.get(key);
      // the same id for the same device every time, so whoever listens along with them finds them again after a restart
      const id = prev?.id || sha256(link.token + '|' + key).slice(0, 12);
      const device = deviceLabel(req.headers['user-agent']);
      if (b.stop) { guestNow.delete(key); pushOwner(); pushGuests(); return send(res, 200, { ok: true }); }
      if (b.following) {
          const target = b.following === true || b.following === 'host' ? 'host' : String(b.following).slice(0, 20);
        if (target !== 'host') {
          const known = [...guestNow.values()].some((x) => x.id === target);
          // just restarted: they haven't checked back in yet, so keep the place for them
          if (target === id || (!known && Date.now() - STARTED > 90000)) return send(res, 404, { error: 'They stopped playing' });
          const r = known ? rootOf(target) : null;
          if (known && (!r || r.path.has(id) || r.key === key)) return send(res, 409, { error: "They're listening along with you" });
          const st = rootState(r); const t = st && db.tracks[st.trackId];
          if (t) for (const f of ['opus', 'aac']) guestAudio(t, f).catch(() => {});
        }
        const was = prev?.following;
        guestNow.set(key, { id, linkId: link.id, device, following: target, at: Date.now(), seen: Date.now() });
        pushOwner(); if (was !== target) pushGuests();
        return send(res, 200, { ok: true, id });
      }
      const tid = String(b.trackId || '');
      if (!guestTrackIds(link).has(tid) && nowPlaying?.trackId !== tid && !guestGrants.get(link.id)?.has(tid)) return send(res, 404, { error: 'Not found' });
      const mine = guestTrackIds(link), grants = guestGrants.get(link.id);
      const upNext = upNextIds(b.upNext, (x) => mine.has(x) || grants?.has(x));
      guestNow.set(key, { id, linkId: link.id, device, following: false, trackId: tid, position: Math.max(0, Number(b.position) || 0), paused: !!b.paused, at: clientAt(b.at), seen: Date.now(), upNext, q: Math.min(9, Number(b.q) || 0), queued: Math.min(upNext.length, Math.max(0, Math.floor(Number(b.queued) || 0))), ctx: str(b.ctx, 80) });
      pushOwner(); pushGuests();
      return send(res, 200, { ok: true, id });
    }
    if (p === '/api/g/tags') { // {trackId, add: [...], remove: [...]}: they can remove only tags this link added
      if (!link.canTag) return send(res, 403, { error: 'Adding tags is off for this link' });
      if (!guestTagAllowed(link.id)) return send(res, 429, { error: 'Too many changes. Try again in a few minutes.' });
      const b = await readBody(req, 5000);
      const t = db.tracks[String(b.trackId || '')];
      if (!t || !guestTrackIds(link).has(t.id)) return send(res, 404, { error: 'Not found' });
      const book = link.tagsAdded || (link.tagsAdded = {});
      const mine = new Set(book[t.id] || []);
      const tags = new Set(t.tags || []);
      const removed = [], added = [];
      for (const x of normalizeTags(b.remove)) if (mine.has(x)) { tags.delete(x); mine.delete(x); removed.push(x); }
      for (const x of normalizeTags(b.add).slice(0, 10)) if (!tags.has(x) && mine.size < 20) { tags.add(x); mine.add(x); added.push(x); }
      if (added.length || removed.length) {
        t.tags = [...tags];
        if (mine.size) book[t.id] = [...mine]; else delete book[t.id];
        saveDb();
        console.log(`[guest] "${link.label}" tagged "${t.title}"${added.map((x) => ' +#' + x).join('')}${removed.map((x) => ' -#' + x).join('')}`);
      }
      return send(res, 200, { tags: t.tags || [], mine: [...mine] });
    }
    if (p === '/api/g/library') {
      const ids = guestTrackIds(link);
      const playlists = link.scope.type === 'playlist' ? [db.playlists[link.scope.id]] : Object.values(db.playlists);
      return send(res, 200, {
        label: link.label, expiresAt: link.expiresAt, listenAlong: link.listenAlong,
        canTag: !!link.canTag, myTags: link.canTag ? link.tagsAdded || {} : {},
        scope: link.scope.type === 'playlist' ? { type: 'playlist', name: db.playlists[link.scope.id].name } : { type: 'all' },
        tracks: [...ids].map((id) => guestTrack(db.tracks[id])),
        playlists: playlists.map((pl) => ({ id: pl.id, name: pl.name, tags: pl.tags || [], trackIds: pl.trackIds.filter((id) => ids.has(id)) })).filter((pl) => pl.trackIds.length),
      });
    }
    if (p === '/api/g/live') return send(res, 200, liveFor(link, key));
    if ((match = p.match(/^\/api\/g\/tracks\/([\w-]+)\/(stream|cover)$/))) {
      const id = match[1];
      const meG = guestNow.get(key);
      const allowed = guestTrackIds(link).has(id) || (link.listenAlong && (nowPlaying?.trackId === id || guestGrants.get(link.id)?.has(id)
        || (meG?.following && rootState(rootOf(meG.id))?.trackId === id)
        // joining someone: the page asks for their song before the server has heard that it follows them
        || (url.searchParams.get('w') && rootState(rootOf(String(url.searchParams.get('w')).slice(0, 20)))?.trackId === id)));
      if (!allowed) return send(res, 404, { error: 'Not found' });
      const t = getTrack(id);
      if (match[2] === 'stream') {
        const fmt = GUEST_FORMATS[url.searchParams.get('f')] ? url.searchParams.get('f') : 'aac';
        const lite = await guestAudio(t, fmt).catch(() => null);
        if (lite) return streamFile(req, res, lite, GUEST_FORMATS[fmt].mime, 'private, max-age=604800');
        return streamFile(req, res, safeJoin(MUSIC_DIR, t.path), MIME[path.extname(t.path).toLowerCase()] || 'application/octet-stream');
      }
      const file = await ensureCover(t);
      if (!file) return send(res, 404, { error: 'No cover' }, { 'Cache-Control': 'private, max-age=3600' });
      return streamFile(req, res, file, 'image/jpeg', 'private, max-age=604800');
    }
    return send(res, 404, { error: 'Not found' });
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.code, { error: e.message });
    console.error('[guest error]', req.method, p, e);
    if (!res.headersSent) send(res, 500, { error: 'Server error' });
    else res.destroy();
  }
}) : null;
if (guestServer) {
  guestServer.listen(GUEST_PORT, HOST, () => console.log(`[guest] listen-only server on http://${HOST}:${GUEST_PORT}  public=${GUEST_BASE_URL || '(not set)'}`));
  setInterval(() => { pruneGuests(); pruneGuestAudio(); warmGuestAudio(); }, 60 * 60 * 1000).unref();
  setTimeout(warmGuestAudio, 60 * 1000).unref();
}

server.listen(PORT, HOST, () => {
  console.log(`[music] listening on http://${HOST}:${PORT}  music=${MUSIC_DIR}  data=${DATA_DIR}`);
  scan().catch((e) => console.error('[scan]', e));
});
setInterval(() => scan().catch(() => {}), 10 * 60 * 1000).unref();

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { try { flushAll(); } catch {} process.exit(0); });
}
