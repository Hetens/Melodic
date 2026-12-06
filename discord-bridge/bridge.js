'use strict';
// Discord "Listening to …" bridge.
// Runs on the PC next to the Discord desktop app. Polls the music server for what's playing
// (on any device) and sets your Discord Rich Presence over Discord's local IPC pipe.
// No dependencies. Config: discord-bridge/config.json  { "clientId": "...", "server": "http://127.0.0.1:8090" }

const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const cfgPath = path.join(__dirname, 'config.json');
const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || cfg.clientId;
const SERVER = (process.env.MUSIC_SERVER || cfg.server || 'http://127.0.0.1:8090').replace(/\/$/, '');
const TOKEN_FILE = path.resolve(__dirname, cfg.tokenFile || '../data/bridge.json');
const POLL_MS = 5000;

if (!CLIENT_ID || !/^\d{15,22}$/.test(String(CLIENT_ID))) {
  console.error('Missing Discord application ID. Put {"clientId": "<Application ID>"} in discord-bridge/config.json');
  process.exit(1);
}
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

// ---------------------------------------------------------------- IPC transport
function pipePaths() {
  if (process.platform === 'win32') return Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || '/tmp';
  return Array.from({ length: 10 }, (_, i) => path.join(base, `discord-ipc-${i}`));
}
const encode = (op, obj) => {
  const body = Buffer.from(JSON.stringify(obj));
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
};

let sock = null, ready = false, buf = Buffer.alloc(0);
let supportsDisplayType = true;
let lastKey = null;
let lastSent = null;

function tryConnect(paths) {
  return new Promise((resolve) => {
    const p = paths.shift();
    if (!p) return resolve(null);
    const s = net.createConnection(p);
    s.once('connect', () => resolve(s));
    s.once('error', () => { s.destroy(); tryConnect(paths).then(resolve); });
  });
}
async function connect() {
  if (sock) return;
  const s = await tryConnect(pipePaths());
  if (!s) return;
  sock = s; ready = false; buf = Buffer.alloc(0);
  s.on('data', onData);
  s.on('close', () => { if (ready) log('Discord disconnected'); sock = null; ready = false; lastKey = null; });
  s.on('error', () => {});
  s.write(encode(0, { v: 1, client_id: String(CLIENT_ID) }));
}
function onData(chunk) {
  buf = Buffer.concat([buf, chunk]);
  while (buf.length >= 8) {
    const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
    if (buf.length < 8 + len) return;
    const msg = JSON.parse(buf.subarray(8, 8 + len).toString('utf8') || '{}');
    buf = buf.subarray(8 + len);
    if (op === 3) { sock.write(encode(4, msg)); continue; } // ping -> pong
    if (op === 2) { log('Discord closed the connection:', msg.message || msg); sock.destroy(); continue; }
    if (msg.evt === 'READY') { ready = true; lastKey = null; log(`Connected to Discord as ${msg.data?.user?.username || 'user'}`); }
    else if (msg.evt === 'ERROR') {
      log('Discord error:', msg.data?.message || JSON.stringify(msg.data));
      if (supportsDisplayType && lastSent) { supportsDisplayType = false; lastKey = null; } // retry without newer fields
    }
  }
}
function setActivity(activity) {
  if (!sock || !ready) return false;
  lastSent = activity;
  sock.write(encode(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: crypto.randomUUID() }));
  return true;
}

// ---------------------------------------------------------------- presence
const clip = (s, fallback) => {
  s = String(s || '').trim() || fallback;
  if (s.length < 2) s = s + '⠀';
  return s.length > 128 ? s.slice(0, 127) + '…' : s;
};
function buildActivity(p) {
  const a = {
    type: 2, // "Listening to"
    details: clip(p.title, 'Unknown song'),
    state: clip(p.artist ? `by ${p.artist}` : '', 'Unknown artist'),
    timestamps: { start: p.startedAt, ...(p.endsAt ? { end: p.endsAt } : {}) },
  };
  if (supportsDisplayType) a.status_display_type = 2; // member list shows the song title instead of the app name
  const assets = {};
  if (p.image) { assets.large_image = p.image; assets.large_text = clip(p.album || p.title, 'Music'); }
  if (cfg.smallImage) { assets.small_image = cfg.smallImage; assets.small_text = 'Home Music'; }
  if (Object.keys(assets).length) a.assets = assets;
  return a;
}

let token = null;
function readToken() {
  try { token = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8')).token; } catch { token = null; }
}
async function poll() {
  await connect();
  if (!token) readToken();
  if (!token) return log(`No bridge token at ${TOKEN_FILE} — is the music server running?`);
  let p;
  try {
    const r = await fetch(`${SERVER}/api/presence`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) });
    if (r.status === 401) { token = null; return; }
    p = await r.json();
  } catch { p = { playing: false }; }
  if (!ready) return;
  // only push when something meaningful changes (Discord rate-limits presence updates)
  const key = p.playing ? `${p.trackId}|${Math.round(p.startedAt / 3000)}|${supportsDisplayType}` : 'idle';
  if (key === lastKey) return;
  if (setActivity(p.playing ? buildActivity(p) : null)) {
    lastKey = key;
    log(p.playing ? `Listening to ${p.title} — ${p.artist}` : 'Cleared status (nothing playing)');
  }
}

log(`Discord bridge starting (server ${SERVER})`);
poll();
setInterval(poll, POLL_MS);
process.on('SIGINT', () => { try { setActivity(null); } catch {} setTimeout(() => process.exit(0), 200); });
