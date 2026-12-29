"""Streamlit user interface for PoE2 Trade Sniper."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from html import escape
from typing import Any

import streamlit as st

from poe2_trade_sniper import database as db
from poe2_trade_sniper.alerts import notify, play_sound
from poe2_trade_sniper.currencies import CURRENCIES, currency_label
from poe2_trade_sniper.monitor import BackgroundMonitor
from poe2_trade_sniper.trade_client import TradeClient, TradeError, parse_search_url


APP_NAME = "PoE2 Trade Sniper"
APP_VERSION = "1.0.0"
CREATOR = "Eryzil"
CREATOR_GITHUB = "https://github.com/Eryzil-GitHub"
OFFICIAL_TRADE_URL = "https://www.pathofexile.com/trade2"
LEAGUES = ["Runes of Aldur", "HC Runes of Aldur", "Standard", "Hardcore"]


st.set_page_config(page_title=APP_NAME, page_icon="🎯", layout="wide")
db.initialise()

st.markdown(
    """
    <style>
      :root {
        --bg: #080C11; --surface: #101820; --surface-2: #16212B; --surface-3: #1D2A36;
        --border: #2A3A4A; --text: #F8FAFC; --text-soft: #D5DCE5; --muted: #A7B0BE;
        --accent: #D6A84F; --accent-hover: #E5BC67; --accent-text: #0B0F14;
        --danger: #EF4444; --success: #22C55E; --warning: #F59E0B;
      }
      .stApp { background: var(--bg); color: var(--text); }
      header[data-testid="stHeader"], [data-testid="stToolbar"], [data-testid="stDecoration"],
      [data-testid="stStatusWidget"], #MainMenu, footer { display: none !important; }
      .block-container { max-width: 1100px; padding-top: 2.35rem; padding-bottom: 4rem; }
      h1, h2, h3, h4 { color: var(--text); letter-spacing: -0.025em; }
      h2 { margin-top: 1.65rem; }
      p { color: var(--text-soft); }
      a { color: var(--accent); }
      label, div[data-testid="stWidgetLabel"] p { color: var(--text-soft) !important; font-weight: 650; }
      div[data-testid="stCaptionContainer"] p, .stCaption { color: var(--muted) !important; line-height: 1.5; }

      .hero-title { color: var(--text); font-size: 2.45rem; font-weight: 780; line-height: 1.1; }
      .hero-copy { color: var(--muted); font-size: 1rem; line-height: 1.6; margin: .65rem 0 1.25rem; max-width: 850px; }
      .safety-note { background: rgba(214,168,79,.07); border: 1px solid rgba(214,168,79,.24);
        border-left: 3px solid var(--accent); border-radius: 10px; color: var(--text-soft);
        line-height: 1.55; margin-bottom: 1.35rem; padding: .82rem 1rem; }
      .section-copy { color: var(--muted); font-size: .86rem; line-height: 1.5; margin: -.45rem 0 .85rem; }
      .subtle-link a { color: var(--accent); font-weight: 700; text-decoration: none; }
      .subtle-link a:hover { color: var(--accent-hover); text-decoration: underline; }

      div[data-testid="stMetric"] { background: var(--surface); border: 1px solid var(--border);
        border-radius: 12px; padding: .86rem 1rem; }
      div[data-testid="stMetric"] label, div[data-testid="stMetric"] label p { color: var(--muted) !important; font-size: .78rem; }
      div[data-testid="stMetricValue"] { color: var(--text); font-size: 1.55rem; }
      div[data-testid="stForm"] { background: var(--surface); border: 1px solid var(--border);
        border-radius: 12px; padding: 1.15rem; }
      div[data-testid="stVerticalBlockBorderWrapper"] { border-color: var(--border) !important;
        background: var(--surface); border-radius: 12px; }

      .stTabs [data-baseweb="tab-list"] { border-bottom: 1px solid var(--border); gap: 1.35rem; }
      .stTabs [data-baseweb="tab"] { color: var(--muted); font-weight: 700; padding-left: 0; padding-right: 0; }
      .stTabs [data-baseweb="tab"] p { color: inherit !important; }
      .stTabs [aria-selected="true"] { color: var(--text) !important; }
      .stTabs [data-baseweb="tab-highlight"] { background-color: var(--accent); }

      .stButton > button[kind="primary"], .stFormSubmitButton > button[kind="primary"],
      div[data-testid="stFormSubmitButton"] button[kind="primary"] {
        background: var(--accent); border-color: var(--accent); color: var(--accent-text) !important; font-weight: 800;
      }
      .stButton > button[kind="primary"]:hover, .stFormSubmitButton > button[kind="primary"]:hover,
      div[data-testid="stFormSubmitButton"] button[kind="primary"]:hover {
        background: var(--accent-hover); border-color: var(--accent-hover); color: var(--accent-text) !important;
      }
      .stButton > button[kind="primary"] p, .stFormSubmitButton > button[kind="primary"] p,
      div[data-testid="stFormSubmitButton"] button[kind="primary"] p {
        color: var(--accent-text) !important; font-weight: 800 !important;
      }
      .stButton > button:not([kind="primary"]), .stLinkButton > a,
      div[data-testid="stDownloadButton"] button {
        background: var(--surface-2); border: 1px solid var(--border); border-radius: 9px;
        color: var(--text-soft) !important; font-weight: 650;
      }
      .stButton > button:not([kind="primary"]) p, .stLinkButton > a p,
      div[data-testid="stDownloadButton"] button p { color: var(--text-soft) !important; }
      .stButton > button:not([kind="primary"]):hover, .stLinkButton > a:hover,
      div[data-testid="stDownloadButton"] button:hover {
        background: var(--surface-3); border-color: #41566C; color: var(--text) !important;
      }
      button:disabled, button[disabled] { background: var(--surface-2) !important; border-color: var(--border) !important;
        color: #778291 !important; cursor: not-allowed !important; opacity: .55 !important; }
      button:disabled p, button[disabled] p { color: #778291 !important; }
      [class*="st-key-delete_"] button, [class*="st-key-danger_"] button {
        border-color: rgba(239,68,68,.6) !important; color: #FCA5A5 !important;
      }
      [class*="st-key-delete_"] button p, [class*="st-key-danger_"] button p { color: #FCA5A5 !important; }
      [class*="st-key-delete_"] button:hover, [class*="st-key-danger_"] button:hover {
        background: rgba(239,68,68,.12) !important; border-color: var(--danger) !important;
      }

      div[data-baseweb="input"], div[data-baseweb="base-input"],
      div[data-baseweb="select"] > div, div[data-baseweb="textarea"] {
        background: var(--surface-2) !important; border-color: var(--border) !important;
      }
      input, textarea, div[data-baseweb="select"] span {
        color: var(--text) !important; -webkit-text-fill-color: var(--text) !important;
      }
      input::placeholder, textarea::placeholder {
        color: var(--muted) !important; opacity: 1 !important; -webkit-text-fill-color: var(--muted) !important;
      }
      div[data-baseweb="input"]:focus-within, div[data-baseweb="base-input"]:focus-within,
      div[data-baseweb="select"] > div:focus-within, div[data-baseweb="textarea"]:focus-within {
        border-color: var(--accent) !important; box-shadow: 0 0 0 1px rgba(214,168,79,.4) !important;
      }
      [data-baseweb="tag"] { background: var(--surface-3) !important; border: 1px solid rgba(214,168,79,.7) !important; }
      [data-baseweb="tag"] *, [data-baseweb="tag"] span, [data-baseweb="tag"] div,
      [data-baseweb="tag"] p { color: #F0C96F !important; -webkit-text-fill-color: #F0C96F !important; }
      [data-baseweb="tag"] svg { fill: #F0C96F !important; }

      .info-card, .developer-card, .demo-banner { background: var(--surface); border: 1px solid var(--border);
        border-radius: 12px; padding: 1rem; }
      .info-card h4 { margin: 0 0 .45rem; }
      .info-card ol { color: var(--text-soft); margin-bottom: 0; padding-left: 1.25rem; }
      .info-card li { margin: .25rem 0; }
      .demo-banner { border-color: rgba(214,168,79,.35); background: rgba(214,168,79,.07);
        color: var(--text-soft); margin: .35rem 0 1rem; }

      .watch-table-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
        overflow: hidden; margin-top: .45rem; }
      .watch-table { border-collapse: collapse; width: 100%; }
      .watch-table th { background: var(--surface-2); color: var(--text-soft); font-size: .72rem;
        font-weight: 800; letter-spacing: .045em; padding: .68rem .8rem; text-align: left; text-transform: uppercase; }
      .watch-table td { border-top: 1px solid var(--border); color: var(--text-soft); font-size: .83rem; padding: .72rem .8rem; }
      .watch-table tr:hover td { background: rgba(214,168,79,.035); }
      .watch-table a { color: var(--accent); font-weight: 700; text-decoration: none; }
      .watch-table a:hover { color: var(--accent-hover); }
      .status-badge { border: 1px solid; border-radius: 999px; display: inline-flex; font-size: .69rem;
        font-weight: 800; letter-spacing: .025em; padding: .2rem .5rem; white-space: nowrap; }
      .status-success { background: rgba(34,197,94,.09); border-color: rgba(34,197,94,.28); color: #86EFAC; }
      .status-warning { background: rgba(245,158,11,.09); border-color: rgba(245,158,11,.3); color: #FCD34D; }
      .status-danger { background: rgba(239,68,68,.09); border-color: rgba(239,68,68,.3); color: #FCA5A5; }
      .status-muted { background: rgba(156,163,175,.07); border-color: rgba(156,163,175,.22); color: #CBD5E1; }

      .match-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
        margin-bottom: .75rem; padding: .9rem 1rem; }
      .match-title { color: var(--text); font-size: .98rem; font-weight: 800; margin-bottom: .28rem; }
      .match-meta { color: var(--muted); font-size: .8rem; line-height: 1.5; }
      .match-price { color: var(--accent); font-size: 1.38rem; font-weight: 820; line-height: 1.05;
        padding-top: .1rem; text-align: right; }
      .match-price span { color: var(--text-soft); display: block; font-size: .66rem; font-weight: 800;
        letter-spacing: .06em; margin-top: .28rem; text-transform: uppercase; }
      .new-pill { background: rgba(34,197,94,.1); border: 1px solid rgba(34,197,94,.25);
        border-radius: 999px; color: #86EFAC; font-size: .66rem; font-weight: 800; padding: .14rem .42rem; }

      .monitor-panel { align-items: center; background: var(--surface); border: 1px solid var(--border);
        border-radius: 12px; display: flex; gap: .65rem; margin: .75rem 0 1rem; padding: .85rem 1rem; }
      .monitor-dot { background: var(--success); border-radius: 999px; box-shadow: 0 0 0 4px rgba(34,197,94,.12);
        height: 8px; width: 8px; }
      .monitor-dot.paused { background: var(--muted); box-shadow: none; }
      .monitor-dot.warning { background: var(--warning); box-shadow: 0 0 0 4px rgba(245,158,11,.12); }
      .monitor-title { color: var(--text); font-size: .88rem; font-weight: 800; }
      .monitor-copy { color: var(--muted); font-size: .8rem; margin-left: auto; }

      .developer-card { color: var(--muted); font-size: .87rem; line-height: 1.85; }
      .developer-card strong { color: var(--text); }
      .developer-card a { color: var(--accent); text-decoration: none; }
      .developer-card a:hover { color: var(--accent-hover); }
      .app-footer { border-top: 1px solid var(--border); color: #7F8996; font-size: .76rem;
        margin-top: 2.5rem; padding-top: 1rem; text-align: center; }
      .app-footer a { color: #AEB6C1; font-weight: 700; text-decoration: none; }
      .app-footer a:hover { color: var(--accent); }
      hr { border-color: var(--border) !important; }
    </style>
    """,
    unsafe_allow_html=True,
)


@st.cache_resource
def monitor_service() -> BackgroundMonitor:
    return BackgroundMonitor()


monitor = monitor_service()
if "background_monitoring" not in st.session_state:
    st.session_state.background_monitoring = db.get_setting("background_monitoring", "0") == "1"
if "sound_alerts" not in st.session_state:
    st.session_state.sound_alerts = db.get_setting("sound_alerts", "1") == "1"
if "demo_mode" not in st.session_state:
    st.session_state.demo_mode = db.get_setting("demo_mode", "0") == "1"

# Apply persisted settings before rendering so the dashboard status is accurate
# on the first page load after a restart. Demo Mode never makes real requests.
monitor.sound_enabled = st.session_state.sound_alerts
if st.session_state.background_monitoring and not st.session_state.demo_mode:
    monitor.start()
else:
    monitor.stop()


def set_notice(message: str, level: str = "success") -> None:
    """Save a message so it survives Streamlit's automatic rerun."""
    st.session_state.app_notice = {"message": message, "level": level}


def render_notice() -> None:
    """Show the most recent saved message until the user dismisses it.

    Streamlit reruns the script after form submits. A normal st.success() shown
    right before st.rerun() disappears almost instantly, so important feedback
    is kept in session_state and rendered again after the rerun completes.
    """
    notice = st.session_state.get("app_notice")
    if not notice:
        return

    level = notice.get("level", "success")
    message = notice.get("message", "")
    if level == "error":
        st.error(message)
    elif level == "warning":
        st.warning(message)
    else:
        st.success(message)

    if st.button("Dismiss message", key="dismiss_app_notice"):
        st.session_state.pop("app_notice", None)
        st.rerun()


def demo_profiles() -> list[dict[str, Any]]:
    """Fake profiles for screenshots and public demos. No real requests happen."""
    return [
        {
            "id": -1,
            "name": "Demo Titan Mace Upgrade",
            "league": "Runes of Aldur",
            "search_url": OFFICIAL_TRADE_URL,
            "max_price": 2,
            "currency": "divine",
            "refresh_seconds": 90,
            "enabled": 1,
            "notes": "Demo data only.",
            "tags": "weapon, upgrade",
            "last_checked_at": datetime.now(timezone.utc).isoformat(),
            "next_check_at": "",
            "last_error": "",
        },
        {
            "id": -2,
            "name": "Demo Attack Speed Jewel",
            "league": "Runes of Aldur",
            "search_url": OFFICIAL_TRADE_URL,
            "max_price": 5,
            "currency": "exalted",
            "refresh_seconds": 120,
            "enabled": 1,
            "notes": "Demo data only.",
            "tags": "jewel, attack speed",
            "last_checked_at": datetime.now(timezone.utc).isoformat(),
            "next_check_at": "",
            "last_error": "",
        },
        {
            "id": -3,
            "name": "Demo Resistance Ring",
            "league": "Runes of Aldur",
            "search_url": OFFICIAL_TRADE_URL,
            "max_price": 3,
            "currency": "exalted",
            "refresh_seconds": 180,
            "enabled": 1,
            "notes": "Demo data only.",
            "tags": "ring, resistance",
            "last_checked_at": datetime.now(timezone.utc).isoformat(),
            "next_check_at": "",
            "last_error": "",
        },
    ]


def demo_matches() -> list[dict[str, Any]]:
    now = datetime.now(timezone.utc).isoformat()
    return [
        {
            "id": "demo-1",
            "profile_name": "Demo Titan Mace Upgrade",
            "item_name": "Demo Colossal Mace",
            "price_amount": 2,
            "price_currency": "divine",
            "account_name": "DemoSeller#1234",
            "first_seen_at": now,
            "whisper": "@DemoSeller#1234 Hi, I would like to buy your Demo Colossal Mace listed for 2 divine in Runes of Aldur",
            "listing_url": OFFICIAL_TRADE_URL,
            "seen": 0,
        },
        {
            "id": "demo-2",
            "profile_name": "Demo Attack Speed Jewel",
            "item_name": "Demo Emerald Jewel",
            "price_amount": 4,
            "price_currency": "exalted",
            "account_name": "AldurTrader#0001",
            "first_seen_at": now,
            "whisper": "@AldurTrader#0001 Hi, I would like to buy your Demo Emerald Jewel listed for 4 exalted in Runes of Aldur",
            "listing_url": OFFICIAL_TRADE_URL,
            "seen": 0,
        },
        {
            "id": "demo-3",
            "profile_name": "Demo Resistance Ring",
            "item_name": "Demo Sapphire Ring",
            "price_amount": 3,
            "price_currency": "exalted",
            "account_name": "ExampleExile#7777",
            "first_seen_at": now,
            "whisper": "",
            "listing_url": OFFICIAL_TRADE_URL,
            "seen": 1,
        },
    ]


def friendly_time(value: str | None) -> str:
    if not value:
        return "Not yet"
    try:
        return datetime.fromisoformat(value).astimezone().strftime("%d %b %Y · %H:%M")
    except (TypeError, ValueError):
        return str(value)


def seconds_until(value: str | None) -> int | None:
    if not value:
        return None
    try:
        target = datetime.fromisoformat(value)
        if target.tzinfo is None:
            target = target.replace(tzinfo=timezone.utc)
        return max(0, int((target - datetime.now(timezone.utc)).total_seconds()))
    except (TypeError, ValueError):
        return None


def profile_status(profile: dict[str, Any]) -> tuple[str, str, str]:
    """Return compact label, CSS tone, and tooltip for a watch profile."""
    if not profile.get("enabled"):
        return "Paused", "muted", "This watch profile is disabled."

    error = profile.get("last_error") or ""
    if error and "rate limit" in error.lower():
        return "Rate limited", "warning", error
    if error:
        return "Error", "danger", error

    cooldown = seconds_until(profile.get("next_check_at"))
    if cooldown and cooldown > 0:
        return "Running", "success", f"Next check in about {cooldown} seconds."
    return "Ready", "success", "Ready for the next check."


def status_badge_html(label: str, tone: str, tooltip: str = "") -> str:
    return (
        f'<span class="status-badge status-{escape(tone)}" '
        f'title="{escape(tooltip, quote=True)}">{escape(label)}</span>'
    )


def first_run_guide() -> None:
    st.markdown(
        """
        <div class="info-card">
          <h4>First-run guide</h4>
          <ol>
            <li>Open PoE2 Trade.</li>
            <li>Create your search.</li>
            <li>Copy the official trade URL.</li>
            <li>Paste it into a watch profile.</li>
            <li>Set your max price.</li>
            <li>Enable monitoring.</li>
          </ol>
        </div>
        """,
        unsafe_allow_html=True,
    )


def watch_table(profiles: list[dict[str, Any]]) -> None:
    rows = []
    for profile in profiles:
        label, tone, tooltip = profile_status(profile)
        next_check = seconds_until(profile.get("next_check_at"))
        if next_check and next_check > 0:
            timing = f"Next in {next_check}s"
        elif profile.get("last_checked_at"):
            timing = f'Last checked {friendly_time(profile.get("last_checked_at"))}'
        else:
            timing = "Not checked yet"
        rows.append(
            "<tr>"
            f'<td><strong>{escape(profile["name"])}</strong><br><span class="match-meta">{escape(profile.get("tags") or "")}</span></td>'
            f'<td>{profile["max_price"]:g} {escape(currency_label(profile["currency"]))}</td>'
            f'<td>{profile["refresh_seconds"]} sec<br><span class="match-meta">{escape(timing)}</span></td>'
            f"<td>{status_badge_html(label, tone, tooltip)}</td>"
            f'<td><a href="{escape(profile["search_url"], quote=True)}" target="_blank">Open ↗</a></td>'
            "</tr>"
        )
    st.markdown(
        "<div class='watch-table-wrap'><table class='watch-table'>"
        "<thead><tr><th>Watch profile</th><th>Price ceiling</th><th>Interval</th><th>Status</th><th>Official search</th></tr></thead>"
        f"<tbody>{''.join(rows)}</tbody></table></div>",
        unsafe_allow_html=True,
    )


def currency_from_import(value: Any) -> str:
    """Accept either exported currency identifiers or friendly labels."""
    text = str(value or "").strip()
    if text in CURRENCIES.values():
        return text
    if text in CURRENCIES:
        return CURRENCIES[text]
    lower = text.lower()
    for label, identifier in CURRENCIES.items():
        if lower in {label.lower(), identifier.lower()}:
            return identifier
    raise ValueError(f"Unsupported currency: {text}")


def validate_imported_profile(raw: dict[str, Any]) -> dict[str, Any]:
    name = str(raw.get("name", "")).strip()
    league = str(raw.get("league", "Runes of Aldur")).strip()
    search_url = str(raw.get("search_url", "")).strip()
    if not name:
        raise ValueError("Every imported profile needs a name.")
    if league not in LEAGUES:
        raise ValueError(f"Unsupported league for {name}: {league}")
    if search_url:
        url_league = parse_search_url(search_url).league
        if url_league != league:
            raise ValueError(f"{name} URL is for {url_league}, not {league}.")

    max_price = float(raw.get("max_price", 0))
    if max_price < 0:
        raise ValueError(f"{name} has a negative max price.")
    refresh_seconds = max(60, int(raw.get("refresh_seconds", 60)))

    return {
        "name": name,
        "league": league,
        "search_url": search_url,
        "max_price": max_price,
        "currency": currency_from_import(raw.get("currency", "exalted")),
        "refresh_seconds": refresh_seconds,
        "enabled": bool(raw.get("enabled", True)),
        "notes": str(raw.get("notes", "")).strip(),
        "tags": str(raw.get("tags", "")).strip(),
    }


def export_profiles_json(profiles: list[dict[str, Any]]) -> str:
    safe_profiles = []
    for profile in profiles:
        safe_profiles.append(
            {
                "name": profile["name"],
                "league": profile["league"],
                "search_url": profile["search_url"],
                "max_price": profile["max_price"],
                "currency": profile["currency"],
                "refresh_seconds": profile["refresh_seconds"],
                "enabled": bool(profile["enabled"]),
                "notes": profile.get("notes", ""),
                "tags": profile.get("tags", ""),
            }
        )
    return json.dumps({"version": APP_VERSION, "profiles": safe_profiles}, indent=2)


def profile_form(current: dict[str, Any] | None, profile_id: int | None, key_prefix: str) -> None:
    submit_label = "Create watch profile" if profile_id is None else "Save changes"
    with st.form(f"{key_prefix}_form"):
        st.markdown("#### Search details")
        name = st.text_input(
            "Profile name",
            value=current["name"] if current else "",
            placeholder="e.g. From Nothing — Resonance",
            key=f"{key_prefix}_name",
        )
        current_league = current["league"] if current and current["league"] in LEAGUES else "Runes of Aldur"
        league = st.selectbox("League", LEAGUES, index=LEAGUES.index(current_league), key=f"{key_prefix}_league")
        st.markdown(
            f'<div class="subtle-link"><a href="{OFFICIAL_TRADE_URL}" target="_blank">Open official trade site ↗</a></div>',
            unsafe_allow_html=True,
        )
        st.caption("Create your search on the official trade site, then paste the saved-search URL below.")
        search_url = st.text_input(
            "Official saved-search URL",
            value=current["search_url"] if current else "",
            placeholder="https://www.pathofexile.com/trade2/search/poe2/...",
            key=f"{key_prefix}_url",
        )

        with st.expander("Optional notes and tags", expanded=False):
            notes = st.text_area(
                "Notes",
                value=current.get("notes", "") if current else "",
                placeholder="Optional reminder for yourself, e.g. why this search matters.",
                key=f"{key_prefix}_notes",
                height=90,
            )
            tags = st.text_input(
                "Tags",
                value=current.get("tags", "") if current else "",
                placeholder="Optional comma-separated tags, e.g. jewel, upgrade, resists",
                key=f"{key_prefix}_tags",
            )

        st.markdown("#### Price rule")
        price_col, currency_col = st.columns(2)
        max_price = price_col.number_input(
            "Maximum amount",
            min_value=0.0,
            value=float(current["max_price"]) if current else 1.0,
            step=1.0,
            key=f"{key_prefix}_price",
        )
        current_currency = current["currency"] if current else "exalted"
        currency_options = list(CURRENCIES.values())
        if current_currency not in currency_options:
            current_currency = "exalted"
        currency = currency_col.selectbox(
            "Currency",
            currency_options,
            index=currency_options.index(current_currency),
            format_func=currency_label,
            help="Type while the list is open to quickly find a currency.",
            key=f"{key_prefix}_currency",
        )
        st.caption("Equivalent-price options are omitted because the app does not estimate exchange rates.")
        interval_col, enabled_col = st.columns(2)
        refresh_seconds = interval_col.number_input(
            "Check interval (seconds)",
            min_value=60,
            value=int(current["refresh_seconds"]) if current else 60,
            step=10,
            key=f"{key_prefix}_interval",
        )
        enabled = enabled_col.checkbox(
            "Watch enabled",
            value=bool(current["enabled"]) if current else True,
            help="Enabled watch profiles are included in manual and background checks. Disable this to keep the profile without making requests or sending alerts.",
            key=f"{key_prefix}_enabled",
        )

        test_col, save_col = st.columns([1, 2])
        test_submitted = test_col.form_submit_button(
            "Test trade URL",
            disabled=st.session_state.demo_mode,
        )
        submitted = save_col.form_submit_button(submit_label, type="primary")
        if st.session_state.demo_mode:
            st.caption("Trade URL testing is disabled in Demo Mode so no real trade-site requests are made.")

        if test_submitted:
            try:
                if not search_url.strip():
                    raise TradeError("Paste an official saved-search URL first.")
                location = parse_search_url(search_url)
                if location.league != league:
                    raise TradeError(f"The saved URL is for '{location.league}', not '{league}'.")
                message = TradeClient().test_url(search_url)
                st.success(message)
            except TradeError as exc:
                st.warning(str(exc))

        if submitted:
            if not name.strip() or not league.strip() or not currency.strip():
                st.error("Name, league, and currency are required.")
            elif enabled and not search_url.strip():
                st.error("Add an official saved-search URL before enabling this watch profile.")
            else:
                try:
                    if search_url.strip():
                        url_league = parse_search_url(search_url).league
                        if url_league != league:
                            raise TradeError(f"The saved URL is for '{url_league}', not '{league}'.")
                    db.save_profile(
                        {
                            "name": name,
                            "league": league,
                            "search_url": search_url,
                            "max_price": max_price,
                            "currency": currency,
                            "refresh_seconds": refresh_seconds,
                            "enabled": enabled,
                            "notes": notes,
                            "tags": tags,
                        },
                        profile_id,
                    )
                    set_notice("Watch profile created." if profile_id is None else "Changes saved.")
                    if profile_id is None:
                        st.session_state.create_form_version = st.session_state.get("create_form_version", 0) + 1
                    st.rerun()
                except TradeError as exc:
                    st.error(str(exc))


def render_match_cards(matches: list[dict[str, Any]]) -> None:
    for item in matches:
        seller = item.get("account_name") or "Unknown seller"
        seen = bool(item.get("seen", 0))
        st.markdown('<div class="match-card">', unsafe_allow_html=True)
        details, price = st.columns([5, 1])
        new_badge = "" if seen else ' <span class="new-pill">New</span>'
        details.markdown(
            f'<div class="match-title">{escape(item["item_name"])}{new_badge}</div>',
            unsafe_allow_html=True,
        )
        details.markdown(
            f'<div class="match-meta">{escape(item["profile_name"])} · Seller: {escape(seller)}'
            f' · Seen {escape(friendly_time(item.get("first_seen_at")))}</div>',
            unsafe_allow_html=True,
        )
        price.markdown(
            f'<div class="match-price">{item["price_amount"]:g}'
            f'<span>{escape(currency_label(item["price_currency"]))}</span></div>',
            unsafe_allow_html=True,
        )
        whisper_action, search_action, _ = st.columns([1.2, 1.2, 5])
        if item.get("whisper"):
            with whisper_action.popover("Copy whisper", width="stretch"):
                st.code(item["whisper"], language=None)
                st.caption("Use the copy icon. Whispers are never sent automatically.")
        else:
            whisper_action.caption("Instant Buy or no whisper text")
        if item.get("listing_url"):
            search_action.link_button("Open search ↗", item["listing_url"], width="stretch")
        st.markdown("</div>", unsafe_allow_html=True)


st.markdown(
    """<div class="hero-title">PoE2 Trade Sniper</div>
    <div class="hero-copy">Monitor official Path of Exile 2 trade searches and get notified when new listings match your price rules.</div>
    <div class="safety-note">Read-only by design. It does not control the game client, send whispers, click, make purchases, or store Path of Exile credentials.</div>""",
    unsafe_allow_html=True,
)
render_notice()

dashboard, profiles_tab, settings_tab = st.tabs(["Dashboard", "Watch Profiles", "Settings"])

with dashboard:
    real_profiles = db.profiles()
    demo_mode = st.session_state.demo_mode
    all_profiles = demo_profiles() if demo_mode else real_profiles
    active = [profile for profile in all_profiles if profile["enabled"]]

    if demo_mode:
        st.markdown(
            '<div class="demo-banner">Demo Mode is on. The dashboard uses fake watch profiles, fake sellers, and fake matches. No trade-site requests are made.</div>',
            unsafe_allow_html=True,
        )

    link_col, _ = st.columns([1, 4])
    link_col.link_button("Open PoE2 Trade ↗", OFFICIAL_TRADE_URL)

    metric_1, metric_2, metric_3 = st.columns(3)
    metric_1.metric("Active watches", len(active))
    match_count = len(demo_matches()) if demo_mode else db.listing_count()
    match_metric_label = "Stored matches" if not active and match_count else "Matches found"
    metric_2.metric(match_metric_label, match_count)
    if demo_mode:
        monitor_status = "Demo"
    elif not st.session_state.background_monitoring:
        monitor_status = "Paused"
    elif not active:
        monitor_status = "Ready"
    else:
        monitor_status = "Running"
    metric_3.metric("Background monitor", monitor_status)

    if not demo_mode and not real_profiles:
        first_run_guide()

    st.subheader("Manual check")
    st.markdown(
        '<div class="section-copy">Check selected profiles now. Saved intervals and trade-site rate limits still apply.</div>',
        unsafe_allow_html=True,
    )
    selectable = {f'{p["name"]} (#{p["id"]})': p["id"] for p in active if p["search_url"]}
    chosen = st.multiselect("Watch profiles", selectable, default=list(selectable), label_visibility="collapsed")
    if st.button("Check selected profiles", type="primary", disabled=not chosen):
        if demo_mode:
            st.info("Demo Mode is on, so no real trade-site requests were made.")
        else:
            with st.spinner("Checking official saved searches..."):
                checked, found = monitor.check_once({selectable[name] for name in chosen})
            if checked:
                st.success(f"Checked {checked} profile(s); found {found} new matching listing(s).")
            else:
                st.warning("Nothing is due yet. A saved interval or server Retry-After is still active.")
            st.rerun()

    st.subheader("Watchlist")
    st.markdown('<div class="section-copy">Enabled profiles and their current monitoring state.</div>', unsafe_allow_html=True)
    if active:
        watch_table(active)
    else:
        st.info("No active watches yet. Create a watch profile to start monitoring trade searches.")

    st.subheader("Latest matches")
    history_col, action_col = st.columns([2, 3])
    only_unseen = history_col.toggle("Only show unseen matches", value=False, disabled=demo_mode)
    if demo_mode:
        action_col.caption("Match history actions are disabled in Demo Mode.")
    else:
        mark_col, clear_col = action_col.columns(2)
        if mark_col.button("Mark all as seen", disabled=db.unseen_listing_count() == 0):
            marked = db.mark_all_seen()
            st.success(f"Marked {marked} match(es) as seen.")
            st.rerun()
        with clear_col.popover("Clear local match history"):
            st.caption("This deletes local match history only. Watch profiles stay untouched.")
            confirm_clear = st.checkbox("I understand this will delete local match history.", key="confirm_clear_history")
            if st.button("Clear history", key="danger_clear_history", disabled=not confirm_clear):
                cleared = db.clear_listings()
                st.success(f"Cleared {cleared} local match(es).")
                st.rerun()

    if demo_mode:
        all_matches = demo_matches()
        if only_unseen:
            all_matches = [match for match in all_matches if not match.get("seen")]
        newest_matches = all_matches[:10]
        older_matches = all_matches[10:]
    else:
        newest_matches = db.listings(limit=10, unseen_only=only_unseen)
        older_matches = db.listings(limit=50, offset=10, unseen_only=only_unseen)

    if not newest_matches and not older_matches:
        st.info("No matches yet. New listings will appear here once a watch profile finds results within your price rules.")
    else:
        render_match_cards(newest_matches)
        if older_matches:
            with st.expander(f"Show older matches ({len(older_matches)})"):
                render_match_cards(older_matches)

with profiles_tab:
    st.subheader("Watch profiles")
    st.markdown(
        '<div class="section-copy">Connect official saved searches to price ceilings and check intervals.</div>',
        unsafe_allow_html=True,
    )
    create_tab, edit_tab = st.tabs(["Create watch profile", "Edit existing profiles"])

    with create_tab:
        create_version = st.session_state.get("create_form_version", 0)
        profile_form(None, None, f"create_{create_version}")

    with edit_tab:
        existing = db.profiles()
        if not existing:
            st.info("No watch profiles yet. Create your first profile to start monitoring an official trade search.")
        else:
            labels = {
                f'{profile["name"]} · {profile["max_price"]:g} {currency_label(profile["currency"])}': profile["id"]
                for profile in existing
            }
            selected_label = st.selectbox("Choose a watch profile", labels, key="existing_watch")
            selected_id = labels[selected_label]
            selected_profile = db.profile(selected_id)
            if selected_profile:
                label, tone, tooltip = profile_status(selected_profile)
                timing_parts = [
                    f"Status: {label}",
                    f"Last checked: {friendly_time(selected_profile.get('last_checked_at'))}",
                    f"Next check: {friendly_time(selected_profile.get('next_check_at'))}",
                ]
                st.markdown(
                    f"<div class='developer-card'>{status_badge_html(label, tone, tooltip)}<br>"
                    f"{escape(' · '.join(timing_parts))}</div>",
                    unsafe_allow_html=True,
                )
                profile_form(selected_profile, selected_id, f"edit_{selected_id}")

                utility_col, danger_col = st.columns(2)
                if utility_col.button("Duplicate profile", key=f"duplicate_{selected_id}"):
                    new_id = db.duplicate_profile(selected_id)
                    if new_id:
                        st.success("Watch profile duplicated.")
                    else:
                        st.error("Could not duplicate this profile.")
                    st.rerun()
                with danger_col.popover("Delete watch profile"):
                    st.caption("This removes the profile and its local matches.")
                    confirm_delete = st.checkbox("I understand this cannot be undone.", key=f"confirm_delete_{selected_id}")
                    if st.button("Delete watch profile", key=f"delete_{selected_id}", disabled=not confirm_delete):
                        db.delete_profile(selected_id)
                        st.success("Watch profile deleted.")
                        st.rerun()

    st.subheader("Import / Export")
    st.markdown(
        '<div class="section-copy">Move watch profiles between installs. Exports do not include credentials, cookies, local paths, or match history.</div>',
        unsafe_allow_html=True,
    )
    profiles_for_export = db.profiles()
    export_col, import_col = st.columns(2)
    export_col.download_button(
        "Export watch profiles to JSON",
        data=export_profiles_json(profiles_for_export),
        file_name="poe2-trade-sniper-watch-profiles.json",
        mime="application/json",
        disabled=not profiles_for_export,
    )
    uploaded = import_col.file_uploader("Import watch profiles from JSON", type=["json"])
    if uploaded is not None:
        if import_col.button("Import profiles", type="primary"):
            try:
                payload = json.loads(uploaded.getvalue().decode("utf-8"))
                raw_profiles = payload.get("profiles") if isinstance(payload, dict) else payload
                if not isinstance(raw_profiles, list):
                    raise ValueError("Import file must contain a profiles list.")
                before = len(db.profiles())
                for raw in raw_profiles:
                    if not isinstance(raw, dict):
                        raise ValueError("Each imported profile must be an object.")
                    db.save_profile(validate_imported_profile(raw))
                added = len(db.profiles()) - before
                set_notice(f"Imported {added} new profile(s). Existing duplicates were skipped.")
                st.rerun()
            except (json.JSONDecodeError, UnicodeDecodeError, ValueError, TradeError) as exc:
                st.error(f"Import failed: {exc}")

with settings_tab:
    st.subheader("Monitoring")
    st.markdown('<div class="section-copy">Control background checks, demo presentation, and local alerts.</div>', unsafe_allow_html=True)
    background = st.toggle(
        "Background monitoring",
        key="background_monitoring",
        help="Keeps checking when the browser is minimized or closed. Keep Streamlit/PowerShell running.",
    )
    demo_mode = st.toggle(
        "Demo Mode",
        key="demo_mode",
        help="Shows fake watch profiles and fake matches for screenshots. No real trade-site requests are made.",
    )
    sound = st.toggle("Play a sound for new matches", key="sound_alerts")

    db.set_setting("background_monitoring", "1" if background else "0")
    db.set_setting("sound_alerts", "1" if sound else "0")
    db.set_setting("demo_mode", "1" if demo_mode else "0")
    monitor.sound_enabled = sound
    saved_profiles = db.profiles()
    active_watch_count = sum(1 for profile in saved_profiles if profile["enabled"])

    if demo_mode:
        monitor.stop()
        st.markdown(
            '<div class="monitor-panel"><span class="monitor-dot warning"></span>'
            '<span class="monitor-title">Demo Mode active</span>'
            '<span class="monitor-copy">Real trade-site requests are paused.</span></div>',
            unsafe_allow_html=True,
        )
    elif background:
        monitor.start()
        if active_watch_count:
            st.markdown(
                '<div class="monitor-panel"><span class="monitor-dot"></span>'
                '<span class="monitor-title">Background monitor running</span>'
                '<span class="monitor-copy">You may minimize or close this browser tab.</span></div>',
                unsafe_allow_html=True,
            )
        else:
            st.markdown(
                '<div class="monitor-panel"><span class="monitor-dot"></span>'
                '<span class="monitor-title">Background monitor ready</span>'
                '<span class="monitor-copy">Create or enable a watch profile to start checks.</span></div>',
                unsafe_allow_html=True,
            )
    else:
        monitor.stop()
        st.markdown(
            '<div class="monitor-panel"><span class="monitor-dot paused"></span>'
            '<span class="monitor-title">Background monitor paused</span>'
            '<span class="monitor-copy">Manual checks remain available.</span></div>',
            unsafe_allow_html=True,
        )

    test_col_1, test_col_2 = st.columns(2)
    if test_col_1.button("Test desktop notification"):
        notify(APP_NAME, "Desktop notification test successful.", sound=False)
        st.toast("Desktop notification sent.")
    if test_col_2.button("Test sound alert"):
        play_sound()
        st.toast("Sound test played.")

    st.subheader("Watch controls")
    if active_watch_count:
        st.caption("Pause all watches disables every saved profile. You can re-enable individual profiles later.")
        confirm_pause = st.checkbox("Confirm pause all watches", key="confirm_pause_all")
        if st.button("Pause all watches", key="danger_pause_all", disabled=not confirm_pause):
            changed = db.pause_all_profiles()
            st.success(f"Paused {changed} active watch profile(s).")
            st.rerun()
    else:
        st.info("No active watches to pause.")

    st.subheader("Safety boundaries")
    st.markdown(
        """
        PoE2 Trade Sniper is read-only. It does not control the game client, send whispers,
        click, make purchases, or store Path of Exile credentials.

        - Uses only official saved trade-search URLs.
        - Never sends whispers or performs in-game actions.
        - Never clicks, purchases, or interacts with the game client.
        - Never requests or stores Path of Exile credentials.
        - Respects trade-site rate limits and `Retry-After` headers.
        """
    )

    st.subheader("About / Developer")
    st.markdown(
        f"""<div class="developer-card">
        <strong>Version:</strong> {APP_VERSION}<br>
        <strong>Developer:</strong> {CREATOR}<br>
        <strong>GitHub:</strong> <a href="{CREATOR_GITHUB}" target="_blank">github.com/Eryzil-GitHub ↗</a><br>
        <strong>Official trade site:</strong> <a href="{OFFICIAL_TRADE_URL}" target="_blank">pathofexile.com/trade2 ↗</a>
        </div>""",
        unsafe_allow_html=True,
    )

st.markdown(
    f"""<div class="app-footer">Created by {CREATOR} ·
    <a href="{CREATOR_GITHUB}" target="_blank">GitHub</a></div>""",
    unsafe_allow_html=True,
)
