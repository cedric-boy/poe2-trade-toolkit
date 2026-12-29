# shared/ — gemeinsame Bausteine (NEU)

Alles in diesem Ordner ist **neu** für das Monorepo und steht unter MIT (siehe
Root-`LICENSE`). Die Logik ist aus den Originalprojekten extrahiert, nicht
erfunden; jede Funktion nennt ihre Quelle im Docstring.

| Datei | Zweck | Herkunft der Logik |
| --- | --- | --- |
| `poe2_toolkit/filters.py` | Python-Bibliothek: Preisdeckel je Währung, Account-Ausschluss, Währungs-Normalisierung, Preisband, Median/MAD/Perzentil-Underpriced-Erkennung, Mod-Score, begrenztes SeenSet | appello (`extension/lib/filter.js`), eryzil (`poe2_trade_sniper/database.py`), scalpel-deals (`src/valuation.ts`, `src/monitor.ts`) |
| `tests/test_filters.py` | Unit-Tests (unittest, keine Abhängigkeiten) | Tests sind neu; Zahlenbeispiele aus `scalpel-deals/src/valuation.test.ts` |
| `merged_schema.sql` | Vorgeschlagenes gemeinsames SQLite-Schema (Watch-Profile, Listings, Preis-Historie, Alerts, Settings) | Eryzil-Schema + scalpel-Felder + appello/eryzil-Seen-Logik; **Entwurf** |

## Tests ausführen

```bash
cd shared
python -m unittest discover -s tests -v
```

oder mit `PYTHONPATH=shared`.

## Abgrenzung Original vs. neu

- **Original:** alles unter `projects/<projekt>/` (unverändert kopiert, nur `.git` entfernt).
- **Neu:** Root-README, `docs/`, `shared/`, Root-`LICENSE`, Root-`.gitignore`.
- Das Schema in `merged_schema.sql` ist ein Vorschlag für eine spätere
  Integration; kein Originalprojekt nutzt es bereits.
