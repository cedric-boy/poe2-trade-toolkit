# PoE2 Trade Sniper v1.0.0

PoE2 Trade Sniper is a local, read-only trade watchlist tool for official Path of Exile 2 saved trade-search URLs. You create searches on the official trade site, paste saved-search URLs into the app, set price rules, and get notified when matching listings appear.

Created by [Eryzil](https://github.com/Eryzil-GitHub).

If you like the project, feel free to follow me on GitHub for future tools and creations.

> **Read-only by design.** PoE2 Trade Sniper never controls the game client, sends whispers, clicks, makes purchases, or stores account credentials.

## Features

- Monitor user-created official PoE2 saved trade-search URLs.
- Create, edit, duplicate, import, and export watch profiles.
- Set separate price ceilings, leagues, currencies, notes, and tags per watch profile.
- Run manual checks or background monitoring while Streamlit remains running.
- Respect trade-site rate limits and `Retry-After` headers.
- Store local watch profiles and match history in SQLite.
- Mark matches as seen, filter unseen matches, and clear local match history.
- Desktop notification and optional sound alert for new matches.
- Demo Mode for clean screenshots and public presentations without real trade-site requests.
- No Path of Exile login, cookies, passwords, session tokens, or account credentials.

## Screenshots

Add public-release screenshots to the [`screenshots`](screenshots/) folder.

When sharing screenshots, avoid exposing personal account names, whisper text, private searches, or other sensitive details. Demo Mode is recommended for public screenshots.

## Installation

For the full beginner-friendly Windows setup, see [INSTALL.md](INSTALL.md).

### Easy Windows start

1. Download or clone the repository.
2. Double-click `Start-PoE2-Trade-Sniper.bat`.
3. Wait for dependencies to install.
4. The app opens at [http://localhost:8501](http://localhost:8501).

The first launch may take longer because the launcher creates the local Python environment and installs dependencies.

Quick summary:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m streamlit run app.py
```

Then open [http://localhost:8501](http://localhost:8501) if the browser does not open automatically.

## Usage

1. Open the official PoE2 trade site: [pathofexile.com/trade2](https://www.pathofexile.com/trade2).
2. Create a trade search manually on the official site.
3. Copy the official saved-search URL from your browser.
4. In PoE2 Trade Sniper, open **Watch Profiles**.
5. Create a watch profile, paste the URL, choose your league and currency, and set your max price.
6. Use **Dashboard → Check selected profiles** for a manual check.
7. To keep monitoring while playing, enable **Settings → Background monitoring**.

The app can keep checking while the browser tab is minimized or closed, but the Streamlit/PowerShell process must stay running.

## Demo Mode

Demo Mode is intended for screenshots, README images, public previews, and Reddit/GitHub presentation.

When Demo Mode is enabled:

- The dashboard shows fake watch profiles and fake matches.
- Fake sellers such as `DemoSeller#1234`, `AldurTrader#0001`, and `ExampleExile#7777` are used.
- No real trade-site requests are made.
- No real seller names or real listings are shown.

Turn Demo Mode on or off in **Settings**.

## Sample import file

You can test the watch profile import feature with:

[`samples/sample_watch_profiles.json`](samples/sample_watch_profiles.json)

The sample contains fake/demo watch profiles only. It does not include real seller names, account data, credentials, cookies, tokens, local paths, or private information.

The sample profiles are disabled by default because their trade URLs are safe placeholders. Replace each placeholder with your own official saved-search URL before enabling background checks.

## Safety / ToS boundaries

PoE2 Trade Sniper is intentionally limited to read-only trade watching.

- Uses official saved trade-search URLs.
- No auto-whispering.
- No auto-clicking.
- No auto-buying.
- No game-client interaction.
- No in-game overlay.
- No account login.
- No credential, password, cookie, or token storage.
- No attempt to bypass rate limits.

Every trade action remains fully manual and user-controlled. Users are responsible for reviewing and following the current Path of Exile Terms of Use and applicable trade-site policies.

## Roadmap

- Package the app as a beginner-friendly Windows executable.
- Add optional listing-history search and filtering.
- Add more diagnostics for trade-site cooldowns and request failures.
- Add automated tests for official-response parsing and database migrations.
- Improve screenshot assets for the public GitHub page.

## Project structure

- `Start-PoE2-Trade-Sniper.bat` — double-click Windows launcher
- `scripts/start_windows.ps1` — beginner-friendly Windows setup/start helper
- `samples/sample_watch_profiles.json` — fake/demo import example
- `app.py` — Streamlit interface
- `poe2_trade_sniper/database.py` — SQLite storage
- `poe2_trade_sniper/trade_client.py` — official-site read-only requests
- `poe2_trade_sniper/monitor.py` — background monitoring
- `poe2_trade_sniper/alerts.py` — notification and sound helpers
- `assets/notification.wav` — local notification sound
- `.streamlit/config.toml` — app theme

## Contributing

Bug reports and feature ideas are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Any contribution must preserve the read-only/no-automation safety boundaries.

## Disclaimer

PoE2 Trade Sniper is an unofficial community tool and is not affiliated with or endorsed by Grinding Gear Games.

Path of Exile 2 and related names belong to Grinding Gear Games.

The app is read-only and does not automate gameplay, trading actions, whispers, clicks, purchases, or account access. Official trade endpoints may change, rate-limit, or reject requests. This software is provided as-is, without warranty.
