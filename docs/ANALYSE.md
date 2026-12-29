# Analyse je Projekt

Stand: 2026-12-29, Quellcode der 7 geklonten Repos gelesen (Commits siehe
[PROVENANCE.md](PROVENANCE.md)). Angaben ohne Quellcode-Bezug stammen aus den
READMEs (entsprechend markiert).

## 1. Appello POE2 Trade Watch (`projects/appello-poe2-trade-watch`)

- **Sprache/Lizenz:** JavaScript/HTML/CSS, Chrome/Brave-Erweiterung Manifest V3
  (`extension/manifest.json`, Version 0.3.0; `package.json` Version 0.2.0).
  **Keine LICENSE-Datei.** 25 Dateien, ~1.600 Zeilen Kern-Code + Tests.
- **Architektur:** MV3 Service Worker `extension/background.js` (709 Zeilen),
  Content Script `extension/content.js` (320 Zeilen), Popup, Offscreen-Ticker
  für Sound/Wake, `extension/lib/filter.js` (68 Zeilen). Der Service Worker
  pollt den Trade-Tab über same-origin `fetch` des Content Scripts
  (`content.js:67` `doPoll`, `:88` `doFetch`), inklusive Session-Cookies
  (`credentials: "include"`, `content.js` ~67-120). Query wird aus der URL
  gzip+base64url-dekodiert (`content.js:13` `gunzipB64Url`, `:42`). Unterstützt
  alten Host `www.pathofexile.com/trade2` und neuen Host `pathofexile2.com/trade`
  (`isTradeSearchUrl`/`isNewTradeUrl`, `background.js` ~140).
- **Live-Search:** eigener WebSocket `wss://…/api/trade/live/poe2/<league>/<searchId>`
  (`content.js:135` `wsUrl`, `:156` `startWs`), nur auf dem neuen Host;
  Frames `{"auth":…}`, `{"count":n,"result":[ids]}`; Close-Codes 1013
  (Account-Rate-Limit → kein Retry, Polling) und 1012 (Server-Restart → ~30 s),
  sonst Backoff `min(10+5×attempt,60)` s (`content.js:130-131`,
  `background.js` WS_EVENT-Abschnitt ab ca. 603). Neue IDs werden per
  `handleLiveIds` sofort verarbeitet (`background.js:316-326`); parallele
  Verarbeitung wird über `withProcessLock` serialisiert (ab ~272).
- **Whisper/Travel:** `content.js:105` `doWhisper` → `POST /api/trade/whisper`
  mit `{"token": hideout_token|whisper_token}`; bei In-Demand antwortet GGG mit
  `continue`, zweiter Request `{"token": original, "continue": continueToken}`
  (`background.js:227-260`, Default `autoContinue: true`, `background.js:19`).
  Dry-Run (`autoTeleport:false`) loggt nur „would-teleport“; Cooldown Standard
  7000 ms (`background.js:17`, Prüfung `:303-308`); pro Zyklus eine Aktion
  (`background.js:306,310`). Sound/Log/Notifizierung.
- **Rate-Limits:** Header-gesteuertes Pacing (`parseRateWindows`
  `background.js:165`, `paceFromRateHeaders` `:177-200`); 429 → globaler
  Penalty mit Floor 300 s + 10 s Puffer, Eskalation ×1…×4, max. 7200 s
  (`background.js:206-215`); max. 9 Search-POSTs/Minute (`MAX_SEARCH_PER_MIN`
  `background.js:26`, Prüfung `:500-510`). Doku der Endpunkte und Buckets in
  `docs/API.md` (Search 5/10 s, 15/60 s, 30/300 s, 600/6 h; Fetch eigener Bucket).
- **Filter:** nur Preisdeckel je Währung + Account-Ausschluss (siehe FILTER.md);
  Item-/Mod-Filter stecken in der Such-Query der Seite.
- **Tests:** `tests/filter.test.mjs`, `tests/e2e.test.mjs` (Mock-API/WS,
  `package.json` devDependencies `puppeteer-core`, `ws`).

## 2. merlin293 / PoE2 Live-Search-Sniper (`projects/merlin293-poe2-live-search-sniper`)

- **Sprache/Lizenz:** Im Repo **kein Quellcode**, nur `README.md` und
  `screenshots/screenshot_main.png` (2 Dateien). Sprache nicht angegeben
  (Release ist Windows-x64-EXE). **Keine LICENSE-Datei.**
- **Architektur (nur README, unbelegt):** „PoE Auto Whisper Bot v2.4“,
  überwacht bis zu 20 Trade-Such-URLs in eingebetteten/verkleinerten
  Browseransichten und klickt automatisch den ersten „Whisper“/„Direct
  Whisper“-Button. Multi-Account-POESESSIDs mit Validator, URL-Tags/Farben,
  Import/Export, Log-Viewer, Tray/Sound.
- **Live-Search/Whisper:** laut README Webseiten-Automation (Klick), kein
  eigener API-/WS-Client belegt.
- **Rate-Limits:** dynamische Erkennung über GGG-Header („Reservoir-System“),
  konfigurierbares Mindest-Click-Intervall (empfohlen Check ≥ 15.000 ms,
  Min-Click ≥ 3.000 ms). Kein Quellcode → Details unbekannt.
- **Filter:** URL-Liste ein-/ausschalten, Tag-Filter, Sortierung; kein Preis-/
  Mod-Filter dokumentiert.
- **Speicher:** laut README `poe_bot_data.json` (URLs, POESESSIDs, Tags, Farben,
  Klickzahlen, Intervalle) und `error.log` neben der EXE; Schema nicht belegt.

## 3. MrW Overlay PoE2 (`projects/mrw-overlay-poe2`)

- **Sprache/Lizenz:** Go 1.26 + Wails v3 + Frontend (Svelte/TS), Browser-
  Extension (Chrome/Edge/Firefox) in `browser-extension/`. 1019 Dateien,
  390 `.go`, 104 `.ts`, 56 `.svelte`. **MIT** (`LICENSE`) mit Ausnahmen in
  `NOTICE` (GGG-Sounds, poe2db-Craft-Daten, Campaign-Daten).
- **Architektur:** Go-Backend mit Modulen unter `internal/` (u. a. `trade`,
  `overlay`, `filter`, `engine`, `session`, `prices`, `lootlog`, `speedrun`,
  `expeditionhistory`, `tradehistory`); Frontend unter `frontend/`.
  Trade-Client `internal/trade/client.go` (`apiBase = https://www.pathofexile.com/api/trade2`)
  mit drei Limitern (Search, Fetch, History) und optionaler Session (POESESSID).
- **Live-Search:** `internal/trade/live.go`: eigener WebSocket-Client
  (`github.com/coder/websocket`), Basis `wss://www.pathofexile.com/api/trade2/live/poe2/`,
  max. 20 Live-Suchen (`MaxLiveSearches`, `live.go:27`), behält 50 neueste
  Listings (`liveKeep`, `:29`), `seen`-Map gegen Doppelte (`live.go:90,520`),
  Reconnect-Backoff 5/15/30/60 s (Default in `NewLiveManager`), 429-Behandlung,
  `ErrLiveAuth` bei `auth:false` (`live.go:34`), Read-Limit 1 MiB (`live.go:560`).
  Gestartete Suchen werden in `live_searches.json` gemerkt und beim Start
  wiederhergestellt (`internal/app/live_service.go:185-192`).
- **Whisper/Travel:** `internal/trade/hideout.go:24` `TravelToHideout`:
  `POST {apiBase}/whisper` mit `{"token": …}`; bei Ablehnung Retry nach
  500–1000 ms mit `{"token": …, "continue": true}` (Bool, `hideout.go:34`),
  Token-Validierung per Regex/Länge (`hideout.go` ~16-17, 31-33). Braucht
  Session (`ErrNotSignedIn`). Direct Whisper in `internal/overlay/whispers.go`.
- **Session:** `internal/session/session.go` speichert POESESSID unter
  `data/pathofexile.session` (`session.go:34`), verschlüsselt mit Windows-DPAPI
  (`internal/session/dpapi_windows.go`, `CryptProtectData` mit Entropy);
  Browser-Bridge `internal/app/browserlink.go` bzw. `browser-extension/`.
- **Rate-Limits:** `internal/trade/ratelimit.go`: `Limiter` mit Budget-Anteil
  (0…1) der IP-/Account-Quota, Server-Header `X-Rate-Limit-*`,
  Seed-Regeln `SearchSeedRules = "5:10:60,15:60:300,30:300:1800,600:21600:3600"`
  und `FetchSeedRules = "12:4:10,16:12:300,50:300:300,1000:21600:1800"`
  (`ratelimit.go:382-383`); gleichmäßiges Pacing bzw. Bursts für interaktive
  Clients (`SetEvenPacing`).
- **Filter:** Markt-/Trade-Suche über `trade.EvaluateRequest`
  (`internal/trade/evaluate.go:42-53`: Name, BaseType, Rarity, Status, Stats,
  Stat-Gruppen, Filters mit Group/ID/Min/Max/Option/Input, Sort, SortDir, Lang);
  gespeicherte Suchen in `internal/overlay/searches.go` (max. 100 Suchen,
  20 Ordner, `searches.go:18-19`, `SavedSearch` `:22-28`). Lootfilter-Konfiguration
  `internal/filter/config.go`: `MinValue`/`MinValueUnit` (exalted/chaos/divine),
  `ThresholdOff`, `FilterMode` hide/dim/show_only, `IncludeGear`, Tiers,
  `QualityThreshold`, `Whitelist`, bis 12 `ItemGroups` (show/hide/value mit
  eigenem Schwellwert, `config.go:24-39,100,127-161`), `HiddenItems`,
  `HideExalt`/`HideGold`, Styles/Sounds.
- **Speicher:** JSON-Dateien im DataDir (Default `os.UserConfigDir()`,
  `internal/app/bootstrap.go:39`): u. a. `config.json`, `overlay.json`,
  `ui_themes.json`, `overlay_searches.json` (`internal/app/service.go:242-252`),
  `live_searches.json`, `profiles.json` (`engine/profiles.go:59`),
  `prices.json`/`leagues.json` (`engine/engine.go:175,236`),
  `data/trade_history.json`, `data/expedition_history.json`,
  `data/loot_log.json`, `data/speedrun.json`, `data/stash_scans.json`,
  `pathofexile.session` (DPAPI). `go.mod:13` nennt `modernc.org/sqlite`, im
  Go-Code (`internal/`) wurde aber keine SQLite-Nutzung gefunden (Stand Commit).
- **Umfang:** umfangreiche Go-Tests (`*_test.go`) inkl. `trade/live_test.go`,
  `trade/livesearch_test.go`, `trade/hideout_test.go`, `trade/ratelimit`-Logik.

## 4. scalpel-deals (`projects/scalpel-deals`)

- **Sprache/Lizenz:** TypeScript/React (Vite), Plugin für Scalpel
  (`manifest.json`: `scalpelMinVersion >=0.9.16-rc1`, `poeVersions [2]`).
  23 Dateien, ~1.430 Zeilen. **MIT** (`LICENSE`; Host Scalpel selbst AGPL-3.0
  laut Recherche – nicht Teil dieses Repos).
- **Architektur:** `src/index.tsx` bindet `attachMonitor` ein; `src/monitor.ts`
  pollt über den Scalpel-Host (`src/host-trade.ts`: `scanListings`/`priceCheck`,
  `getAuth`, `login`) und nutzt `ctx.storage` des Hosts. Lease
  (`poll-lease`, 20 s) verhindert parallele Scanner (`monitor.ts:11-23`).
  Default-Intervall `minIntervalMs: 60_000` (`types.ts:104-108`),
  Backoff bei 429 bis 5 min (`monitor.ts:201-205`), Alarm-Feed max. 80
  (`FEED_CAP`, `monitor.ts:15`).
- **Live-Search/Whisper/Travel:** **kein** eigener Live-Socket, **kein**
  Whisper/Travel; nur Alarm + Link (`tradeUrl`), optional `whisper`-Feld aus
  dem Listing. `scanListings` ist optional; Fallback auf `priceCheck`
  (`monitor.ts:41-63`).
- **Filter:** pro Watch: Base/ItemClass/Name/Rarity, gewichtete Mod-Liste
  (`WeightedMod` mit `required`), `minPriceDivine`/`maxPriceDivine`,
  `flagMultiplier` 0.6, `percentile` 0.15, `madK` 2.5, `minSamples` 8,
  `notifyCooldownMs` 120.000 (`types.ts:3-22,86-98`). Underpriced-Erkennung:
  Preis ≤ Perzentil **oder** < Median − k·1.4826·MAD **oder** < Multiplikator ×
  Median (`src/valuation.ts:76-92`); Mod-Score (`valuation.ts:104-122`);
  Preisband (`monitor.ts:64-68`); Seen-IDs (`hist.seenIds`, Cap 400) und
  Cooldown je Watch (`monitor.ts:141-150,160-166`).
- **Speicher:** Plugin-Storage `ctx.storage` (Key-Value), Keys `settings`,
  `watches`, `alerts`, `history` (`types.ts:69-74`); Caps `ALERT_CAP=80`,
  `PRICE_CAP=200`, `SEEN_CAP=400` (`persist.ts:12-14`); `WatchHistory` mit
  `prices[]`, `seenIds[]`, `lastNotifyAt`, `lastScanAt`, `lastError`
  (`types.ts:50-56`). Kein SQLite.

## 5. Eryzil / PoE2 Trade Sniper (`projects/eryzil-poe2-trade-sniper`)

- **Sprache/Lizenz:** Python 3 + Streamlit (+ requests, plyer); `app.py`
  946 Zeilen, Paket `poe2_trade_sniper/` (database 281, trade_client 221,
  monitor 91, alerts 39, currencies 27). 23 Dateien. **MIT** (`LICENSE`).
- **Architektur:** Streamlit-UI `app.py`; Hintergrund-Monitor
  `monitor.py:BackgroundMonitor` (Daemon-Thread, alle 5 s fällige Profile,
  `next_check_at`-Planung, pro Profil `refresh_seconds` min. 60 s). Trade-Client
  `trade_client.py`: read-only, **ohne Login/Cookies**, User-Agent
  `PoE2-Trade-Sniper/1.0` (`:13`), erlaubt nur `pathofexile.com` mit
  `/trade2/search/poe2/<league>/<query>` (`ALLOWED_HOSTS`/`SEARCH_PATTERN`
  `:14-15`, `parse_search_url` `:33-40`) – **kein** neuer Host
  `pathofexile2.com`. Ablauf: GET Suchdefinition → POST Suche → GET Fetch
  (max. 10 IDs, `:183`) → Filter → Treffer zurück (`check` `:125-220`).
- **Rate-Limits:** Mindestabstand 1,25 s zwischen Requests (`:68,79`),
  `Retry-After` (int oder HTTP-Datum) wird respektiert, Default 60 s
  (`_retry_seconds`), 429 bricht Profil ab und setzt nächsten Check;
  Monitor bricht bei „Rate limited“ die Runde ab (`monitor.py:85-88`).
- **Filter:** pro Profil `search_url`, `max_price` (≥0), `currency` (exakte
  Währung, keine Umrechnung), `refresh_seconds`, `enabled`, `tags`, `notes`;
  Listing-Filter `currency != configured_currency or amount > max_price`
  (`trade_client.py:210`). Kein Median/MAD, keine Mod-Filter; Query-Filter
  stecken in der gespeicherten Such-URL. Import/Export
  (`samples/sample_watch_profiles.json`), Demo-Modus (`app.py`).
- **DB:** SQLite `poe2_trade_sniper.db` (`database.py:13`); Tabellen `profiles`,
  `listings`, `settings` (siehe DATENBANKEN.md). Dedupe über `listings.id`
  (TEXT PK) mit `INSERT OR IGNORE` (`remember_listing` `:210-226`); `seen`-Flag
  + `mark_all_seen`; Migrationen über `PRAGMA table_info` (`:28-31,79-84`).

## 6. henrypan16 / POE Live Monitor (`projects/henrypan16-poe2-live-monitor`)

- **Sprache/Lizenz:** C# WPF, .NET 10 (`net10.0-windows`, `PoeLiveMonitor.csproj`),
  WebView2 1.0.4402.50, Inno-Setup-Installer. 31 Dateien, 6,1 MB (davon PNGs).
  **Keine LICENSE-Datei.**
- **Architektur:** Jede Suche läuft in einer Kachel als WebView2 mit der
  offiziellen Trade-Seite; die App liest den Live-Search-WebSocket passiv über
  das **Chrome DevTools Protocol** mit (`SearchTile.xaml.cs:106-108`
  `Network.responseReceived/webSocketCreated/webSocketFrameReceived`). Keine
  eigenen HTTP-Requests an die Trade-API, kein Session-Cookie-Handling
  (Login im WebView2). Frames `auth`/`count`/`result` (`SearchTile.xaml.cs:149-168`),
  bei Treffer `StartAlert` (`:246`), `jump.js` scrollt/highlightet (kein Klick).
- **Live-Search/Whisper/Travel:** nur Beobachten + Benachrichtigen
  (Sound, Popup, Taskleisten-Blinken, Tile-Puls); bis 10 Suchen (README).
  `SearchUrl.cs:24` validiert `https://pathofexile2.com/trade/search/poe2/{league}/{search}[/live]`,
  entpackt gzip+base64-Suchcode (`Unpack` `:78`, `ItemName` `:49`).
  Verbindungsverlust-Erkennung (`_lostTimer` 45 s), 400/404/410/422 → Invalid
  (`OnResponse` `:131-140`).
- **Filter:** keine Preis-/Mod-Filter; die Such-URL definiert die Suche.
  Einstellungen: Volume, Muted, BringToFront, SoundFile (`Store.cs:12-20`).
- **Speicher:** `data.json` in `%LOCALAPPDATA%\POE Live Monitor` oder
  `POELM_DATA_DIR` (`Store.cs:26-29`); `AppData { Searches:[{Name,Url}], Volume=0.8,
  Muted, BringToFront, SoundFile? }` (`Store.cs:6-20`); atomarer Write über `.tmp`
  + Move, `.bad`-Backup bei JSON-Fehler (`Store.cs:34-56`); WebView2-Profil in
  `Store.Dir/WebView2` (`SearchTile.xaml.cs` SharedEnvironment).

## 7. JaymesTMorris / PoE2 Trade Sniper (`projects/jaymes-poe2-trade-sniper`)

- **Sprache/Lizenz:** JavaScript, Chrome/Brave MV3 (`manifest.json` Version
  1.5.1). 7 Dateien (`content.js`, `background.js`, `styles.css`, `rules.json`,
  `manifest.json`, `README.md`, `.gitignore`). **Keine LICENSE-Datei.**
- **Architektur:** `content.js` reine DOM-/CSS-Optimierung: entfernt Logo/
  Footer/News-Banner (`content.js:31-45`), beobachtet `.resultset` per
  MutationObserver (`:74`) und lässt neue Zeilen blinken (`:61`), Desktop-
  Notification „New listing!“ (`:17-24`), hebt Bestätigungsdialoge hervor
  (`:89-110`), erkennt Live-Search-Button-Zustand (`:119-139`). **Keine**
  Netzwerk-Requests an GGG, **kein** Klick/Whisper/Travel-Versand.
- **Background:** Service Worker schaltet `enabled` in `chrome.storage.local`
  und synchronisiert das `declarativeNetRequest`-Ruleset `trade_blocker`
  (`background.js:33-40`), das nur `/gen/image/`-Bilder blockt (`rules.json`).
- **Filter:** nur Ein/Aus + Bild-Blockierung; keine Preis-/Mod-Filter, kein
  Seen-Set.
- **Speicher:** `chrome.storage.local` nur `enabled` (bool).
- **Hinweis:** `manifest.json` Content-Script-Matches umfassen
  `pathofexile.com/trade2/*` (inkl. Sprach-Subdomains) und
  `poe.kakaogames.com/trade2/*` – **nicht** den neuen Host
  `pathofexile2.com/trade/*`.

## Querschnitt: Wie die Projekte Live-Search/Whisper/Travel lösen

| Ansatz | Projekte | Beleg |
| --- | --- | --- |
| Eigener Live-Search-WS + Auto-Whisper | Appello | `content.js:105,135,156`, `background.js:227-260,316-326` |
| Eigener Live-Search-WS + 1-Klick-Travel | MrW | `internal/trade/live.go`, `hideout.go:24-60` |
| Webseiten-Klick-Automation | merlin293 (nur README) | README |
| Passives Mitlesen des WebSocket (CDP) | henrypan16 | `SearchTile.xaml.cs:106-168` |
| Nur DOM-Beobachtung | Jaymes | `content.js:74-85` |
| Host-Trade-API (kein WS) | scalpel-deals | `src/host-trade.ts`, `monitor.ts` |
| REST-Polling read-only | Eryzil | `poe2_trade_sniper/trade_client.py:125-220` |
