# Merge-Aufbau und Entscheidungen

## Was wurde gemergt?

Alle 7 Repositories wurden am 2026-12-29 geklont, das `.git`-Verzeichnis
entfernt und unverändert unter `projects/` abgelegt (Quell-URLs, Commits und
Klondatum in [PROVENANCE.md](PROVENANCE.md)):

| Original-Repo | Ordner im Monorepo |
| --- | --- |
| Darktenebr01/appello-poe2-trade-watch | `projects/appello-poe2-trade-watch/` |
| merlin293/PoE2-Live-Search-Sniper | `projects/merlin293-poe2-live-search-sniper/` |
| kadircelebi/mrw-overlay-poe2 | `projects/mrw-overlay-poe2/` |
| eniner/scalpel-deals | `projects/scalpel-deals/` |
| Eryzil-GitHub/poe2-trade-sniper | `projects/eryzil-poe2-trade-sniper/` |
| henrypan16/poe2-live-monitor | `projects/henrypan16-poe2-live-monitor/` |
| JaymesTMorris/poe2-trade-sniper | `projects/jaymes-poe2-trade-sniper/` |
| Shazambom/shazam-poe2-dashboard | `projects/arbiter-shazam-poe2-dashboard/` |
| andrewli8/exilium | `projects/exilium/` |
| mttzzz/poe2-oracle | `projects/poe2-oracle/` |

Die Originale wurden **nicht** inhaltlich verändert. Zwei gleichnamige Repos
(`poe2-trade-sniper` von Eryzil und Jaymes) wurden zur Eindeutigkeit mit
Autorenpräfix versehen. Build-Systeme, Lizenzen und Abhängigkeiten der
Originale bleiben intakt. Runde 2 (2026-12-29) ergänzte **Arbiter**, **Exilium**
und **PoE2 Oracle** unverändert (nur `.git` entfernt); ein frischer
`git clone --depth 1` bestätigte die übernommenen Commits. Arbiter bringt
`.env.example` (Platzhalter, keine Werte) mit; die Root-`.gitignore` erlaubt es
per `!.env.example` wieder.

## Was ist neu (und klar getrennt)?

| Neuer Bereich | Inhalt | Zweck |
| --- | --- | --- |
| `README.md` | Gesamtübersicht, Projektmatrix, Lizenz-/Speicher-/Filter-Kurzüberblick | Einstieg |
| `docs/ANALYSE.md` | Analyse je Repo (Architektur, Live/Whisper/Travel, Rate-Limits) | technische Einordnung |
| `docs/DATENBANKEN.md` | alle gefundenen DBs/Speicher mit Schemas/Beispielen | Datenverständnis |
| `docs/FILTER.md` | alle Filter mit Datei/Zeile-Beleg | Filterverständnis |
| `docs/LIZENZEN.md` | Lizenzübersicht + Pflichten/Risiken | Rechtliche Trennung |
| `docs/PROVENANCE.md` | Quell-URLs, Commits, Klondatum | Nachweis |
| `shared/poe2_toolkit/budget.py` | Suchbudget (Exilium `search-budget.ts`) + Margin/Such-Boden (Exilium `margin.ts`), NEU in Runde 2 | Wiederverwendung |
| `shared/poe2_toolkit/rate_limits.py` | Header-Rate-Limiter (PoE2 Oracle `rate_limit.rs`) + Headroom (Arbiter `gateway.py`), NEU in Runde 2 | Wiederverwendung |
| `shared/tests/test_budget.py` | Unit-Tests für die Runde-2-Bausteine | Absicherung |
| `shared/poe2_toolkit/filters.py` | portierte gemeinsame Filterlogik (Python, ohne Abhängigkeiten) | Wiederverwendung |
| `shared/tests/test_filters.py` | Unit-Tests (unittest) | Absicherung |
| `shared/merged_schema.sql` | vorgeschlagenes gemeinsames SQLite-Schema | Integrationsentwurf |
| `shared/README.md` | Erklärung der gemeinsamen Bausteine | Doku |
| Root-`LICENSE`, `.gitignore` | MIT nur für neue Dateien; Ausschluss von Secrets/Laufzeitdateien | Lizenz-/Hygiene |

## Aufnahme Runde 2 (2026-12-29): Arbiter, Exilium, PoE2 Oracle

- **Grundlage:** `wiki\2026-12-29-bewertung-repos-runde2.md` – Arbiter und Exilium
  als „sehr gute Ergänzung“, PoE2 Oracle als „gute Ergänzung“; Auftrag von Cede,
  die als gut/sehr gut bewerteten Repos ins Toolkit aufzunehmen.
- **Entscheidung:** alle drei als `projects/` aufnehmen (Lizenzen:
  Arbiter MIT + vendored EE2-Query MIT; Exilium MIT; PoE2 Oracle MIT OR
  Apache-2.0 + NOTICE-Dateien). Keine Code-Änderungen an den Originalen,
  `poe2-oracle` mit beiden Lizenzen und allen NOTICE-Dateien.
- **Toolkit-Bezug:** neue gemeinsame Bausteine `shared/poe2_toolkit/budget.py`
  (Exilium-Suchbudget + Search-Floor-Margin) und `rate_limits.py`
  (Oracle-Header-Limiter + Arbiter-Headroom); `filters.py` unverändert.
  Tests: 28/28 grün (statt 8/8).
- **Docs:** `PROVENANCE.md`, `LIZENZEN.md`, `ANALYSE.md` (Abschnitte 8–10),
  `DATENBANKEN.md` (Abschnitte 8–10), `FILTER.md` (Abschnitte 8–10), `README.md`
  und diese Datei nachgezogen.
- **Offene Optionen (Vorschläge):** Markt-DB-/Snapshot-Tabellen von Arbiter und
  Exilium in `merged_schema.sql` übernehmen; Oracle-Item-Parser/Stat-Filter nach
  Python portieren (groß) oder als CLI/Binary nutzen.

## Entscheidungen (pragmatisch, ohne Rückfrage)

1. **Monorepo mit Original-Unterordnern statt Code-Umschreiben:** die 7 Projekte
   sind sehr unterschiedlich (JS-Extension, Go/Wails, TS-Plugin, Python,
   C#/WPF, EXE-only). Ein echtes Laufzeit-Merge wäre ein Neubau; daher wurden
   die Originale vollständig und unverändert aufgenommen und durch gemeinsame
   Doku + gemeinsame Filterbibliothek ergänzt.
2. **Gemeinsame Filterbibliothek nur für reine, portierbare Logik:** Preisdeckel
   je Währung + Account-Ausschluss (Appello), Währungsnormalisierung (Eryzil),
   Preisband/Median/MAD/Perzentil/Mod-Score (scalpel-deals), SeenSet. Keine
   Netzwerk-/GUI-Abhängigkeiten, damit direkt testbar.
3. **Gemeinsames SQLite-Schema als Entwurf:** Eryzils Tabellen (`profiles`,
   `listings`, `settings`) wurden um scalpel-Felder (`flag_multiplier`,
   `percentile`, `mad_k`, `min_samples`, `min/max_price_divine`,
   `notify_cooldown_ms`), `listings`-Zusatzfelder (Mods, online, price_divine),
   `watch_price_history` und `alerts` erweitert. Als `shared/merged_schema.sql`
   dokumentiert; **kein** Original nutzt es.
4. **Keine Geheimnisse committet:** Root-`.gitignore` schließt `.env*`,
   `poe_bot_data.json`, `*.db`, `*.sqlite*`, `*.session`, `node_modules`, `dist`,
   `__pycache__` usw. aus. In den Klonen waren keine `.env`-/DB-/Session-Dateien
   mit echten Werten vorhanden.
5. **Python-Tests ohne zusätzliche Pakete:** `unittest` statt pytest, damit die
   Tests ohne Installation laufen (`python -m unittest discover -s tests -v`).

## Kompatibilitätsunterschiede (wichtig für spätere Integration)

| Thema | Beobachtung | Beleg |
| --- | --- | --- |
| Trade-Hosts | Appello und henrypan16 nutzen den neuen Host `pathofexile2.com`; Eryzil erlaubt nur `pathofexile.com/trade2`; Jaymes matcht nur `pathofexile.com/trade2`; MrW setzt `apiBase = www.pathofexile.com/api/trade2` | Appello `content.js`, `docs/API.md`; Eryzil `trade_client.py:14-15`; Jaymes `manifest.json`; MrW `internal/trade/client.go`; henrypan16 `SearchUrl.cs:11-47` |
| Live-Search | Appello und MrW öffnen eigene WS-Verbindungen; henrypan16 liest passiv per CDP; Jaymes beobachtet nur DOM; Eryzil pollt REST; scalpel nutzt Host-API | siehe ANALYSE.md |
| Whisper-`continue` | Appello sendet `{"token": original, "continue": "<continueToken>"}`; MrW sendet `{"token": …, "continue": true}` | Appello `content.js:105-120`, `docs/API.md`; MrW `internal/trade/hideout.go:34` |
| Versionen | Appello `manifest.json` 0.3.0 vs. `package.json` 0.2.0 | Dateien im Projekt |
| MrW SQLite | `modernc.org/sqlite` in `go.mod`, aber keine Nutzung in `internal/*.go` gefunden | `projects/mrw-overlay-poe2/go.mod:13` |

## Wie man die Projekte nutzt (Kurz)

- **Appello:** `extension/` als entpackte Erweiterung in Chrome/Brave laden
  (Entwicklermodus), Trade-Seite einloggen, HUD aktivieren, erst Dry-Run.
- **MrW Overlay:** Release/Store-EXE oder Go-Build; für Live-Suche/Hideout
  Browser-Extension verbinden (Session-Bridge). Siehe `projects/mrw-overlay-poe2/README.md`.
- **scalpel-deals:** `npm install && npm run build`, `dist/` nach
  `%APPDATA%\Scalpel\plugins\scalpel-deals` (siehe `README.md`).
- **Eryzil:** `Start-PoE2-Trade-Sniper.bat` bzw. `pip install -r requirements.txt`
  + `streamlit run app.py`.
- **henrypan16:** Release-Installer oder .NET-10-Build (`PoeLiveMonitor.csproj`).
- **Jaymes:** Ordner als entpackte MV3-Erweiterung laden.
- **merlin293:** nur README/EXE-Release (kein Build im Repo).
- **shared:** `cd shared && python -m unittest discover -s tests -v`.

## Nächste sinnvolle Schritte (Vorschläge, keine Aufträge)

1. Gemeinsame Host-Erkennung (alter + neuer Trade-Host) in `shared/` ergänzen
   und Eryzil/Jaymes damit auf `pathofexile2.com` heben.
2. Ein kleines kombiniertes CLI-Skelett bauen: Watch-Profile aus Eryzil-Format
   lesen → REST-Polling mit Appello-Rate-Limit-Pacing → scalpel-Filter
   (Median/MAD) → Alerts in das gemeinsame SQLite-Schema schreiben.
3. Lizenzen der vier Projekte ohne LICENSE-Datei mit den Autoren klären.
4. `merlin293`-Release-EXE herunterladen und Verhalten/Persistenz real prüfen
   (nur falls gewünscht; kein Quellcode vorhanden).
5. Runde-2-Ergänzungen als optionale nächste Schritte: `shared/merged_schema.sql`
   um Arbiter-Markt-Tabellen (`digest_markets`, `orderbook*`, `league_daily`) und
   Exilium-Snapshots (`snapshots`, `market_lines`) erweitern; Oracle-Item-Parser
   (EN/RU) und Stat-Filter für Preis-Check/Filter in Python nutzbar machen.
