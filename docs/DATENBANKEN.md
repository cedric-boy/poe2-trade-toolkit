# Gefundene Datenbanken und Speicher (je Repo)

Übersicht der Speicherorte, Schemas und Beispiele im Quellcode (Stand 2026-12-29).

| Projekt | Speicherart | Ort / Datei | Schema / Struktur | Belegt in |
| --- | --- | --- | --- | --- |
| Appello | `chrome.storage.local` (JSON-Objekte) | Browserprofil (Erweiterung) | 3 Keys: `settings_v1`, `watch_v1`, `log_v1` | `extension/background.js:10-12` |
| merlin293 | JSON-Datei + Logdatei (laut README) | `poe_bot_data.json`, `error.log` neben EXE | URLs, POESESSIDs, Tags, Farben, Klickzahlen, Intervalle (kein Schema im Repo) | `README.md` (Persistence/Log-Viewer) |
| MrW Overlay | JSON-Dateien + DPAPI-Blob | DataDir (`os.UserConfigDir()`), z. B. `config.json`, `profiles.json`, `overlay_searches.json`, `live_searches.json`, `data/trade_history.json`, `data/pathofexile.session` | siehe unten | `internal/app/service.go:242-252`, `internal/session/session.go:34`, `internal/overlay/searches.go` |
| scalpel-deals | Host-Plugin-Storage (`ctx.storage`, Key-Value) | Scalpel-Host | Keys `settings`, `watches`, `alerts`, `history` | `src/types.ts:69-74`, `src/persist.ts:16-61` |
| Eryzil | **SQLite** | `poe2_trade_sniper.db` im Projektordner | Tabellen `profiles`, `listings`, `settings` + JSON-Import/Export | `poe2_trade_sniper/database.py:13,43-76`, `samples/sample_watch_profiles.json` |
| henrypan16 | JSON-Datei | `%LOCALAPPDATA%\POE Live Monitor\data.json` bzw. `POELM_DATA_DIR` | `AppData {Searches, Volume, Muted, BringToFront, SoundFile}` | `Store.cs:8-29` |
| Jaymes | `chrome.storage.local` | Browserprofil | nur `enabled: boolean` | `background.js:4-8`, `content.js:4` |

## 1. Appello – `chrome.storage.local`

Keys (`extension/background.js:10-12`):

- `settings_v1` – Settings-Objekt, Defaults (`background.js:14-25`):
  `enabled`, `autoTeleport` (false = Dry-Run), `cooldownMs: 7000`, `pollMs: 6000`,
  `autoContinue: true`, `sound`, `soundDryRun`, `liveSearch: true`,
  `rules: { maxPrice: {}, excludeAccounts: [] }`.
- `watch_v1` – Zustand je Tab (`newTabState`, `background.js:145-157`):
  `href`, `sessionKey`, `searchId`, `total`, `baselineDone`, `seen: []`,
  `nextPollAt`, `pausedUntil`, `failures`, `lastPollAt`, dazu
  `wsStatus`, `wsSearchId`, `wsAttempts`, `wsNextConnectAt`, `wsNote`;
  global `lastTeleportAt`, `searchStamps[]`, `penaltyUntil`, `backoffUntil`,
  `consecutive429`, `last429At`, `lastSearchAt` (`background.js:47-60`).
- `log_v1` – Log-Array, max. 120 Einträge (`MAX_LOG`, `background.js:27,64-73`).

Beispiele: `seen` wird auf die letzten 800 IDs begrenzt (`background.js:324,378,387`);
Log-Einträge z. B. `{kind:"whisper", status, result, ...}` (`background.js:235`),
`{kind:"skip", reason}` (`background.js:294`). Kein SQLite.

## 2. merlin293 – `poe_bot_data.json` + `error.log`

Nur README-Angaben (kein Quellcode im Repo): Persistenz von URLs, POESESSIDs,
Tags, Farben, Klickzahlen und Intervall-Einstellungen in `poe_bot_data.json`
neben der EXE; Log in `error.log`. Import/Export als JSON. Schema nicht belegt;
POESESSIDs liegen im Klartext in der lokalen Datei (nicht im Repo).

## 3. MrW Overlay – JSON-Dateien + DPAPI-Session

DataDir: `os.UserConfigDir()` basiert (`internal/app/bootstrap.go:39-51`).
Gefundene Dateien/Pfade:

| Datei (relativ zu DataDir) | Inhalt | Beleg |
| --- | --- | --- |
| `config.json` | Lootfilter-Konfiguration (`filter.Config`) | `internal/app/service.go:242`, `internal/filter/config.go` |
| `overlay.json` | Overlay-Einstellungen | `internal/app/service.go:242` |
| `ui_themes.json` | UI-Themes | `internal/app/service.go:245` |
| `overlay_searches.json` | Gespeicherte Suchen + Ordner (`SearchLibrary`) | `internal/app/service.go:251`, `internal/overlay/searches.go:22-52` |
| `live_searches.json` | IDs der gemerkten Live-Suchen | `internal/app/live_service.go:185-211` |
| `profiles.json` | Filter-Profile (`{version, active, profiles[]}`) | `internal/engine/profiles.go:53-59` |
| `prices.json`, `leagues.json` | Preis-Snapshot / Ligen | `internal/engine/engine.go:175,236` |
| `exceptional_scan.json` | Scan-Zustand | `internal/engine/engine.go:502` |
| `trade_items.json`, `trade_static.json` | Trade-Basis-/Statik-Caches | `internal/engine/engine.go:664,676` |
| `data/trade_history.json` | Handelshistorie | `internal/tradehistory/store.go:39` |
| `data/expedition_history.json` | Expeditions-Historie | `internal/expeditionhistory/store.go:55` |
| `data/loot_log.json` | Loot-Log | `internal/lootlog/lootlog.go:168` |
| `data/speedrun.json` | Speedrun-Buch | `internal/speedrun/store.go:32` |
| `data/stash_scans.json` | Stash-Scans | `internal/stashlog/stashlog.go:68` |
| `data/pathofexile.session` | POESESSID, DPAPI-verschlüsselt | `internal/session/session.go:34`, `internal/session/dpapi_windows.go` |
| `update-state.json` | Update-Status | `internal/appupdate/update.go:417` |

Schema-Auszug `overlay_searches.json` (`internal/overlay/searches.go:17-52`):
`{version, folders:[{id,name}], searches:[{id,name,folder,query:EvaluateRequest,createdAt}]}`,
max. 100 Suchen / 20 Ordner; `query` ist `trade.EvaluateRequest`
(`internal/trade/evaluate.go:42-53`: `league, name, baseType, rarity, status,
stats[], groups[], filters[], sort, sortDir, lang`).

`config.json` (Lootfilter) enthält u. a. `min_value`, `min_value_unit`,
`threshold_off`, `filter_mode`, `item_groups[]`, `whitelist[]` usw.
(`internal/filter/config.go:127-161`).

Hinweis: `go.mod:13` deklariert `modernc.org/sqlite v1.60.1`; im Go-Code unter
`internal/` wurde keine SQLite-Nutzung gefunden (nur JSON; ggf. Altlast/indirekte
Abhängigkeit). Kein `.db` in den Suchergebnissen.

## 4. scalpel-deals – Host-Plugin-Storage

`ctx.storage` (Scalpel-Plugin-SDK) mit 4 Keys (`src/types.ts:69-74`,
`src/persist.ts:18-21`):

| Key | Typ | Inhalt |
| --- | --- | --- |
| `settings` | `MonitorSettings` | `monitoring`, `minIntervalMs`, `desktopNotifications`, `lastError`, `lastTickAt`, `backoffUntil` (`types.ts:22-29`) |
| `watches` | `Watch[]` | `id`, `enabled`, `name`, `baseType`, `itemClass`, `itemName`, `rarity`, `mods:[{text,weight,required}]`, `minPriceDivine`, `maxPriceDivine`, `flagMultiplier`, `percentile`, `madK`, `minSamples`, `listedTime`, `notifyCooldownMs` (`types.ts:3-22`) |
| `alerts` | `Alert[]` | max. 80 (`persist.ts:12`); Felder: `id`, `watchId`, `watchName`, `listingId`, `itemName`, `baseType`, `priceLabel`, `priceDivine`, `vsMedian`, `reasons[]`, `scoreLabel`, `account`, `online`, `tradeUrl`, `whisper?`, `at` (`types.ts:32-48`) |
| `history` | `Record<watchId, WatchHistory>` | `prices[]` (Cap 200), `seenIds[]` (Cap 400), `lastNotifyAt`, `lastScanAt`, `lastError?` (`types.ts:50-56`, `persist.ts:12-14,52-59`) |

Zusätzlich interner Lease-Key `poll-lease` (`{owner, until}`, 20 s,
`src/monitor.ts:11-23`). Kein SQLite.

## 5. Eryzil – SQLite `poe2_trade_sniper.db`

Pfad: `Path(__file__).resolve().parent.parent / "poe2_trade_sniper.db"`
(`poe2_trade_sniper/database.py:13`). Schema (`database.py:43-76`):

```sql
CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    league TEXT NOT NULL DEFAULT 'Runes of Aldur',
    search_url TEXT NOT NULL DEFAULT '',
    max_price REAL NOT NULL CHECK (max_price >= 0),
    currency TEXT NOT NULL,
    refresh_seconds INTEGER NOT NULL CHECK (refresh_seconds >= 60),
    enabled INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '',
    last_checked_at TEXT,
    next_check_at TEXT,
    last_error TEXT
);

CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    profile_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    price_amount REAL NOT NULL,
    price_currency TEXT NOT NULL,
    whisper TEXT,
    listing_url TEXT,
    account_name TEXT,
    seen INTEGER NOT NULL DEFAULT 0,
    first_seen_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
```

- Dedupe: `INSERT OR IGNORE INTO listings ...` mit Trade-Listing-ID als PK
  (`remember_listing`, `database.py:210-226`) → Rückgabe `True` nur bei neuem
  Listing.
- `seen`-Logik: `listings(..., unseen_only)`, `unseen_listing_count`,
  `mark_all_seen`, `clear_listings` (`database.py:229-267`).
- Migrationen: `notes`/`tags`/`seen` nachgerüstet via `PRAGMA table_info`
  (`database.py:28-31,79-84`); Duplikat-Bereinigung (`:94-100`).
- Beispielprofil-JSON (`samples/sample_watch_profiles.json`): Version `1.0.0`,
  `profiles[]` mit `name`, `league`, `search_url`, `max_price`, `currency`,
  `refresh_seconds`, `enabled`, `notes`, `tags`.
- Import/Export in `app.py` (`export_profiles_json`/`validate_imported_profile`,
  `app.py:423-480`).

## 6. henrypan16 – `data.json`

`Store.cs` (`Store.cs:26-56`): Verzeichnis `POELM_DATA_DIR` oder
`%LOCALAPPDATA%\POE Live Monitor`; Datei `data.json`; atomarer Write über
`data.json.tmp` + `File.Move(..., true)`; bei ungültigem JSON Backup
`data.json.bad`. Struktur (`Store.cs:6-20`):

```json
{
  "searches": [{ "name": "...", "url": "https://pathofexile2.com/trade/search/poe2/.../live" }],
  "volume": 0.8,
  "muted": false,
  "bringToFront": false,
  "soundFile": null
}
```

Zusätzlich WebView2-Benutzerprofil in `Store.Dir/WebView2`
(`SearchTile.xaml.cs` SharedEnvironment), das Login/Session der Trade-Seite
enthält (nicht im Repo). Kein SQLite.

## 7. Jaymes – `chrome.storage.local`

Nur `enabled` (bool), gesetzt/gelesen in `background.js:4-8,13-16,21-27` und
`content.js:4`. Keine Historie, kein Seen-Set, keine DB.
