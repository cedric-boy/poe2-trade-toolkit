# Path of Exile 2 trade API — how Appello POE2 Trade Watch talks to it

Everything below was captured from the real trade site in a logged-in Brave
session and from the site's own JavaScript bundles (the **new host** section is
read straight out of the `pathofexile2.com` app chunks, December 2026). It is
the trade site's internal API, not a documented public API. Endpoints, payloads
and rate limits can change on GGG's side at any time.

> **Two hosts.** PoE2 trade moved to **`pathofexile2.com/trade/search/poe2/<league>/<query>`**
> (v0.3.0 "new host"). The legacy `www.pathofexile.com/trade2/search/poe2/…` still
> works with the `/api/trade2/…` API, but **Live Search is disabled on the old
> link** — that is why the WebSocket closes instantly there. The extension
> supports both and picks the API paths from the page URL.

All requests are same-origin from the trade tab, so the normal browser session
cookie (`POESESSID` / Cloudflare clearance) is used. No tokens, cookies or
credentials leave the browser.

## 0. New host — pathofexile2.com (Live Search works here)

URL: `https://pathofexile2.com/trade/search/poe2/<league>/<query blob>`
(`/live` suffix = the site's own live view). API base: `/api/trade/` (relative to
the page origin). `realm` is `poe2` for Path of Exile 2.

### Search

```
POST https://pathofexile2.com/api/trade/search/poe2/{league}
Content-Type: application/json
X-Requested-With: XMLHttpRequest

{"query": <query JSON>, "sort": {"price": "asc"}}
```

`200` → `{"id": "<query blob>", "complexity": N, "result": [<up to 50 ids>], "total": N}`.
Rate-limit headers seen on this route:

```
X-Rate-Limit-Policy: trade-search-request-limit
X-Rate-Limit-Rules: Ip
X-Rate-Limit-Ip:       5:10:60,15:60:300,30:300:1800,600:21600:3600
X-Rate-Limit-Ip-State: <used>:<window>:0,…
Retry-After: <seconds>          (3600 was seen when the 6 h bucket was exceeded)
```

Format `max_hits:window_seconds:penalty_seconds`. So: **5 / 10 s (60 s penalty),
15 / 60 s (300 s penalty), 30 / 300 s (1800 s), 600 / 6 h (3600 s)**.
A logged-in session may additionally carry a `X-Rate-Limit-Account` rule.

### Fetch listing details

```
GET https://pathofexile2.com/api/trade/fetch/{id1,id2,…}?query={searchId}&realm=poe2
```

Same response shape as the old host (`result[].listing{price, account, indexed,
hideout_token, whisper_token, fee, …}` + `item`). Up to 10 ids per call.

### Whisper / Travel to Hideout

```
POST https://pathofexile2.com/api/trade/whisper
Content-Type: application/json
X-Requested-With: XMLHttpRequest

{"token": "<hideout_token or whisper_token>"}
{"token": "<hideout_token>", "continue": "<continue token>"}     (in-demand second step)
```

Responses: `{"success": true}` · `{"continue": "<token>"}` (in demand → send the
second step with the **original** token in `token` and the continue token as a
string in `continue`) · `{"error": {"code": N, "message": "…"}}`
(code 2 = invalid query / "must be online", 8 = unauthorized, 1 = listing gone
on the whisper side) · HTTP 429 with `Retry-After`.

### Live Search WebSocket

```
wss://pathofexile2.com/api/trade/live/poe2/{league}/{searchId}
```

- Auth = the browser session cookies; one socket per search; the search id in
  the path *is* the subscription. No client → server message is needed.
- Server frames (read from the site's `onmessage` handler):
  - `{"auth": …}` — first frame, socket authenticated & now searching.
  - `{"count": <n>, "result": ["<listing id>", …]}` — **new** listings; only new
    ids are pushed (there is no "gone" frame; a removed listing shows up as
    `gone: true` / null in a later `fetch`).
  - `{"debug": …}` — ignored by the site.
- Close codes the site handles: **1013** = *"Rate-limiting is active for your
  account"* → stop (do not retry); **1012** = *"Server is restarting"* → retry
  ~30 s; anything else → retry after `min(10 + 5 × attempt, 60)` s, max 5
  attempts, then give up ("refresh the page"). The extension mirrors this and
  falls back to REST polling whenever the socket is not live.
- Anonymous handshake → **HTTP 401** (confirmed with a plain upgrade request);
  the same 401 is reported in GGG forum thread 4025589 for whole regions on the
  old host — if the new host 401s for you too, Live Search is server-side broken
  and polling is the only option.

## 1. Old host — Search (`www.pathofexile.com/api/trade2/…`)

```
POST https://www.pathofexile.com/api/trade2/search/poe2/{league}
Accept: application/json
Content-Type: application/json
X-Requested-With: XMLHttpRequest

{"query": <query JSON>, "sort": {"price": "asc"}}
```

Response `200`:

```json
{
  "id": "H4sIAAAAAAAA…",
  "complexity": 6,
  "result": ["<64-hex listing id>", "… up to 50 ids …"],
  "total": 10000
}
```

- `id` is a **gzip + base64url** blob of the query JSON itself (deterministic,
  not a random search id).
- `result` holds up to 50 listing ids, sorted by the requested sort.
- Rate-limit headers on this route (`x-rate-limit-policy: trade-search-request-limit`):

| scope | bucket 1 | bucket 2 | bucket 3 | bucket 4 |
|---|---|---|---|---|
| account | 3 / 5 s (penalty 60 s) | | | |
| IP | 8 / 10 s (60 s) | 15 / 60 s (120 s) | 60 / 300 s (1800 s) | 600 / 3 h (3600 s) |

  Header format: `max_hits:period_seconds:penalty_seconds`
  (`x-rate-limit-ip: 8:10:60,15:60:120,60:300:1800,600:10800:3600`),
  state format (`x-rate-limit-ip-state: 1:10:0,3:60:0,…`) is `hits_used:window:…`.

## 2. Fetch listing details

```
GET https://www.pathofexile.com/api/trade2/fetch/{id1,id2,…}?query={search id}
Accept: application/json
X-Requested-With: XMLHttpRequest
```

Response `200`:

```json
{
  "result": [
    {
      "id": "<listing id>",
      "listing": {
        "method": "psapi",
        "indexed": "2026-12-24T14:08:38Z",
        "stash": {"name": "R", "x": 10, "y": 3},
        "price": {"type": "~b/o", "amount": 15, "currency": "chaos"},
        "fee": 22682,
        "account": {"name": "seller#2041", "online": null},
        "hideout_token": "<HS256 JWT>"
      },
      "item": { "name": "…", "typeLine": "…", "baseType": "…", "rarity": "…", "…": "…" }
    }
  ]
}
```

Notes:

- `account.online` is `null` in this response — there is no reliable online flag.
- `listing` has **no `whisper` field**; the whisper text is composed client-side.
- `hideout_token` is a JWT (`{iss: <search id>, exp: <indexed + ~5 min>, d}`) —
  valid for roughly **5 minutes**; fetch and act inside that window.
- Rate-limit headers (`x-rate-limit-policy: trade-fetch-request-limit`):
  account **6 / 4 s** (penalty 10 s), IP 12 / 4 s, 16 / 12 s, 100 / 300 s,
  1000 / 3 h. Up to 10 ids per fetch.

## 3. Travel to Hideout / whisper

```
POST https://www.pathofexile.com/api/trade2/whisper
Content-Type: application/json
X-Requested-With: XMLHttpRequest

{"token": "<hideout_token>"}
```

`hideout_token` comes from instant-buyout ("securable") listings;
in-person listings carry a `whisper_token` instead and use the same route.

Responses:

| Response body | Meaning |
|---|---|
| `{"success": true}` | whisper sent / travel accepted |
| `{"continue": "<token>"}` | listing is **in demand** — a confirmation step |
| `{"error": {"code": 8, "message": "Unauthorized"}}` | HTTP 401 — not logged in |
| `{"error": {"code": N, "message": "…"}}` | GGG's message (e.g. rate limit, account not in game) |

In-demand follow-up (second POST) — the **original** action token stays in
`token`, `continue` carries the continue-token string GGG returned:

```json
{"token": "<hideout_token>", "continue": "<continue token>"}
```

Sending `{"token": "<continue token>", "continue": true}` is rejected with
`{"error": {"code": 2, "message": "Invalid query"}}`. (Code 2 with a
*"must be online"* reason means the character isn't in game / wrong league.)

- **Send exactly one request per click, never retry automatically** — a retry
  can trigger a second trade action.
- `/whisper` has its own rate-limit bucket; respect `Retry-After` / 429.

## 4. Old-host Live-search WebSocket (disabled on the old link)

```
wss://www.pathofexile.com/api/trade2/live/poe2/{league}/{search id}
```

- Disabled on the legacy `pathofexile.com/trade2` link: every attempt closes
  immediately (**1006, zero frames**) and the site UI loops
  `LIVE SEARCH: RECONNECTING…` — while plain REST search keeps working.
  Use `pathofexile2.com` for Live Search (section 0).
- Old-host search rate limits: `x-rate-limit-ip: 8:10:60,15:60:120,60:300:1800,600:10800:3600`
  (IP 15/60 s has a 120 s penalty) and `x-rate-limit-account: 3:5:60`.

## 5. DOM facts (if you want a click-based actuator)

- Each search result row has a **`Travel to Hideout`** button directly (no
  expand needed) next to `Ignore Player`.
- After clicking, the button text changes to **`Teleporting!`**.
- Result rows show the asking price, `FEE`, and `<account>#<n> listed <time> ago`.

## References

- [scalpelpoe/scalpel PR #707](https://github.com/scalpelpoe/scalpel/pull/707) —
  independent write-up of the `/whisper` request shape and the in-demand
  `continue` round-trip.
- GGG's own trade site (`pathofexile.com/trade2`) is the source of the captured
  request/response pairs above.

> This is an unofficial community research note. Path of Exile 2 is a trademark
> of Grinding Gear Games; this project is not affiliated with or endorsed by GGG.
