# PoE2 Trade Sniper

A Chrome/Brave extension that optimizes the [Path of Exile 2 trade site](https://www.pathofexile.com/trade2/) for live search sniping. Display-only modifications — no automated interaction with the website or game.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## What It Does

- **Strips the page to bare bones** — removes logo, footer, language selector, news banner, and background images for a minimal, fast-loading layout
- **Blocks item art images** — the `/gen/image/` requests that load per listing are blocked via `declarativeNetRequest`, reducing bandwidth on each new result
- **Makes the Travel to Hideout button huge** — large green button, impossible to miss or misclick
- **Flashes new live search results** — yellow flash animation when new listings appear
- **Desktop notifications** — browser notification with "New listing!" when the tab is not in focus
- **Highlights confirmation popups** — if a contested-item dialog appears, the confirm button is outlined in green and focused
- **Styled live search button** — larger, bolder, clearly visible activate/deactivate states
- **Easy on/off toggle** — click the extension icon to enable/disable; page refreshes automatically

## What It Does NOT Do

- Does not click any buttons or interact with the page on your behalf
- Does not send any requests to GGG servers (search, trade API, or otherwise)
- Does not read, extract, or transmit any data from the page
- Does not modify the game client or its files
- Does not automate any actions — all trading actions (searching, clicking Travel to Hideout, accepting trades) remain manual
- Does not connect to any external servers

## Install

1. Download or clone this repo
2. Open `chrome://extensions` (or `brave://extensions`)
3. Enable "Developer mode"
4. Click "Load unpacked" and select this folder
5. Navigate to the PoE2 trade site and the extension activates automatically

## Toggle

Click the extension icon in your browser toolbar to turn it on or off. The page refreshes after toggling.

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension manifest (Manifest V3) |
| `content.js` | Content script — DOM stripping, result watching, notifications |
| `styles.css` | All visual modifications (gated behind `html.sniper-enabled`) |
| `background.js` | Service worker — toggle state, badge, ruleset sync |
| `rules.json` | `declarativeNetRequest` rules (blocks item art images only) |
