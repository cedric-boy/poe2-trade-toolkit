# Gefundene Filter und Regeln (je Repo, mit Datei/Zeile)

Katalog aller Preis-, Mod-, Item-, Ausschluss-, Preisband-, Underpriced-,
Such-URL- und Seen-Filter. Zeilenangaben beziehen sich auf die Kopien unter
`projects/`.

## 1. Appello POE2 Trade Watch

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Preisdeckel je Währung (`maxPrice`) | Pro Währung (z. B. `chaos`, `divine`, `exalted`) ein numerischer Cap; sobald mind. ein Cap gesetzt ist, werden Listings anderer Währungen abgelehnt; `amount > cap` → Reject | `extension/lib/filter.js:8,10-47` (DEFAULT_RULES `:8`, `currencyCaps` `:10-19`, `evaluate` `:22-50`); `extension/background.js:23`; Popup-Felder `extension/popup.js:33-46` |
| Account-Ausschlussliste (`excludeAccounts`) | Vergleich gegen vollen `name#tag` oder Basisname vor `#` (case-insensitive) | `extension/lib/filter.js:32-40` |
| Kein Preis | Wenn Caps aktiv und Listing ohne Preis → Reject | `filter.js:41-42` |
| Item-/Mod-/Kategorie-Filter | Keine eigenen; kommen aus der Trade-Such-Query des Tabs (URL-Dekodierung) | `extension/content.js:13-46,67-86` |
| Seen-Set | Pro Tab `seen[]`, begrenzt auf letzte 800 IDs; neue IDs nur per Diff; auch Live-WS-IDs | `extension/background.js:316-326,374-388` |
| Cooldown | Mindestabstand zwischen Teleports, Default 7000 ms; pro Zyklus nur eine Aktion | `background.js:17,303-310` |
| Dry-Run | `autoTeleport:false` → nur Log „would-teleport“ | `background.js:16,298-302` |
| Rate-Limit-Pacing / 429 | Header-basiertes Pacing; 429 globaler Penalty 300 s + 10 s Puffer, Eskalation ×1–×4 max. 7200 s; max. 9 Search-POSTs/min | `background.js:26,165-215,500-510` |
| Live-Search-Fallback | WS nur neuer Host; Close 1013 → WS aus + Polling, 1012 → 30 s, sonst Backoff | `content.js:130-131`, `background.js` WS_EVENT (ca. 603-642) |

## 2. merlin293 PoE2 Live-Search-Sniper

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| URL-Aktivierung | Einzelne Such-URLs per Checkbox an/aus, Bulk an/aus | `README.md` (Key Features: URL Management) |
| Tag-Filter | URL-Liste nach Tags filtern; Sortierung nach Tag/Account/Klicks/letztem Check | `README.md` |
| Rate-Limit-Filter | „Reservoir-System“ aus GGG-Headern, Mindest-Click-Intervall, Check-Intervall | `README.md` (Sophisticated Rate Limiting) |
| Preis-/Mod-Filter | Keine dokumentiert | `README.md` |

## 3. MrW Overlay PoE2

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Trade-/Markt-Suche (`EvaluateRequest`) | Name, BaseType, Rarity, Status, Stats (min/max/weight), Stat-Gruppen (and/if/not/count…), Filter (group/id/min/max/option/input), Sort/SortDir, Sprache | `internal/trade/evaluate.go:17-53` |
| Gespeicherte Suchen | Max. 100 Suchen, 20 Ordner; „narrows“-Prüfung (Item/Stat/Filter nötig, Rarity allein zählt nicht) | `internal/overlay/searches.go:18-19,22-28,80-114` |
| Lootfilter-Wertschwelle | `MinValue` + `MinValueUnit` (exalted/chaos/divine), `ThresholdOff`, `FilterMode` hide/dim/show_only | `internal/filter/config.go:127-139` |
| Wertgruppen | Bis 12 `ItemGroups`: Mode show/hide/value mit eigenem `ThresholdValue`/`ThresholdUnit` | `internal/filter/config.go:24-39,99-100,159-161` |
| Item-Listen / Whitelist | `Whitelist[]`, `HiddenItems[]` (+ `HiddenOff`), `HideExalt`, `HideGold` | `internal/filter/config.go:117-125,155-158` |
| Seltenheits-/Tier-Filter | `IncludeGear`, `T5RareTier`, `RareJewelTier`, `QualityThreshold`, Tier-Slider (Hide/Off) | `internal/filter/config.go:73-93,133-141` |
| Rate-Limit-Limiter | Budget-Anteil 0…1 der IP-/Account-Quota, Seed-Regeln Search `5:10:60,15:60:300,30:300:1800,600:21600:3600`, Fetch `12:4:10,16:12:300,50:300:300,1000:21600:1800` | `internal/trade/ratelimit.go:28-81,382-383` |
| Live-Search-Grenzen | Max. 20 gleichzeitige Live-Suchen, 50 neueste Listings je Suche, `seen`-Map | `internal/trade/live.go:26-29,90,503-531` |
| Kein Mod-Filter im Sniping-Sinn | Live-Suche nutzt gespeicherte `EvaluateRequest`-Suchen; kein Schwellen-/Median-Filter | `internal/app/live_service.go:154-261`, `internal/trade/live.go` |

## 4. scalpel-deals

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Preisband | `minPriceDivine` / `maxPriceDivine` je Watch | `src/types.ts:12-13`; `src/monitor.ts:64-68` |
| Underpriced Perzentil | Flag, wenn `price < median` und `price <= percentile` (Default 0.15) | `src/valuation.ts:34-40,76-92` |
| Underpriced MAD | Flag, wenn `price < median − k·1.4826·MAD` (Default k=2.5) | `src/valuation.ts:42-46,82-88` |
| Underpriced Multiplikator | Flag, wenn `price < multiplier × median` (Default 0.6) | `src/valuation.ts:47-49,89-91` |
| Mindest-Stichprobe | Keine Flags unter `minSamples` (Default 8) | `src/valuation.ts:50-52,79-81` |
| Mod-Filter / Score | Gewichtete Mod-Texte (`text`, `weight`, `required`); `missingRequired` verwirft Listing; Score/maxScore | `src/valuation.ts:94-122`; `src/types.ts:9`; `src/monitor.ts:155-160` |
| Preisband-/Item-Suche | `watchToSearchItem`: Name (nur Unique), BaseType, ItemClass, Rarity, Stat-Prioritäten, `listedTime`, similarItems/upgradeSearch | `src/watch-query.ts:4-18` |
| Seen-IDs | Pro Watch `seenIds[]` (Cap 400), neue Listings nur einmal | `src/monitor.ts:141-146`; `src/persist.ts:13,52-59` |
| Notify-Cooldown | `notifyCooldownMs` je Watch (Default 120 s) | `src/types.ts:19,97`; `src/monitor.ts:162-165` |
| Alarm-Feed-Cap | Max. 80 Alerts, Preis-Historie 200 Werte | `src/monitor.ts:15`; `src/persist.ts:12-14` |
| Rate-Limit-Backoff | 429/Retry-After → exponentieller Backoff bis 5 min; Mindestintervall 60 s (min. 15 s erzwungen) | `src/monitor.ts:28-31,110-112,201-205,226` |

## 5. Eryzil PoE2 Trade Sniper

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Such-URL-Validierung | Nur `https://www.pathofexile.com/trade2/search/poe2/<league>/<query>` | `poe2_trade_sniper/trade_client.py:14-15,33-40` |
| Preisdeckel | Pro Profil `max_price` (≥0) + Währung | `database.py:48-49`; `trade_client.py:125,204-219` |
| Währungs-Filter | Exakte Übereinstimmung `price.currency == configured_currency` (keine Umrechnung; Liste in `currencies.py`) | `trade_client.py:210`; `currencies.py:8-20` |
| Aktiv/Inaktiv | `enabled` je Profil; nur fällige (`next_check_at <= now`) und mit `search_url` | `database.py:52,197-203`; `monitor.py:60-68` |
| Refresh-Intervall | `refresh_seconds` ≥ 60, durch Server-`Retry-After` verlängert | `database.py:51`; `monitor.py:68-80` |
| Tags/Notizen | `tags`, `notes` am Profil (Import/Export/Anzeige) | `database.py:55-57`; `app.py:437-480` |
| Seen / Neues Listing | Dedupe per `listings.id` (PK, `INSERT OR IGNORE`), `seen`-Flag (0/1) + „alle als gesehen“ | `database.py:68,210-267` |
| Rate-Limit-Drossel | 1,25 s Mindestabstand, `Retry-After` min. 60 s, Abbruch der Runde bei „Rate limited“ | `trade_client.py:42-55,68,79,100-101`; `monitor.py:85-88` |
| Demo-Modus | Demo-Profile/Matches ohne echte Requests | `app.py:238-326`; `database.py` settings |

## 6. henrypan16 POE Live Monitor

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Such-URL-Filter | Nur `https://pathofexile2.com/trade/search/poe2/<league>/<search>[/live]`; Bulk-Exchange abgelehnt; kaputte/abgeschnittene Query-Codes erkannt (gzip-Länge) | `SearchUrl.cs:11-47,75-101` |
| Item-Name | Aus gepacktem Suchcode (`term` oder `name` + `type`) abgeleitet | `SearchUrl.cs:49-70` |
| Kein Preis-/Mod-Filter | Suche = gespeicherte URL; App filtert nicht | `SearchTile.xaml.cs`, `Store.cs` |
| Treffer-Erkennung | WS-Frame mit `count > 0`; `auth:true` = live; Verbindungsverlust nach 45 s | `SearchTile.xaml.cs:149-168,26-34,142-180` |
| Alarm-Einstellungen | `Volume`, `Muted`, `BringToFront`, `SoundFile` | `Store.cs:15-19` |

## 7. Jaymes PoE2 Trade Sniper

| Filter | Verhalten | Beleg |
| --- | --- | --- |
| Ein/Aus-Schalter | `enabled` in `chrome.storage.local`, Badge ON/OFF, Seiten-Reload beim Umschalten | `background.js:4-40` |
| Item-Bild-Blocker | `declarativeNetRequest` blockt `/gen/image/` (Ressourcentyp `image`) | `rules.json:1-11`; `background.js:33-40` |
| Live-Search-Erkennung | `.livesearch-btn` Text/Klassen (`cancel/stop/deactivate/active/live`) | `content.js:119-147` |
| DOM-Beobachtung | Neue `.row` in `.resultset` → Flash + Notification | `content.js:55-86` |
| Kein Preis-/Mod-/Seen-Filter | reine Anzeige | `content.js`, `README.md` |

## 8. Arbiter (`projects/arbiter-shazam-poe2-dashboard`)

- **Reprice (Preis-/Währungsvergleich):** Regel `v_H ≥ v_C* · (1 + τ)` mit `τ = 0,05`;
  nur Zeilen mit `amount > 0`, `P[currency] > 0` und `currency ∈ O` (Filteroptionen)
  werden verglichen; Fetches nur mit Headroom und 5-Min-Cache (`docs/reprice-design.md`).
- **Mod-Relaxierung:** `desktop/src/trade/relax.js` („Close-enough“ für Rares),
  Mod-Pool/Regex in `backend/app/modpool.py` und `desktop/src/trade/modsearch.js`.
- **Merchant/Stash/Strat/Arbitrage:** `merchant.js`, `stashhistory.py`,
  `stratcalc.py`, `arbitrage/{board,convert,graph,routes}.py` (Gold-Kosten,
  Mehrhop-Pfade).
- **Kein Deal-Score wie scalpel:** Kernfilter sind Preis-/Währungsvergleich,
  Arbitrage-Graph, Mod-Relaxierung; Merchant-/Stash-Auswertung.

## 9. Exilium (`projects/exilium`)

- **Margin/Floor:** `src/snipe/margin.ts` – `assessMargin` (Referenz poe.ninja),
  `assessMarginAgainstFloor` (Such-Boden = günstigstes anderes Listing derselben
  Suche, für nicht indexierbare Items wie unidentifizierte Uniques/Rares),
  `passesMarginGate` (Schwelle `minMarginPct`; unbekannte Marge passiert markiert als
  `unknownMargin`), `assessListingOnly` (keine Referenz, nie raten).
- **Such-Boden:** `src/snipe/reward-floor.ts` / `resolve-search.ts` ermitteln den
  Boden über die live eingeloggte Seite (10-min-Cache).
- **Suchbudget:** `src/snipe/search-budget.ts` – `DEFAULT_SEARCH_WINDOWS`
  `{5/10 s, 10/60 s, 40/300 s}`, `nextSearchSlot`, `pruneSearchHistory` (Headroom
  für Hand-Suchen, verhindert Multi-Minuten-Lockout).
- **Signale:** `src/signals/{mean-reversion,cross-rate,change24h,trade-plan,
  watch-eval}.ts`, `src/pricing/price-item.ts`.
- **Port:** `shared/poe2_toolkit/budget.py` (Suchfenster + Margin/Floor).

## 10. PoE2 Oracle (`projects/poe2-oracle`)

- **Item-Parser:** `crates/item-parser/src/{modifiers,roll,properties,catalog_match,
  categories}.rs` + `data/stat-matchers-{en,ru}.tsv`; liest EN/RU-Item-Text.
- **Stat-Filter:** `crates/stat-filters/src/{pseudo,tiers,weighted,better,profile,
  rank,property}.rs` + `data/mod-tiers.tsv` (RePoE/GGG-Daten, NOTICE beachten):
  Pseudo-Resistenzen, Tier-Gewichte, Waffen-DPS, Profil-/Ranking-Logik.
- **Preise/Rate-Limit:** `crates/trade-client/src/{cx,scout,rates,whisper,
  rate_limit}.rs`; CX-Digest (3-Volumen-Fenster, Liquiditäts-Schwelle 20),
  poe2scout; Header-Pacing (`X-Rate-Limit-*`/`-State`, `Retry-After`, 429 sperrt IP,
  „eine Anfrage unter Cap wartet“).
- **Port:** `shared/poe2_toolkit/rate_limits.py` (Header-Limiter + Arbiter-Headroom).

## Vergleich der Preis-/Underpriced-Ansätze

| Ansatz | Projekte | Kern |
| --- | --- | --- |
| Harter Preisdeckel je Währung | Appello, Eryzil | Listing nur akzeptiert, wenn Währung erlaubt und `amount <= cap` |
| Preisband (min/max in Divine) | scalpel-deals | Filter vor Underpriced-Prüfung |
| Median + MAD + Perzentil + Multiplikator | scalpel-deals | 3 unabhängige Flags, Mindeststichprobe 8 |
| Mod-Gewichtung mit Pflichtfeldern | scalpel-deals | `scoreMods`, `missingRequired` |
| Wertschwelle für Lootfilter | MrW | `min_value` + Einheit + Wertgruppen |
| Trade-Suchfilter (Stats/Filter) | MrW, Appello, Eryzil, henrypan16 | Query/URL-basiert, teils gespeicherte Suchen |
| Search-Floor-Margin (Such-Boden) | Exilium | Marge gegen günstigstes anderes Listing derselben Suche statt Referenz; unbekannte Marge markiert |
| Stat-/Tier-/Pseudo-Filter + Item-Parser | PoE2 Oracle | Item-Text EN/RU → Trade-Filter (Mod-Tiers, Pseudo-Resistenzen, Waffen-DPS) |
| Reprice + Arbitrage-Graph mit Gold-Kosten | Arbiter | Vergleich gegen Live-Kurse (τ=0,05), Mehrhop-Pfade, Mod-Relaxierung |
| Suchbudget / Header-Rate-Limiter | Exilium, Oracle, Arbiter, Appello, MrW | Suchfenster bzw. Header-Pacing; Ports in `shared/` |

Die portierte gemeinsame Umsetzung der reinen Filterlogik liegt in
`shared/poe2_toolkit/filters.py`; neu aus Runde 2:
`shared/poe2_toolkit/budget.py` (Suchbudget + Search-Floor-Margin, Exilium) und
`shared/poe2_toolkit/rate_limits.py` (Header-Limiter aus Oracle + Headroom aus Arbiter)
(siehe `shared/README.md`).
