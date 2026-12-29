# Changelog

## 0.3.0 — 2026-12-27
- **New host support: `pathofexile2.com`** (`/trade/search/poe2/<league>/<blob>`,
  API `/api/trade/…`: search, fetch `…&realm=poe2`, whisper). Legacy
  `pathofexile.com/trade2` + `/api/trade2/…` still work.
- **Live Search WebSocket** on the new host: the extension opens
  `wss://pathofexile2.com/api/trade/live/poe2/<league>/<searchId>` itself when
  armed; frames `{"count": n, "result": [ids]}` → fetch → filters → whisper
  (≈0.3 s measured end-to-end). While live, polling drops to a 45 s safety check.
  Reconnect follows the site's rules (1013 stop, 1012 retry 30 s, else
  10 s + 5 s × attempt up to 60 s, max 5 attempts) and falls back to polling.
- New-host rate limits understood: search IP `5/10 s`, `15/60 s` (300 s penalty),
  `30/300 s`, `600/6 h`; header pacing now reads `x-rate-limit-ip` limits too;
  429 floor raised to 300 s + 10 s cushion, respects big `Retry-After`, cap 2 h.
- Popup: per-tab Live/poll status, old-host hint ("use pathofexile2.com for
  Live Search"), log lines for live connect/blocked/failed.
- e2e test: 14 checks (mock Live Search WS push → whisper, 310 s 429 wait).

## 0.2.2 — 2026-12-27
- **429 back-off**: wait the full GGG search penalty (120 s) + 10 s cushion instead of
  `Retry-After` (often 60 s, which got a second 429 and reset the penalty); escalate
  ×2/×3/×4 (cap 15 min); reset the escalation after 5 clean minutes.
- **Serialized polls**: at least 1.5 s between any two search POSTs, even across
  different searches/tabs, so bursts can't tip the IP bucket over.
- **Popup CSS fix**: checkboxes beside their labels (a `flex-direction` leak put them
  under the text and made the whole label toggle).
- e2e test: 13 checks (adds 130 s penalty wait + serialized-poll gap).

## 0.2.1 — 2026-12-27
- **Fix: in-demand listings.** The second (confirmation) request was sent as
  `{"token": "<continue token>", "continue": true}` and GGG rejected it with
  `error 2: Invalid query`. The trade site sends
  `{"token": "<hideout_token>", "continue": "<continue token>"}` — original token
  stays in `token`, `continue` is the continue-token string. Fixed in
  `content.js` / `background.js`; e2e mock updated to the real contract.

## 0.2.0 — 2026-12-27
- Renamed to **Appello POE2 Trade Watch** (manifest, HUD badge, popup, package name).
- New custom icons (16/48/128) and toolbar action icon.
- Shareable package `appello-poe2-trade-watch-0.2.0.zip` + GitHub release.
- Repo docs: SEO README, `docs/API.md` (trade2 endpoint reference), `INSTALL.txt`.

## 0.1.3 — 2026-12-27
- Packaging: `build-dist` script + `INSTALL.txt` + icons; zip with forward-slash paths.

## 0.1.2 — 2026-12-27
- Sound cues via WebAudio in the offscreen document (`AUDIO_PLAYBACK`):
  teleport chime, error buzz, optional dry-run blip; **Test sound** button.

## 0.1.1 — 2026-12-27
- Rate-limit fixes: one poll per unique search across tabs, 9 searches/min own
  budget (default poll 6 s), header-driven pacing from `x-rate-limit-*` state,
  global pause + escalating back-off on HTTP 429, fixed minute-budget guard stall.
- Popup shows `rate-limited Ns`.

## 0.1.0 — 2026-12-27
- First working release. Poll-first watcher (the site's live-search WebSocket
  was rejected with 1006, so the extension polls `POST /api/trade2/search`
  itself), baseline diff, `GET /api/trade2/fetch`, filter rules (price caps,
  excluded accounts), dry-run / armed modes, `POST /api/trade2/whisper`
  actuation with in-demand `continue` step, customizable cooldown,
  session dedupe, offscreen ticker, HUD badge + popup.
- Tests: 18 filter unit checks, 12-check end-to-end mock-API test.

## 0.0.x — recon builds
- Phase 0 capture extension (MAIN-world WS/fetch/XHR hooks, report page,
  WS failure diagnostics, site bundle scanner) used to confirm the trade2
  search/fetch/whisper contract. Not shipped.
