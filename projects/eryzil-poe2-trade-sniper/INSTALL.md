# How to Install PoE2 Trade Sniper

PoE2 Trade Sniper is a local Python/Streamlit app. It runs on your own computer in a browser tab and does not need Path of Exile account login.

## Easy Windows start

1. Install Python 3.11 or newer from [python.org](https://www.python.org/downloads/).
2. During installation, check **Add Python to PATH**.
3. Download or clone the PoE2 Trade Sniper repository.
4. Double-click `Start-PoE2-Trade-Sniper.bat`.
5. Wait for dependencies to install.
6. The app opens at [http://localhost:8501](http://localhost:8501).

The first launch may take longer because the launcher creates `.venv` and installs the required Python packages. Later launches should be faster.

If something goes wrong, the terminal window stays open so you can read the message.

## Windows beginner setup

Use these manual steps if you prefer typing the commands yourself or if the easy launcher does not work.

1. Install Python 3.11 or newer from [python.org](https://www.python.org/downloads/).
2. During installation, check **Add Python to PATH**.
3. Download or clone the PoE2 Trade Sniper repository.
4. Open PowerShell in the project folder.
   - In File Explorer, open the folder that contains `app.py`.
   - Click the address bar at the top.
   - Type `powershell`.
   - Press Enter.
5. Create a virtual environment:

   ```powershell
   python -m venv .venv
   ```

6. Activate it:

   ```powershell
   .venv\Scripts\activate
   ```

   If PowerShell blocks activation, run this once in the same PowerShell window:

   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   .venv\Scripts\activate
   ```

7. Install dependencies:

   ```powershell
   pip install -r requirements.txt
   ```

8. Run the app:

   ```powershell
   python -m streamlit run app.py
   ```

## How to open the app

The browser should open automatically.

If it does not, open this address manually:

[http://localhost:8501](http://localhost:8501)

## First setup inside the app

1. Open [https://www.pathofexile.com/trade2](https://www.pathofexile.com/trade2).
2. Create a trade search.
3. Copy the official trade search URL.
4. Paste it into a watch profile.
5. Set your max price.
6. Enable monitoring.

## Testing profile import

You can test the import screen with:

```text
samples/sample_watch_profiles.json
```

This file contains fake/demo data only. The example profiles are disabled by default because their trade URLs are placeholders. Replace the placeholder URLs with your own official saved-search URLs before enabling them.

## How to stop the app

1. Go back to PowerShell.
2. Press `Ctrl + C`.

## How to start it again later

Easy way:

1. Open the project folder.
2. Double-click `Start-PoE2-Trade-Sniper.bat`.

Manual way:

1. Open PowerShell in the project folder.
2. Activate the virtual environment:

   ```powershell
   .venv\Scripts\activate
   ```

3. Run the app:

   ```powershell
   python -m streamlit run app.py
   ```

## Troubleshooting

### `python is not recognized`

Python is not on your PATH.

Fixes:

- Reinstall Python from [python.org](https://www.python.org/downloads/).
- During setup, check **Add Python to PATH**.
- Close and reopen PowerShell after installing.
- Try `py -m streamlit run app.py` if `python` still does not work.

### `streamlit is not recognized`

Use Python to run Streamlit:

```powershell
python -m streamlit run app.py
```

Also make sure dependencies were installed:

```powershell
pip install -r requirements.txt
```

### Port 8501 already in use

Another Streamlit app may already be running.

Fixes:

- Close the other PowerShell window.
- Press `Ctrl + C` in the old app window.
- Or run on another port:

  ```powershell
  python -m streamlit run app.py --server.port 8502
  ```

### Dependencies failed to install

Try upgrading pip:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If the error mentions a network problem, check your internet connection and try again.

### Trade site rate limited

The official trade site can ask the app to wait before checking again. PoE2 Trade Sniper respects `Retry-After` headers and shows a warning/rate-limited state. Wait for the cooldown, then try again later.

### App opens but no profiles exist yet

That is normal on first run. Create your first watch profile:

1. Open PoE2 Trade.
2. Create a search.
3. Copy the official trade URL.
4. Paste it into **Watch Profiles → Create watch profile**.

## Safety note

PoE2 Trade Sniper is read-only.

- It does not control the game client.
- It does not auto-whisper.
- It does not auto-buy.
- It does not click anything.
- It does not store Path of Exile account credentials.
