# PoE2 Trade Toolkit

Monorepo aus **7 analysierten Open-Source-Projekten** rund um Path of Exile 2 Trade
(Live-Search, Sniping, Preis-/Deal-Filter, Travel-to-Hideout, Benachrichtigungen).
Zusammengeführt am **2026-12-29** im Auftrag von Cede (Projekt PoE2-Itemmarkt).

> **Herkunft & Lizenzen:** Die Ordner unter `projects/` sind unveränderte Kopien
> der Original-Repositories (nur `.git` entfernt). Jedes Projekt behält seine
> eigene Lizenz; drei Projekte haben **keine** Lizenzdatei (alle Rechte vorbehalten).
> Details: [docs/LIZENZEN.md](docs/LIZENZEN.md) und [docs/PROVENANCE.md](docs/PROVENANCE.md).
> Alles außerhalb von `projects/` (README, `docs/`, `shared/`, Root-`LICENSE`) ist
> **neu** und steht unter MIT.

## Die 7 Projekte

| # | Projekt (Ordner) | Sprache | Lizenz | Umfang | Was es kann | Live-Search | Whisper / Travel | Speicher |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | [Appello POE2 Trade Watch](projects/appello-poe2-trade-watch) | JS/HTML/CSS, Chrome/Brave MV3 | **keine** | 25 Dateien, ~1.600 LOC | Polling + Live-Search-WS, Filter, **Auto Travel to Hideout** (Whisper-POST), Dry-Run, Sound, Cooldown | eigener WS-Client (neuer Host `pathofexile2.com`) + REST-Polling-Fallback | **Auto** `POST /api/trade/whisper` mit `hideout_token`, optional `continue` | `chrome.storage.local` (`settings_v1`, `watch_v1`, `log_v1`), Seen-Set max. 800 IDs |
| 2 | [PoE2 Live-Search-Sniper](projects/merlin293-poe2-live-search-sniper) | unbekannt (nur README + EXE-Release) | **keine** | 2 Dateien (README, Screenshot) | 20 Trade-Such-URLs, Multi-POESESSID, klickt Whisper-Buttons, Tray/Sound | Webseiten-Automation (eingebetteter Browser, laut README) | **Auto-Klick** auf Whisper/Direct Whisper | laut README `poe_bot_data.json` + `error.log` neben EXE (nicht im Repo) |
| 3 | [MrW Overlay PoE2](projects/mrw-overlay-poe2) | Go (Wails v3) + Svelte/TS + Browser-Extension | **MIT** (mit NOTICE-Ausnahmen) | 1019 Dateien, 390 Go-, 56 Svelte-, 104 TS-Dateien | All-in-one-Overlay: Preischeck, Trade, Live-Suche, **1-Klick** Travel to Hideout, Direct Whisper, Lootfilter mit Live-Preisen, Crafting, Tracker | eigener LiveManager (WS, max. 20, `seen`-Map) | **1-Klick** `POST /api/trade2/whisper`, Retry mit `continue` | JSON-Dateien im DataDir, Session DPAPI-verschlüsselt; SQLite nur als (unbenutzte?) go.mod-Dependency |
| 4 | [scalpel-deals](projects/scalpel-deals) | TypeScript/React (Vite), Scalpel-Plugin | **MIT** (Plugin; Host Scalpel AGPL-3.0) | 23 Dateien, ~1.430 LOC | Watchlist-Alarme für underpriced Listings (Median + MAD + Perzentil + Multiplikator), Mod-Scoring, Preisband, Score | über Scalpel-Host (`scanListings`/`priceCheck`) | **keiner** (nur Alarm/Link) | Host-Plugin-Storage (`settings`, `watches`, `alerts`, `history`), Caps: 80 Alerts, 200 Preise, 400 Seen-IDs |
| 5 | [Eryzil PoE2 Trade Sniper](projects/eryzil-poe2-trade-sniper) | Python (Streamlit) | **MIT** | 23 Dateien, ~1.600 LOC Python | Watchlist gespeicherter Such-URLs, Preisgrenze je Währung, Hintergrund-Monitor, Alerts, SQLite-Historie, Demo-Modus, Import/Export | REST-Polling (read-only, kein Login) | **keiner** | **SQLite** `poe2_trade_sniper.db`: `profiles`, `listings`, `settings`; JSON Import/Export |
| 6 | [POE Live Monitor](projects/henrypan16-poe2-live-monitor) | C# (WPF/.NET 10, WebView2) | **keine** | 31 Dateien | Bis zu 10 Live-Suchen als Kacheln, Alarm/Ton/Popup/Taskleisten-Blinken, Scroll/Highlight | passiv über DevTools Protocol der WebView2 (keine eigenen Requests) | **keiner** (nur Anzeige) | `data.json` in `%LOCALAPPDATA%\POE Live Monitor` (`Searches`, `Volume`, `Muted`, …), WebView2-Profil |
| 7 | [PoE2 Trade Sniper (Jaymes)](projects/jaymes-poe2-trade-sniper) | JS, Chrome/Brave MV3 | **keine** | 7 Dateien | UI-Optimierung: DOM aufräumen, Item-Bilder blocken, Travel-Button riesig, neue Listings blinken, Notification | nur DOM-Beobachtung der Seite | **keiner** (nur Anzeige) | `chrome.storage.local` nur `enabled` (bool) |

Kurzfassung der wichtigsten Unterschiede:

- **Vollständiger Auto-Travel-Bot:** nur **Appello** (eigener Code + Live-Search-WS).
- **Auto-Whisper ohne Quellcode:** **merlin293** (nur EXE; README beschreibt Verhalten).
- **Reifste Codebasis / meiste Features:** **MrW Overlay** (Go/MIT, aber 1-Klick statt Auto).
- **Beste Filter-/Underpriced-Methodik:** **scalpel-deals** (Median + MAD + Perzentil + Multiplikator + Mod-Score + Preisband).
- **Einzige echte SQLite-Datenbank:** **Eryzil** (`profiles`, `listings`, `settings`).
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
│  └─ jaymes-poe2-trade-sniper/
└─ shared/                   # NEU: gemeinsame Filter-/Schema-Bausteine (MIT)
   ├─ poe2_toolkit/filters.py
   ├─ tests/test_filters.py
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

Tests:

```bash
cd shared
python -m unittest discover -s tests -v
```

`shared/merged_schema.sql` ist ein **Vorschlag** für ein gemeinsames SQLite-Schema
(Watch-Profile, Listings, Preis-Historie, Alerts, Settings) und kombiniert
Eryzils Tabellen mit scalpel-Feldern und Appello-Seen-Idee. Kein Original nutzt es bereits.

## Keine Geheimnisse

In `projects/` sind keine Cookies/POESESSID-Werte/`.env`-Dateien enthalten
(geprüft: keine `.env`-, `poe_bot_data.json`- oder `.db`-Dateien in den geklonten
Repos; `session`-Dateien sind Quellcode/Tests). Laufzeitdateien mit Secrets
(z. B. `poe_bot_data.json`, `data/pathofexile.session`, `poe2_trade_sniper.db`)
werden durch die Root-`.gitignore` vom Commit ausgeschlossen.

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
