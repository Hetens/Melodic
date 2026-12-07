# Melodic

A self-hosted music server for your own music files. Run it in Docker on a home computer, open it from any browser,
and share temporary links so friends can listen along with you.

No music is included. Add your own files: music you made, bought, or that's under a license that lets you use it
(for example Creative Commons). The songs in the screenshots are generated test tones with made-up names.

![Library](docs/screenshots/library.png)

| Graph view | Up next | On a phone |
| --- | --- | --- |
| ![Graph](docs/screenshots/graph.png) | ![Queue](docs/screenshots/queue.png) | ![Phone](docs/screenshots/phone.png) |

| Listening along | Guest links | Wrapped |
| --- | --- | --- |
| ![Listen along](docs/screenshots/listen-along.png) | ![Guest links](docs/screenshots/guest-links.png) | ![Wrapped](docs/screenshots/wrapped.png) |

## Features

- **Your files only**: drop audio into the `library/` folder (picked up within 10 minutes, or *Rescan*), or upload
  from any device on the **Add songs** page. MP3, M4A/AAC, FLAC, WAV, OGG and Opus; cover art and tags are read from the files.
- **Organize**: playlists (drag to reorder on desktop; songs in none show under Uncategorized), and Obsidian-style nested tags like
  `genre/hip-hop/trap` (clicking `#genre` includes everything under it). Songs inherit their playlists' tags, and a plain
  tag like `#metal` merges into the one sub-tag ending in the same name (`#genre/metal`). Select mode for bulk changes.
- **Search**: free text, `#tag`, `in:on-repeat` (playlist), combinable (`#mood/chill indie`).
- **Graph view**: songs, tags and playlists as a force-directed graph. Tap a song to play it.
- **Queue**: *Play next* / *Add to queue*; queued songs play right after the current one, then the list carries on.
- **Wrapped**: minutes listened, top songs/artists/tags, listening clock, streaks, per month / year / all time, plus a
  tap-through story. Only seconds that actually played count.
- **Lock-screen controls** (Media Session API) and **Add to Home Screen** support on iPhone and Android.
- **Discord status** (optional): "Listening to …" on your Discord profile, via a small bridge script.
- Zero npm dependencies: Node 22+ built-ins only, plus ffmpeg.

## Quick start

```sh
git clone https://github.com/<you>/Melodic.git
cd Melodic
# put some audio files in ./library (created on first start if missing)
docker compose up -d --build
```

Open http://127.0.0.1:8090. The first start creates a password in `data/initial-password.txt` (or set
`MUSIC_PASSWORD` in `docker-compose.yml`). Change it later in *Settings → Password*.

```sh
docker compose logs -f         # logs
docker compose up -d --build   # update after code changes
```

- `library/`: your music. `data/`: database (tags, playlists), password hash, sessions, cover cache,
  stats. Back up `data/`.
- Without Docker: `cd app && MUSIC_DIR=../library DATA_DIR=../data node server.js` (needs Node 22+ and ffmpeg on PATH).

## Guest links (friends, no password)

*Settings → Guest links*: pick a name, what to share (whole library or one playlist), how long (1 hour to 1 week),
whether you **listen along together**, and whether they can **add tags**. Share the link; **Turn off** ends it instantly.

- Guests can browse, search, play and use the graph. They can't edit or delete anything or see settings.
- **Listen along, every way**: guests can follow you, you can follow them, and guests can follow each other. Chains
  work (Cleo follows Ben who follows Ana: all three hear Ana's music). Anyone in the group can pause, play, skip, seek
  or pick a song for everyone. Groups survive a server restart.
- **Shared queue**: while listening along, everyone sees the same *Up next* and can add songs, jump to one, or remove one.
- **Tags** (if allowed): guests can add tags and remove only the ones their link added.
- Guests stream a compact copy (Opus 64k, or AAC 96k on Apple devices), with an automatic data saver on slow connections.
- Guest links are served by a separate listen-only server on port 8091 (set `GUEST_PORT` and `GUEST_BASE_URL`).
  Password login doesn't exist on that port, so it's the only one you'd expose publicly.

## Reaching it from your phone

Both ports are bound to `127.0.0.1`. A simple private setup is [Tailscale](https://tailscale.com):

```sh
tailscale serve --bg 8090                                  # your app, on your own devices only
tailscale funnel --bg --https=8443 http://127.0.0.1:8091   # guest links, public (optional)
```

Then set `GUEST_BASE_URL` in `docker-compose.yml` to `https://<your-machine>.<your-tailnet>.ts.net:8443`.

## Discord "Listening to …" (optional)

Runs on the same computer as the Discord desktop app (Docker can't reach Discord's local pipe):

1. https://discord.com/developers/applications → New Application → name it what you want shown (e.g. "Music").
2. Copy `discord-bridge/config.example.json` to `config.json` and paste the **Application ID**.
3. `node discord-bridge/bridge.js` (on Windows, `start-bridge-hidden.vbs` runs it without a window).

## Security

- Password is scrypt-hashed in `data/auth.json`; sessions are HttpOnly cookies (180 days); 8 failed logins per 15 min
  per IP locks that IP out for 15 minutes. Changing the password signs out other devices.
- Both ports listen on localhost only by default; expose them through a tunnel such as Tailscale.
