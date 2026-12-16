# DavidXTech Download API

A high-performance media download and AI API playground supporting 64+ endpoints across YouTube, social platforms, music services, and AI tools.

## Architecture

- **Runtime**: Node.js / Express (`index.js`)
- **Frontend**: Vanilla JS + CSS (no framework) in `public/`
- **Proxy**: `/proxy` endpoint to bypass CDN restrictions (e.g. fastcarrycdn.online)

## Frontend Structure

| File | Purpose |
|------|---------|
| `public/index.html` | Shell — 3-column layout (sidebar / request pane / terminal) |
| `public/css/styles.css` | All styles — dark theme, terminal aesthetic |
| `public/js/endpoints.js` | CATEGORIES array — all endpoint definitions |
| `public/js/app.js` | All UI logic — sidebar render, request building, response display |
| `public/config.js` | Runtime config (API key injection) |

## Layout

```
┌─ Sidebar (248px) ─┬─ Request Pane (380px) ─┬─ Terminal (1fr) ─┐
│ Search filter     │ URL bar (GET + path)    │ macOS window     │
│ Category accordion│ Input parameters        │ JSON response    │
│ 64 endpoints      │ Send button             │ Syntax highlight │
│                   │ Code examples (toggle)  │                  │
└───────────────────┴─────────────────────────┴──────────────────┘
```

Everything fits in the viewport — no full-page scroll needed.

## Services / Controllers

| Path prefix | Service file |
|-------------|-------------|
| `/api/ai/perplexity` | `services/perplexityService.js` — WebSocket to Perplexity socket.io, bypasses Cloudflare via direct WS upgrade; returns AI answer + web sources |
| `/api/savetube/*` | `services/saveTubeService.js` |
| `/api/newyt/*`    | `services/ssyoutubeService.js` + `controllers/ssyoutubeController.js` |
| `/proxy`          | Inline in `index.js` — proxies CDN URLs that block browsers |

## Key Implementation Notes

- **MongoDB (API key store)**: All API keys, usage counters, and playground limits are stored in MongoDB (`davidxtech-download-api` database, `apiKeys` + `config` collections). URI in `MONGO_URI` env var. `lib/db.js` connects at startup; `lib/keyStore.js` exposes async CRUD; `middleware/apiKeyAuth.js` is fully async. Playground daily usage is persisted in the `config` collection under `_id: 'playground'` so it survives restarts. No JSON files used.
- **SaveTube**: AES-128-CBC encrypted info endpoint; 10-min server cache by video ID; returns all MP4 qualities in parallel. Do NOT verify CDN URLs server-side (caches 404s).
- **ssyoutube (newyt)**: Base URL `https://ssyou.online`; nonce pattern `"nonce":"([^"]+)"`; audio CDN (`fastcarrycdn.online`) requires `python-requests/2.31.0` UA.
- **Proxy special cases**: `fastcarrycdn.online` → `python-requests/2.31.0` UA; `googlevideo.com` → YT Referer + Range passthrough; `cnvmp3.online` → Origin/Referer.
- **Response format**: All controllers return `{ success: true, creator: "DavidXTech", data }`.

## Running

```bash
npm start    # starts Express on port 5000
```

## Cobalt backend (optional)

Set `COBALT_URL` to a self-hosted Cobalt instance base URL and
`COBALT_API_KEY` to its API key. TikTok, Instagram, Twitter/X, Reddit,
Vimeo, Dailymotion, SoundCloud, Snapchat, Facebook, Pinterest, Tumblr and
Bluesky download endpoints then try Cobalt first and fall back to their
original upstream on failure. Leave `COBALT_URL` unset to disable.
