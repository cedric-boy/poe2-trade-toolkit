<div align="center">

<img src="docs/banner.svg" alt="Appello POE2 Trade Watch — Path of Exile 2 trade auto Travel to Hideout extension for Brave and Chrome" width="100%" />

# Appello POE2 Trade Watch

**Path of Exile 2 trade sniper extension for Brave & Chrome — automatically sends *Travel to Hideout* when a new listing matches your trade2 search, with a sound cue when the teleport fires.**

[![Version](https://img.shields.io/badge/version-0.3.0-2d6cdf?style=flat-square)](CHANGELOG.md)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-1f3a26?style=flat-square)](#)
[![Brave](https://img.shields.io/badge/Brave-supported-fb542b?style=flat-square)](INSTALL.txt)
[![Chrome](https://img.shields.io/badge/Chrome-supported-2d6cdf?style=flat-square)](INSTALL.txt)
[![Stars](https://img.shields.io/github/stars/Darktenebr01/appello-poe2-trade-watch?style=flat-square&color=f0c674)](https://github.com/Darktenebr01/appello-poe2-trade-watch/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/Darktenebr01/appello-poe2-trade-watch?style=flat-square)](https://github.com/Darktenebr01/appello-poe2-trade-watch/commits/main)

[**Download the latest zip**](https://github.com/Darktenebr01/appello-poe2-trade-watch/releases/latest) · [Install](#install) · [How it works](#how-it-works) · [FAQ](#faq)

</div>

---

**Appello POE2 Trade Watch** is a free, open-source **Path of Exile 2 trade helper** (Chrome / Brave extension, Manifest V3) for the official PoE2 trade site at **`pathofexile2.com`** (and the legacy `pathofexile.com/trade2`). You keep using your own search filters (for example **Instant Buyout** / `securable`); the extension watches that search — over the **Live Search WebSocket** (push, ~0.3 s from listing to whisper) or REST polling as fallback — filters each new listing by your own rules (price caps, excluded accounts) and, when armed, fires the site's own **Travel to Hideout** request, so your character is on the way to the seller's hideout before you've touched the mouse. It plays a chime the moment it fires.

Built for **Path of Exile 2** sniping: cheap listings under your price cap, live-search alternatives, and in-demand items (it competes with demand instead of skipping them).

## Features

- **Auto Travel to Hideout** — on a match the extension sends the same whisper request the site's button makes (`POST /api/trade/whisper` on `pathofexile2.com`, `POST /api/trade2/whisper` on the old host). No screen clicking, no UI automation.
- **Live Search WebSocket (the fast path)** — on `pathofexile2.com` the extension opens the site's own Live Search socket itself (`wss://pathofexile2.com/api/trade/live/poe2/<league>/<searchId>`). Frames `{"count": n, "result": [ids]}` are acted on immediately: fetch the new ids, apply your filters, whisper. Measured end-to-end (mock server): **~0.3 s** from push to whisper request — the same channel the sniper bots use.
- **Polling fallback** — if the socket can't connect (rate-limited close 1013, server restart 1012, network, or the old `pathofexile.com/trade2` host where Live Search is disabled), the extension falls back to polling the REST search endpoint with full rate-limit pacing. You always have a working watcher.
- **Per-currency price caps** — chaos / divine / exalted limits, applied to new listings only.
- **Excluded accounts** — skip your own accounts or traders you never want to deal with.
- **In-demand listings handled** — send the `continue` confirmation automatically when GGG answers `{ "continue": "…" }`.
- **Sound cues** — rising three-note chime when a teleport fires, low buzz on error, optional soft blip on dry-run matches. Synthesised in an offscreen document, so it plays even when the trade tab is in the background.
- **Dry-run first** — default mode only logs `WOULD teleport` with item, price and account so you can tune filters before anything touches the game.
- **Customizable cooldown** (default 7 s) between teleports — no hourly cap.
- **Rate-limit aware** — one poll per unique search (even with several tabs open), ≤ 9 searches/min for itself, slows down from `x-rate-limit-*` headers, global back-off on HTTP 429.
- **In-page HUD badge** with an arm checkbox (`Appello POE2 · ARMED · 70 results · LIVE`); full control popup with settings, Live/poll status and a 120-entry activity log.
- **Zero telemetry** — everything stays in your browser's local extension storage.

## Install

### Option A — download the zip (recommended)

1. Download **[`appello-poe2-trade-watch-0.3.0.zip`](https://github.com/Darktenebr01/appello-poe2-trade-watch/releases/latest)** from Releases and unzip it somewhere permanent.
2. Open `brave://extensions` (Brave) or `chrome://extensions` (Chrome).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the unzipped `appello-poe2-trade-watch-0.3.0` folder (the one containing `manifest.json`).
5. Pin the extension from the puzzle-piece menu.

### Option B — from source

```bash
git clone https://github.com/Darktenebr01/appello-poe2-trade-watch.git
cd appello-poe2-trade-watch
# Load unpacked -> <repo>/extension   (skip tools/build-dist unless you want the zip)
```

Full step-by-step instructions (including macOS/Linux notes) are in [`INSTALL.txt`](INSTALL.txt).

## Quick start

1. Open your search on **[pathofexile2.com/trade](https://pathofexile2.com/trade)** (log in there if asked — it is a separate cookie jar from the old host), e.g. **Instant Buyout** / `securable`, and press **Search** once. Keep the tab open — it can stay in the background. The new host is the one with working **Live Search** (the old `pathofexile.com/trade2` host only gets polling).
2. Bottom-right of the trade page: the HUD badge **`Appello POE2 · OFF ☐`**. Tick the checkbox to arm → **`DRY-RUN`**.
3. Open the extension popup:
   - the activity log shows `baseline` first (existing listings are never acted on), then `would-teleport` (item · price · account) or `skip (reason)` for each new listing;
   - tune **price caps**, **excluded accounts**, **cooldown**, **poll interval**;
   - press **Test sound** to hear the teleport chime.
4. When the dry-run log looks right, tick **Auto-teleport** in the popup — the badge turns green **`ARMED`**.
5. Be in game: character in a town or hideout, same account as the browser session, level 25+, not SSF. On a match you'll hear the chime, the log shows `whisper → success`, and the character travels.

> In-demand listing? The log reads `whisper → in-demand (continue token returned)` followed by `whisper-continue → success` — both requests are sent back to back automatically.

## Modes

| Mode | Badge | What happens |
|---|---|---|
| **OFF** | grey `OFF ☐` | arm checkbox unticked — nothing is polled |
| **DRY-RUN** | amber `DRY-RUN` | polls, evaluates filters, logs `would-teleport` — never teleports |
| **ARMED** | green `ARMED` | auto-teleport on — sends `POST /api/trade2/whisper` on a match |

## Settings reference

| Setting | Default | Description |
|---|---|---|
| Watching (arm) | off | Master switch (HUD checkbox or popup checkbox) |
| Auto-teleport | off | Off = dry-run, on = real teleports |
| In-demand: auto `continue` | on | Send the second confirmation request for in-demand listings |
| Sound cue on teleport / error | on | Three-note chime on whisper, buzz on error |
| Sound cue on dry-run match | off | Soft blip on `would-teleport` |
| Cooldown | 7 s | Minimum time between two teleports (customizable, no hourly cap) |
| Poll every | 6 s | Poll interval, min 3 s (the 9/min budget is the effective pace) |
| Price caps | none | chaos / divine / exalted; blank = no cap. Any cap set enables the rule — a listing priced in a currency without a cap is skipped |
| Excluded accounts | none | One per line, `name` or `name#tag` |

## Sound cues

| Event | Sound |
|---|---|
| Teleport fires (`whisper` sent) | rising three-note chime (880 → 1320 → 1760 Hz) |
| Whisper error | low 220 Hz buzz |
| Dry-run match (`would-teleport`) | soft 660 Hz blip (off by default) |

Audio is synthesised with WebAudio in the extension's offscreen document (`AUDIO_PLAYBACK`), so no audio files are needed and it plays while the trade tab is in the background.

## How it works

```
trade2 search tab (logged in)
        │  polls every ~6 s (same-origin fetch, session cookies)
        ▼
POST /api/trade2/search/poe2/{league}  {query, sort:{price:"asc"}}
        │  → { id, result: [up to 50 listing ids], total }
        ▼
diff result ids against the seen-set  ──►  new ids?
        │  yes                               no → next poll
        ▼
GET /api/trade2/fetch/{ids}?query={id}
        │  → listing { price, account, hideout_token, indexed } + item
        ▼
filter rules (price caps · excluded accounts) → first arrival wins
        │
        ├─ dry-run → log "would-teleport" (+ optional blip)
        └─ armed   → 🔔 chime → POST /api/trade2/whisper {"token": hideout_token}
                                   ├─ {"success":true}   → log success, cooldown starts
                                   ├─ {"continue":"…"}   → POST {"token": hideout_token, "continue":"…"}
                                   └─ {"error":{…}}      → log GGG message + buzz
```

- The poll schedule runs from an offscreen ticker (1 s) in the service worker, so it keeps running when the worker sleeps or the tab is hidden.
- **One poll per unique search** — multiple tabs on the same search share one poller (the active tab).
- **Rate budget** — the extension caps itself at 9 search requests per rolling minute (GGG allows 15/60 s per IP — the rest is headroom for your own searches), never fires two search POSTs closer than 1.5 s apart (even across different searches/tabs), reads `x-rate-limit-ip-state` / `x-rate-limit-account-state` from every response and slows down before a window saturates. On HTTP 429 every tab pauses globally for at least the full **120 s** penalty + 10 s cushion (`Retry-After` can be shorter than the real penalty), escalated ×2/×3/×4 on repeat 429s (cap 15 min) and reset after 5 clean minutes.
- The listing's `hideout_token` (a ~5-minute JWT) is used once and never stored or logged.
- **Live path (new host only):** once the tab on `pathofexile2.com` has a baseline, the extension opens `wss://pathofexile2.com/api/trade/live/poe2/<league>/<searchId>` itself (the id is the query blob from the URL). The server sends `{"auth": …}` then `{"count": n, "result": [ids]}` per new listing; each frame goes straight to fetch → filters → whisper. While the socket is live, polling drops to a 45 s safety check. Close codes follow the site's own handling: **1013** = account rate-limited → stop and fall back to polling; **1012** = server restart → retry after 30 s; anything else → retry 10 s + 5 s per attempt (max 60 s, 5 attempts) then polling only.
- Full endpoint reference, payload shapes, Live Search frames and rate-limit buckets: [`docs/API.md`](docs/API.md).

## Rate limits & safety

- GGG limits the API **per account and per IP**. Observed on `pathofexile2.com`: search `5 / 10 s` (60 s penalty), `15 / 60 s` (**300 s** penalty), `30 / 300 s`, `600 / 6 h`; old host: search `3 / 5 s` (account) + `15 / 60 s` / `60 / 300 s` (IP); fetch is a separate bucket. Your manual **Search** button shares the IP budget — that's why the extension leaves headroom and backs off hard after a 429.
- If the popup status shows **`rate-limited Ns`**, wait it out and don't spam the site's Search button: each extra request resets the penalty, and the site's own search fails too while it lasts. A single 429 parks the extension for at least 300 s (+ 10 s cushion, never less than `Retry-After`) before it tries again — retrying earlier just resets the penalty.
- Live Search sockets are limited separately (the site's own UI stops retrying on close 1013 "rate-limiting is active for your account") — the extension opens at most one socket per search, only while armed, and backs off on reconnect. Don't press *Activate Live Search* on the site at the same time.
- One whisper POST per match, **never retried automatically** (a retry could fire a second trade action).
- Cooldown between teleports (default 7 s, customizable) and a seen-set of listing ids (last 800) so the same listing can never trigger twice.

## FAQ

<details>
<summary><b>Is this a Path of Exile 2 trade bot / auto-buyout tool?</b></summary>

No. It sends the trade site's own *Travel to Hideout* request for a listing that already matches the search you created and started watching. It does not place buy orders, accept trades, or move items — you still confirm the trade in game.
</details>

<details>
<summary><b>Live Search: which host, and why did it not work on pathofexile.com/trade2?</b></summary>

PoE2 trade moved to **`pathofexile2.com/trade/search/poe2/<league>/<query>`**; Live Search is disabled on the legacy `pathofexile.com/trade2` link (its WebSocket closes immediately and the page loops *"LIVE SEARCH: RECONNECTING…"* — that is not a network problem on your side). Since v0.3.0 the extension supports both hosts: on `pathofexile2.com` it opens the Live Search WebSocket itself; on the old host it polls. There is also an open GGG bug report where PoE2 Live Search returns 401 for whole regions — if the socket fails there the extension logs it and falls back to polling.
</details>

<details>
<summary><b>Does it work for in-demand listings?</b></summary>

Yes. When GGG replies `{"continue": "<token>"}` the extension immediately sends the follow-up `{"token": "<hideout_token>", "continue": "<continue token>"}` (the same two-step the site button does — the original token stays in `token`), so you compete for in-demand items instead of skipping them. You can turn the auto-continue off in the popup.
</details>

<details>
<summary><b>What do I need for a teleport to actually work?</b></summary>

Game client open, character in a town or hideout, the same account logged into the site in that browser, character level 25+, not SSF, and an instant-buyout listing (those have a *Travel to Hideout* button / `hideout_token`).
</details>

<details>
<summary><b>Which browsers are supported?</b></summary>

Brave and Chrome (any Chromium with Manifest V3 and `offscreen` support — Chrome 116+). The zip installs with *Load unpacked* in both: `brave://extensions` / `chrome://extensions`.
</details>

<details>
<summary><b>Why is there no .crx one-click installer?</b></summary>

Chrome and Brave block off-store `.crx` installs on Windows/macOS. A zip + *Load unpacked* is the supported way; the extension is unsigned and open source so you can read every line.
</details>

<details>
<summary><b>Is my data private?</b></summary>

Yes — nothing leaves your browser. Settings, the activity log and seen listing ids live in `chrome.storage.local`; the session cookies are only used by same-origin requests from the trade page itself; tokens are neither stored nor logged. No analytics, no remote server.
</details>

<details>
<summary><b>What happens when a listing is the wrong one or the teleport fails?</b></summary>

Read the popup log: `skip (reason)` shows which rule filtered a listing, `whisper → error N: message` shows GGG's reason (e.g. not logged in = error 8 / 401 → `not-logged-in`), and `whisper` failures play the low buzz. Dry-run mode exists exactly so you can verify the filters first.
</details>

## Privacy

- No network requests except to `pathofexile.com` (same-origin from your trade2 tab).
- No analytics, no crash reporting, no external servers, no accounts.
- Permissions requested: `storage` (settings/log/state), `offscreen` (1 s ticker + sound output), `scripting` (re-inject the content script into a tab that was open before install), host access to `https://www.pathofexile.com/*`.

## Project layout

```
extension/            the unpacked extension (this is what you load)
  manifest.json
  background.js       service worker: poll schedule, filters, whisper, log
  content.js          query decode, same-origin API calls, HUD badge
  offscreen.js        ticker + WebAudio sound cues
  popup.*             settings & activity log
  lib/filter.js       pure filter rules
  icons/              generated PNG icons
docs/API.md           trade2 endpoints, payloads, rate limits (research notes)
docs/banner.svg       README hero image
tests/filter.test.mjs 18 filter unit checks on captured listings
tests/e2e.test.mjs    full mock-API end-to-end test (real extension in Chrome)
tools/build-dist.mjs  builds dist/appello-poe2-trade-watch-<version>.zip
tools/make-icons.mjs  regenerates icons
tools/chrome-path.mjs locates a Chromium/Chrome binary for the e2e test
INSTALL.txt           what friends get inside the zip
CHANGELOG.md
```

## Development

Requires Node 20+; the e2e test also needs `puppeteer-core`, `ws` and a Chromium binary (Chrome for Testing, Chromium or Brave — set `CHROME_PATH` if it isn't auto-detected; branded Chrome ignores `--load-extension`).

```bash
npm install
npm run test:filter     # unit checks for the filter rules (no browser needed)
npm run test:e2e        # mock trade2 API + real extension in Chromium
npm run build           # dist/appello-poe2-trade-watch-<version>.zip
```

The e2e test runs the real extension against a local mock of both API shapes (old `/api/trade2/…` and new `/api/trade/…`) plus a mock Live Search WebSocket, and asserts: baseline → dry-run `would-teleport` → price-cap skip → in-demand whisper (`{token}` then `{token, continue: <continue token>}`) → cooldown skip → two-tab dedupe → 1.5 s serialized polls across different searches → new-host baseline + WebSocket push → whisper (~0.3 s) → 310 s global 429 back-off → sound cue broadcast (**14 checks**).

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) — latest: **v0.3.0** (Live Search WebSocket on pathofexile2.com + new-host API, polling fallback, 300 s 429 floor).

## Disclaimer

Unofficial community tool. **Not affiliated with or endorsed by Grinding Gear Games.** Path of Exile 2 is a trademark of GGG. Automating trade actions is a grey area under GGG's rules — use at your own risk, keep the cooldown reasonable, and don't run multi-account setups. The trade2 API is undocumented and may change at any time.

## Credits

- [scalpelpoe/scalpel PR #707](https://github.com/scalpelpoe/scalpel/pull/707) — public write-up of the `/api/trade2/whisper` request shape and the in-demand `continue` round-trip used as a reference while verifying the captured traffic.
- Thanks to the Path of Exile 2 trade community.

---

<sub>Keywords: Path of Exile 2 trade, PoE2 trade helper, auto Travel to Hideout, trade2 sniper, instant buyout, live search alternative, Chrome extension, Brave extension, Manifest V3, poe2 trade2 API, whisper, hideout token, in demand listings.</sub>
