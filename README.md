# PoE2 Trade Toolkit

Monorepo aus **10 analysierten Open-Source-Projekten** rund um Path of Exile 2 Trade
(Live-Search, Sniping, Preis-/Deal-Filter, Travel-to-Hideout, Benachrichtigungen).
Zusammengeführt am **2026-12-29** im Auftrag von Cede (Projekt PoE2-Itemmarkt);
Runde 2 (Arbiter, Exilium, PoE2 Oracle) wurde am selben Tag ergänzt.

> **Herkunft & Lizenzen:** Die Ordner unter `projects/` sind unveränderte Kopien
> der Original-Repositories (nur `.git` entfernt). Jedes Projekt behält seine
> eigene Lizenz; vier Projekte haben **keine** Lizenzdatei (alle Rechte vorbehalten).
> Neu in Runde 2: Arbiter (MIT + vendored EE2-Query MIT), Exilium (MIT), PoE2 Oracle
> (MIT OR Apache-2.0 + NOTICE-Dateien).
> Details: [docs/LIZENZEN.md](docs/LIZENZEN.md) und [docs/PROVENANCE.md](docs/PROVENANCE.md).
> Alles außerhalb von `projects/` (README, `docs/`, `shared/`, Root-`LICENSE`) ist
> **neu** und steht unter MIT.

## Die 10 Projekte

| # | Projekt (Ordner) | Sprache | Lizenz | Umfang | Was es kann | Live-Search | Whisper / Travel | Speicher |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | [Appello POE2 Trade Watch](projects/appello-poe2-trade-watch) | JS/HTML/CSS, Chrome/Brave MV3 | **keine** | 25 Dateien, ~1.600 LOC | Polling + Live-Search-WS, Filter, **Auto Travel to Hideout** (Whisper-POST), Dry-Run, Sound, Cooldown | eigener WS-Client (neuer Host `pathofexile2.com`) + REST-Polling-Fallback | **Auto** `POST /api/trade/whisper` mit `hideout_token`, optional `continue` | `chrome.storage.local` (`settings_v1`, `watch_v1`, `log_v1`), Seen-Set max. 800 IDs |
| 2 | [PoE2 Live-Search-Sniper](projects/merlin293-poe2-live-search-sniper) | unbekannt (nur README + EXE-Release) | **keine** | 2 Dateien (README, Screenshot) | 20 Trade-Such-URLs, Multi-POESESSID, klickt Whisper-Buttons, Tray/Sound | Webseiten-Automation (eingebetteter Browser, laut README) | **Auto-Klick** auf Whisper/Direct Whisper | laut README `poe_bot_data.json` + `error.log` neben EXE (nicht im Repo) |
| 3 | [MrW Overlay PoE2](projects/mrw-overlay-poe2) | Go (Wails v3) + Svelte/TS + Browser-Extension | **MIT** (mit NOTICE-Ausnahmen) | 1019 Dateien, 390 Go-, 56 Svelte-, 104 TS-Dateien | All-in-one-Overlay: Preischeck, Trade, Live-Suche, **1-Klick** Travel to Hideout, Direct Whisper, Lootfilter mit Live-Preisen, Crafting, Tracker | eigener LiveManager (WS, max. 20, `seen`-Map) | **1-Klick** `POST /api/trade2/whisper`, Retry mit `continue` | JSON-Dateien im DataDir, Session DPAPI-verschlüsselt; SQLite nur als (unbenutzte?) go.mod-Dependency |
| 4 | [scalpel-deals](projects/scalpel-deals) | TypeScript/React (Vite), Scalpel-Plugin | **MIT** (Plugin; Host Scalpel AGPL-3.0) | 23 Dateien, ~1.430 LOC | Watchlist-Alarme für underpriced Listings (Median + MAD + Perzentil + Multiplikator), Mod-Scoring, Preisband, Score | über Scalpel-Host (`scanListings`/`priceCheck`) | **keiner** (nur Alarm/Link) | Host-Plugin-Storage (`settings`, `watches`, `alerts`, `history`), Caps: 80 Alerts, 200 Preise, 400 Seen-IDs |
| 5 | [Eryzil PoE2 Trade Sniper](projects/eryzil-poe2-trade-sniper) | Python (Streamlit) | **MIT** | 23 Dateien, ~1.600 LOC Python | Watchlist gespeicherter Such-URLs, Preisgrenze je Währung, Hintergrund-Monitor, Alerts, SQLite-Historie, Demo-Modus, Import/Export | REST-Polling (read-only, kein Login) | **keiner** | **SQLite** `poe2_trade_sniper.db`: `profiles`, `listings`, `settings`; JSON Import/Export |
| 6 | [POE Live Monitor](projects/henrypan16-poe2-live-monitor) | C# (WPF/.NET 10, WebView2) | **keine** | 31 Dateien | Bis zu 10 Live-Suchen als Kacheln, Alarm/Ton/Popup/Taskleisten-Blinken, Scroll/Highlight | passiv über DevTools Protocol der WebView2 (keine eigenen Requests) | **keiner** (nur Anzeige) | `data.json` in `%LOCALAPPDATA%\POE Live Monitor` (`Searches`, `Volume`, `Muted`, …), WebView2-Profil |
| 7 | [PoE2 Trade Sniper (Jaymes)](projects/jaymes-poe2-trade-sniper) | JS, Chrome/Brave MV3 | **keine** | 7 Dateien | UI-Optimierung: DOM aufräumen, Item-Bilder blocken, Travel-Button riesig, neue Listings blinken, Notification | nur DOM-Beobachtung der Seite | **keiner** (nur Anzeige) | `chrome.storage.local` nur `enabled` (bool) |
| 8 | [Arbiter](projects/arbiter-shazam-poe2-dashboard) | JS (Electron/React) + Python (FastAPI) | **MIT** (+ vendored EE2-Query MIT) | 1080 Dateien, 27 MB | Lokale Handelszentrale: eingebettete Trade-Seite, 20 Live-Suchen, Hotkey-Travel, **Reprice** in günstigste Währung, Stash/Ange-Merchant, Strat-Calculator, CX-Arbitrage/Convert/Hold/Inflation, Mod-Pool/Regex | eigener Live-WS + gemeinsames Rate-Budget (Backend/Electron) | **Hotkey-Travel** (`POST /api/trade2/whisper` mit `hideout_token`) | **SQLite** `user.sqlite` + `market.sqlite` (`digest_markets`, `orderbook*`, `league_daily`, `mod_pools`, …) |
| 9 | [Exilium](projects/exilium) | TypeScript (Node/Bun, TUI + MCP) | **MIT** | 193 Dateien, 1,9 MB | poe.ninja → SQLite; Marktübersicht, Signale, Alerts, Snipe-Queue, **Search-Floor-Margin**, Browser-Live-CDP, Preis-Check, 15 MCP-Tools, Backtest/Simulate | Live-WS (`exilium live <url>`, Browser-Live/CDP) | **Clipboard-Whisper** (sendet nie); `snipe`: Enter klickt Travel im Chrome-Tab (CDP) | **SQLite** `~/.exilium/exilium.db` (`snapshots`, `market_lines`, `watches`, `watch_events`, `journal`, `opportunity_log`, …) |
| 10 | [PoE2 Oracle](projects/poe2-oracle) | Rust/Tauri (Windows, 11 Crates) | **MIT OR Apache-2.0** (+ NOTICE) | 713 Dateien, 17 MB | Item-Text-Parser EN/RU, Stat-/Tier-/Pseudo-Filter, Trade2-Preis-Check (`Ctrl+E`), CX-/poe2scout-Preise, Remnant-Preise, Travel/Whisper-Buttons, XP-Overlay | kein Live-WS (Preis-Check per Klick) | **Buttons** „To hideout/Whisper“ (Session nötig, kein Auto-Travel) | keine DB; Disk-Caches (CX-Stunden-JSONs, poe2scout 30 min, `cache.rs`), `oracle-data`-Paket |

Die drei Projekte aus Runde 2 und ihr Beitrag zum Toolkit:

- **Arbiter** (MIT) bringt echte **Marktdaten** (GGG-CX-Stunden-Digest, Orderbook-Historie,
  League-Daily) in SQLite, einen **Arbitrage-Graph/Convert** inkl. Gold-Kosten, **Reprice**
  gegen Live-Kurse, 20 Live-Suchen mit geteiltem Rate-Budget und ein Header-basiertes
  Gateway-Pacing (`backend/app/gateway.py`).
- **Exilium** (MIT) liefert den **Search-Floor-Margin**-Baustein (`src/snipe/margin.ts`),
  das clientseitige **Suchbudget** (`src/snipe/search-budget.ts`), Snipe-Queue mit
  Browser-Live-Capture und einen **MCP-Server** (15 Tools) sowie poe.ninja-Zeitreihen.
- **PoE2 Oracle** (MIT OR Apache-2.0) ergänzt **Item-Text-Parsing** (EN/RU) und
  **Stat-/Tier-/Pseudo-Filter** (Rust-Crates), einen sauberen Header-**Rate-Limiter**
  (`crates/trade-client/src/rate_limit.rs`) und CX-/poe2scout-Preisquellen.

Kurzfassung der wichtigsten Unterschiede:

- **Vollständiger Auto-Travel-Bot:** nur **Appello** (eigener Code + Live-Search-WS).
- **Auto-Whisper ohne Quellcode:** **merlin293** (nur EXE; README beschreibt Verhalten).
- **Reifste Codebasis / meiste Features:** **MrW Overlay** (Go/MIT, 1-Klick statt Auto)
  und **Arbiter** (MIT, Electron+Python, eingebettete Trade-Seite, 20 Live-Suchen).
- **Beste Preis-/Underpriced-Methodik:** **scalpel-deals** (Median + MAD + Perzentil +
  Multiplikator + Mod-Score + Preisband) und **Exilium** (Search-Floor-Margin gegen das
  günstigste andere Listing derselben Suche).
- **Bester Item-Parser / Stat-Filter:** **PoE2 Oracle** (Rust: Item-Text EN/RU,
  Mod-Tiers, Pseudo-Resistenzen, Waffen-DPS).
- **Marktdaten/Arbitrage:** **Arbiter** (CX-Digest, Orderbook, Arbitrage-Graph) und
  **Exilium** (poe.ninja-Snapshots, Signale).
- **SQLite-Datenbanken:** **Eryzil** (`profiles`, `listings`, `settings`), **Arbiter**
  (`user.sqlite` + `market.sqlite`) und **Exilium** (`snapshots`, `market_lines`, …).
- **Passive Live-Search-Beobachter:** **henrypan16** (DevTools Protocol) und **Jaymes** (DOM).

## Repository-Aufbau

```text
poe2-trade-toolkit/
├─ README.md                 # diese Übersicht (neu)
├─ LICENSE                   # MIT nur für neue Dateien (neu)
├─ .gitignore
├─ docs/
│  ├─ ANALYSE.md             # Analyse je Repo (Architektur, Live/Whisper/Travel/Rate-Limits)
│  ├─ DATENBANKEN.md         # gefundene Speicher, Schemas, Beispiele
│  ├─ FILTER.md              # alle Filter mit Datei/Zeile-Beleg
│  ├─ LIZENZEN.md            # Lizenzübersicht + Pflichten
│  ├─ MERGE.md               # was gemergt wurde, Original vs. neu
│  └─ PROVENANCE.md          # Quell-URLs, Commits, Klondatum
├─ projects/
│  ├─ appello-poe2-trade-watch/
│  ├─ merlin293-poe2-live-search-sniper/
│  ├─ mrw-overlay-poe2/
│  ├─ scalpel-deals/
│  ├─ eryzil-poe2-trade-sniper/
│  ├─ henrypan16-poe2-live-monitor/
│  ├─ jaymes-poe2-trade-sniper/
│  ├─ arbiter-shazam-poe2-dashboard/       # Runde 2 (MIT + vendored EE2-Query MIT)
│  ├─ exilium/                             # Runde 2 (MIT)
│  └─ poe2-oracle/                         # Runde 2 (MIT OR Apache-2.0 + NOTICE)
└─ shared/                   # NEU: gemeinsame Filter-/Schema-Bausteine (MIT)
   ├─ poe2_toolkit/filters.py
   ├─ poe2_toolkit/budget.py               # Runde 2: Suchbudget + Search-Floor-Margin (Exilium)
   ├─ poe2_toolkit/rate_limits.py          # Runde 2: Header-Rate-Limiter (Oracle) + Headroom (Arbiter)
   ├─ tests/test_filters.py
   ├─ tests/test_budget.py
   ├─ merged_schema.sql
   └─ README.md
```

## Gemeinsame Bausteine (neu)

`shared/poe2_toolkit/filters.py` bündelt die wiederkehrenden Filter-Ideen als
abhängigkeitsfreie Python-Bibliothek (Portierungen mit Quellenangabe im Docstring):

- `evaluate_listing` – Preisdeckel je Währung + Account-Ausschlussliste (aus Appello `extension/lib/filter.js`).
- `normalize_currency` – Währungsaliase (aus Eryzil `database.py`).
- `in_price_band`, `compute_stats`, `is_underpriced` – Preisband, Median/MAD/Perzentil, 3 Auslöser (`percentile`, `mad`, `multiplier`) (aus scalpel-deals `valuation.ts`, `monitor.ts`).
- `score_mods` – gewichtete Mod-Filter mit Pflicht-Mods (aus scalpel-deals).
- `SeenSet` – begrenztes Dedupe-Set für Listing-IDs (Idee aus Appello/scalpel/Eryzil).
- `budget.py` (Runde 2, aus Exilium) – `next_search_slot`/`prune_search_history` (Suchfenster
  5/10 s, 10/60 s, 40/300 s) und `assess_margin`/`assess_margin_against_floor`/`passes_margin_gate`
  (Marge gegen poe.ninja-Referenz oder Such-Boden).
- `rate_limits.py` (Runde 2, aus PoE2 Oracle + Arbiter) – Header-Parser
  (`X-Rate-Limit-*`/`-State`), `response_wait_secs`, `RateLimiter` (429/Retry-After, Hold/Merge)
  und `headroom` (freier Anteil des engsten Fensters).

Tests (28/28 grün):

```bash
cd shared
python -m unittest discover -s tests -v
```

`shared/merged_schema.sql` ist ein **Vorschlag** für ein gemeinsames SQLite-Schema
(Watch-Profile, Listings, Preis-Historie, Alerts, Settings) und kombiniert
Eryzils Tabellen mit scalpel-Feldern und Appello-Seen-Idee. Kein Original nutzt es bereits.

## Keine Geheimnisse

In `projects/` sind keine Cookies/POESESSID-Werte/`.env`-Dateien mit echten Werten
enthalten (geprüft: keine `.env`-, `poe_bot_data.json`- oder `.db`-Dateien in den geklonten
Repos; `session`-Dateien sind Quellcode/Tests; `*.db`/`*.sqlite*` entstehen erst zur Laufzeit).
Die Root-`.gitignore` schließt Laufzeitdateien mit Secrets (z. B. `poe_bot_data.json`,
`data/pathofexile.session`, `poe2_trade_sniper.db`) aus; `.env.example` (nur Platzhalter,
keine Werte) in Arbiter ist per Negation `!.env.example` wieder erlaubt. Hinweise: Arbiter
enthält `desktop/test/fixtures/feedback/test-key.pem` (Test-Fixture, kein Produktivschlüssel);
PoE2 Oracle enthält `infisical/infisical-secret.yaml` (Kubernetes-Manifest, das Secrets nur
per Namen referenziert, keine Werte) und `crates/trade-client/data/NOTICE`-Daten.

## Offene Punkte

1. **Lizenzen ohne Datei** (Appello, merlin293, henrypan16, Jaymes): Nutzung/
   Weiterverbreitung rechtlich unklar; vor kommerzieller Nutzung klären.
2. **merlin293**: kein Quellcode im Repo – nur README/EXE; eine echte Code-Übernahme
   ist erst nach Release-Download/Reverse-Engineering möglich.
3. **Jaymes**: `manifest.json` matcht noch `pathofexile.com/trade2/*` (nicht den
   neuen Host `pathofexile2.com/trade/*`); Appello und henrypan16 unterstützen den neuen Host.
4. **MrW**: `modernc.org/sqlite` steht in `go.mod`, aber im Go-Code wurde keine
   SQLite-Nutzung gefunden (Persistenz ist JSON); Widerspruch prüfen.
5. **Gemeinsame Integration** ist ein Startpunkt (Filterbibliothek + Schema-Entwurf),
   kein zusammengeführtes Laufzeit-Tool; die Originale bleiben eigenständig.
6. **Rechtliches / ToS**: Automatisierung (Appello, merlin293) ist laut READMEs
   Grauzone bzw. laut merlin293 „strictly against“ ToS – Nutzung auf eigenes Risiko.
   Arbiter/Exilium/Oracle sind read-only bzw. klickbasiert (kein Auto-Buy); Login/Session
   nur für Travel/Whisper nötig.
7. **PoE2 Oracle**: Windows-only (Tauri), Daten-NOTICE-Dateien beachten (TEILE von GGG /
   Exiled Exchange 2 / RePoE); `crates/item-parser`/`stat-filters` sind Rust – eine
   Python-Nutzung wäre ein Port oder ein CLI-Aufruf.
8. **Arbiter**: schnelle Releasefolge (viele Releases), unsignierte Builds, Login/Session
   für Trade/Merchant; Markt-DB/Orderbook hängt an GGG-CX-Digest + poe2scout.
