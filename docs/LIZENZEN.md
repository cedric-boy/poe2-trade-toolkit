# Lizenzübersicht

Stand: 2026-12-29 (Lizenzdateien in den geklonten Repos geprüft; keine
Rechtsberatung).

| Projekt | Lizenzdatei im Repo | Lizenz | Urheber/Quelle | Pflichten / Hinweise |
| --- | --- | --- | --- | --- |
| Appello POE2 Trade Watch | **keine** | Keine Lizenzdatei → standardmäßig „all rights reserved“ | Darktenebr01 | Ohne ausdrückliche Erlaubnis ist Kopieren/Verändern/Weitergeben rechtlich unklar. Im Monorepo als Quellcode-Kopie mit Attribution belassen; vor Wiederverwendung Lizenz klären. |
| merlin293 PoE2 Live-Search-Sniper | **keine** | Keine Lizenzdatei | merlin293 | Nur README + Screenshot (kein Code). README nennt „for educational purposes and convenience“ – keine formale Lizenz. Releases (EXE) nicht Teil des Repos. |
| MrW Overlay PoE2 | `LICENSE`, `NOTICE` | **MIT** | Copyright (c) 2026 kadircelebi | MIT: Copyright- und Erlaubnistext bei Weitergabe beilegen. **NOTICE-Ausnahmen** (nicht MIT): `internal/gamesounds/files/*.mp3` (GGG-Spiel-Audio), `frontend/public/craft/data/*` (poe2db.tw-Daten; eigene `LICENSE.txt` beachten), `internal/campaign/LICENSE.path-of-levelling-2` sowie ggf. weitere in `NOTICE` genannte Dateien. |
| scalpel-deals | `LICENSE` | **MIT** (Plugin) | eniner | MIT-Pflichten beachten (LICENSE beiliegt). Läuft im Scalpel-Host; Host Scalpel ist laut Recherche **AGPL-3.0** – bei Weitergabe eines Gesamtpakets mit Host rechtliche Prüfung (AGPL) empfohlen. Abhängigkeiten: React/MIT, Vite/MIT, `@scalpelpoe/plugin-sdk` (Lizenz beim Paket prüfen). |
| Eryzil PoE2 Trade Sniper | `LICENSE` | **MIT** | Eryzil-GitHub | MIT-Pflichten beachten (LICENSE liegt im Projekt). Abhängigkeiten: Streamlit (Apache-2.0), requests (Apache-2.0), plyer (MIT). Enthält `assets/notification.wav`. |
| POE Live Monitor (henrypan16) | **keine** | Keine Lizenzdatei | henrypan16 | Ohne Lizenz: alle Rechte vorbehalten. Enthält WebView2-Referenz (Microsoft-WebView2-Lizenz) und Inno-Setup-Skript; App-Assets (`app.ico`, `divineorb.png`, `docs/*`). |
| PoE2 Trade Sniper (Jaymes) | **keine** | Keine Lizenzdatei | JaymesTMorris | Nur 7 kleine Dateien; ohne Lizenz rechtlich unklar. |
| **Neu: Root-Dateien** (`README.md`, `docs/*`, `shared/*`, Root-`LICENSE`) | Root-`LICENSE` | **MIT** (nur neue Dateien) | PoE2 Trade Toolkit contributors, 2026 | Der Root-`LICENSE` stellt klar, dass MIT **nur** für die neuen Dateien gilt; `projects/*` behalten ihre Original-Lizenzen. |

## MIT-Pflichten (Kurzfassung)

Bei Weitergabe von MrW Overlay, scalpel-deals und Eryzil (sowie der neuen
Dateien) müssen jeweils Urheberrechtsvermerk und MIT-Erlaubnistext beiliegen.
Die Original-`LICENSE`-Dateien sind in den jeweiligen `projects/`-Ordnern
enthalten. Beim MrW Overlay ist zusätzlich die `NOTICE` mit den ausgenommenen
Fremd-Assets zu beachten.

## Projekte ohne Lizenzdatei

Vier Projekte haben keine `LICENSE`-Datei (Appello, merlin293, henrypan16,
Jaymes). Sie sind hier unverändert als Quellcode-Kopien mit Quellenangabe
(`docs/PROVENANCE.md`) enthalten. **Ohne Genehmigung des Autors** darf man
rechtlich streng genommen nichts weiterverbreiten/verändern; dies ist ein
offener Punkt vor einer produktiven Nutzung.

## Namens-/Markenrechte

Path of Exile 2, GGG-Assets, poe2db.tw-Daten und NeverSink-Filter (im
MrW-Overlay) gehören ihren jeweiligen Rechteinhabern; die Lizenzen der
Originalprojekte decken diese Fremdinhalte teils ausdrücklich nicht ab (siehe
`projects/mrw-overlay-poe2/NOTICE`).
