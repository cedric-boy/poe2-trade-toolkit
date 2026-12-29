<p align="center">
  <img src="docs/icon.png" alt="" width="128">
</p>

<h1 align="center">POE Live Monitor</h1>

<p align="center">
  Watch up to 10 Path of Exile 2 live trade searches in one window, and see a new listing the moment it appears.
</p>

<p align="center">
  <a href="https://github.com/henrypan16/poe2-live-monitor/releases/latest"><img src="https://img.shields.io/github/v/release/henrypan16/poe2-live-monitor?label=Download&color=D9A441" alt="Download the latest release"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" alt=".NET 10">
  <img src="https://img.shields.io/badge/C%23-WPF-68217A" alt="C# and WPF">
  <img src="https://img.shields.io/badge/WebView2-Edge-0C7D9D" alt="WebView2">
</p>

![Four live searches side by side on the trade site](docs/grid.png)

POE Live Monitor is a desktop shell around the official
[Path of Exile 2 trade site](https://pathofexile2.com/trade/search/poe2). You search on the real site; the app keeps
the searches side by side, watches them, and gets your attention when something matches.

## Features

- **10 searches at once.** Each runs in its own tile, usable at that size. Click its title bar to expand it.
- **Alerts you will notice.** A match plays a sound, shows a pop-up, flashes the taskbar button and pulses the tile.
  You can use your own sound file.
- **Straight to the item.** The matching search opens in full view, scrolled to the new listing, which is highlighted.
- **Saved searches.** Keep searches under a name, then reopen, copy, rename or share them by URL.
- **Add from URL.** Paste a search link; it is checked before it opens.
- **Connection warnings.** A red dot and a warning sound tell you when a search has stopped being monitored.
- **Come to front (optional).** Raises the app over other windows on a match, without taking your keyboard.

The app only watches and alerts. It never clicks, buys or travels for you.

When a match arrives, its search opens with the new listing outlined in gold:

![A search in full view with the new listing outlined in gold](docs/match.png)

## Install

**[Download the latest version](https://github.com/henrypan16/poe2-live-monitor/releases/latest)** and run
`POE-Live-Monitor-Setup-<version>.exe`.

- Needs 64-bit Windows 10 (version 1809 or later) or Windows 11. Everything else is included or installed for you.
- Installs for your account only, so it needs no administrator rights.
- To update, run a newer installer over the old version. Your saved searches and login are kept.

> [!NOTE]
> The installer is not code-signed, so Windows may show "Windows protected your PC". To continue, choose
> **More info**, then **Run anyway**.

## How to use it

1. Press **New search** and sign in to the trade site. All tiles share the login.
2. Fill in the form, search, then press **Activate Live Search** on the page. The tile's dot turns green.
3. Press the save icon to keep the search. Saved while live, it goes live again when you reopen it.

The **…** button beside a saved search copies its URL, or duplicates, renames or deletes it.

> [!TIP]
> Run the game in windowed fullscreen. Exclusive fullscreen can hide the pop-ups, leaving only the sound.

## Built with

| Technology | Used for |
| --- | --- |
| [C#](https://learn.microsoft.com/dotnet/csharp/) on [.NET 10](https://dotnet.microsoft.com/) | The application |
| [WPF](https://learn.microsoft.com/dotnet/desktop/wpf/) | Windows, tiles, dialogs and alert animations |
| [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) | Showing the trade site inside each tile |
| [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/) | Reading matches from the page's own live-search WebSocket |
| JavaScript | Scrolling to a new listing and highlighting it |
| Win32 and DWM APIs | Themed title bars, taskbar flashing and raising the window |
| System.Text.Json | Storing saved searches and settings |
| [Inno Setup](https://jrsoftware.org/isinfo.php) | The installer |

WebView2 is the only NuGet package.

## How it works

The trade page opens a WebSocket for each live search. The app listens to that traffic through WebView2's DevTools
events, so it makes no trade requests of its own.

| File | Role |
| --- | --- |
| `MainWindow.xaml.cs` | Tiles, saved searches and alerts |
| `SearchTile.xaml.cs` | One trade page: match detection and connection state |
| `jump.js` | Finds, scrolls to and highlights the new listing |
| `SearchUrl.cs` | Checks search links and reads the item name from them |
| `TileGrid.cs` | Grid and expanded layouts |

If the site changes, look first at `SearchTile.OnSocketFrame` for missed matches, and at `jump.js` for highlighting.

## Build from source

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0).

```
git clone https://github.com/henrypan16/poe2-live-monitor.git
cd poe2-live-monitor
dotnet run -c Release
```

To build the installer, also install [Inno Setup](https://jrsoftware.org/isinfo.php) 7 and run:

```
powershell -ExecutionPolicy Bypass -File installer\build.ps1
```

It is written to `artifacts`. The version number comes from `PoeLiveMonitor.csproj`.

## Your data

Saved searches, settings and the browser profile with your login stay on your computer, in
`%LOCALAPPDATA%\POE Live Monitor`. Uninstalling keeps that folder; delete it to remove
everything or reset the app.

## Disclaimer

This is an unofficial fan project, not affiliated with or endorsed by Grinding Gear Games. Path of Exile and its artwork
belong to Grinding Gear Games.
