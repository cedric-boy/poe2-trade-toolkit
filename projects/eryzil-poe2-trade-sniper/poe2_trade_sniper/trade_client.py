"""Read-only client for official Path of Exile 2 trade search results."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import re
import time
from urllib.parse import quote, unquote, urlparse

import requests


USER_AGENT = "PoE2-Trade-Sniper/1.0 (local personal watchlist; no game automation)"
ALLOWED_HOSTS = {"www.pathofexile.com", "pathofexile.com"}
SEARCH_PATTERN = re.compile(r"^/trade2/search/poe2/([^/]+)/([^/?#]+)")


class TradeError(Exception):
    """An error safe to show in the UI, optionally carrying a server wait time."""

    def __init__(self, message: str, retry_after: int | None = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


@dataclass
class SearchLocation:
    league: str
    query_id: str


def parse_search_url(url: str) -> SearchLocation:
    parsed = urlparse(url.strip())
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_HOSTS:
        raise TradeError("Use an https://www.pathofexile.com official trade search URL.")
    match = SEARCH_PATTERN.match(parsed.path)
    if not match:
        raise TradeError("This does not look like a saved PoE2 trade search URL.")
    # Browser URLs contain spaces as %20. Decode once here so quote() below does
    # not turn the percent sign into %25 and silently query the wrong league.
    return SearchLocation(league=unquote(match.group(1)), query_id=match.group(2))


def _retry_seconds(response: requests.Response, default: int) -> int:
    value = response.headers.get("Retry-After")
    if not value:
        return default
    try:
        return max(default, int(value))
    except ValueError:
        try:
            retry_date = parsedate_to_datetime(value)
            return max(default, int((retry_date - datetime.now(timezone.utc)).total_seconds()))
        except (TypeError, ValueError):
            return default


class TradeClient:
    """A deliberately slow, read-only HTTP client."""

    def __init__(self) -> None:
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
        self._last_request = 0.0

    def _get(self, url: str, params: dict | None = None) -> requests.Response:
        # Keep a gap between requests even when several profiles are due together.
        time.sleep(max(0.0, 1.25 - (time.monotonic() - self._last_request)))
        try:
            response = self.session.get(url, params=params, timeout=20)
        except requests.RequestException as exc:
            raise TradeError(f"Could not reach the official trade site: {exc}") from exc
        finally:
            self._last_request = time.monotonic()
        return response

    def _post(self, url: str, payload: dict) -> requests.Response:
        """POST a saved query to the official read-only search endpoint."""
        time.sleep(max(0.0, 1.25 - (time.monotonic() - self._last_request)))
        try:
            response = self.session.post(url, json=payload, timeout=20)
        except requests.RequestException as exc:
            raise TradeError(f"Could not reach the official trade site: {exc}") from exc
        finally:
            self._last_request = time.monotonic()
        return response

    def test_url(self, search_url: str) -> str:
        """Validate and lightly read a saved trade URL.

        This uses the same read-only official endpoint as normal checks. It does
        not require login, cookies, credentials, or any game-client access.
        """
        location = parse_search_url(search_url)
        api_url = (
            "https://www.pathofexile.com/api/trade2/search/poe2/"
            f"{quote(location.league, safe='')}/{quote(location.query_id, safe='')}"
        )
        response = self._get(api_url)
        safe_delay = _retry_seconds(response, 60)
        if response.status_code == 429:
            raise TradeError(
                f"Could not read this trade URL right now. The trade site is rate-limiting requests. "
                f"Try again after about {safe_delay} seconds.",
                retry_after=safe_delay,
            )
        if response.status_code in (401, 403):
            raise TradeError(
                "Could not read this trade URL right now. The trade site may be blocking or rate-limiting requests."
            )
        if response.status_code == 404:
            raise TradeError("The saved search was not found. Re-save it on the official PoE2 trade site.")
        if not response.ok:
            raise TradeError(
                "Could not read this trade URL right now. The trade site may be blocking or rate-limiting requests."
            )
        try:
            payload = response.json()
        except ValueError as exc:
            raise TradeError("The trade site returned an unexpected non-JSON response.") from exc
        if not isinstance(payload.get("query"), dict):
            raise TradeError("This saved URL did not contain a usable official trade query.")
        return f"Trade URL looks valid for {location.league}."

    def check(self, search_url: str, configured_currency: str, max_price: float) -> tuple[list[dict], int]:
        """Return affordable listings and the earliest safe next-check delay."""
        location = parse_search_url(search_url)
        api_url = (
            "https://www.pathofexile.com/api/trade2/search/poe2/"
            f"{quote(location.league, safe='')}/{quote(location.query_id, safe='')}"
        )
        # GET loads the saved query definition; it does not execute the search.
        definition_response = self._get(api_url)
        safe_delay = _retry_seconds(definition_response, 60)
        if definition_response.status_code == 429:
            raise TradeError(
                f"Rate limited by the trade site. The next check will wait {safe_delay} seconds.",
                retry_after=safe_delay,
            )
        if definition_response.status_code in (401, 403):
            raise TradeError(
                "The official trade site blocked this local request. Open the saved search in your browser; "
                "the app will keep running and can be tried again later."
            )
        if definition_response.status_code == 404:
            raise TradeError("The saved search was not found. Re-save it on the official PoE2 trade site.")
        if not definition_response.ok:
            raise TradeError(f"Official trade API returned HTTP {definition_response.status_code}; no listings were changed.")
        try:
            definition = definition_response.json()
        except ValueError as exc:
            raise TradeError("The trade site returned an unexpected non-JSON response.") from exc

        if not isinstance(definition.get("query"), dict):
            raise TradeError("The saved URL did not contain a usable official trade query.")

        # POST executes the saved query. This searches only; it never whispers,
        # clicks, buys, or changes anything on the user's account.
        execute_url = (
            "https://www.pathofexile.com/api/trade2/search/poe2/"
            f"{quote(location.league, safe='')}"
        )
        execute_payload = {
            "query": definition["query"],
            "sort": definition.get("sort") or {"price": "asc"},
        }
        response = self._post(execute_url, execute_payload)
        safe_delay = max(safe_delay, _retry_seconds(response, 60))
        if response.status_code == 429:
            raise TradeError(
                f"Rate limited while executing the search. Waiting at least {safe_delay} seconds.",
                retry_after=safe_delay,
            )
        if response.status_code in (401, 403):
            raise TradeError("The official trade site blocked the search request. Try again later.")
        if not response.ok:
            raise TradeError(f"Official search returned HTTP {response.status_code}; no listings were changed.")
        try:
            payload = response.json()
        except ValueError as exc:
            raise TradeError("The official search returned unexpected data.") from exc

        result_ids = payload.get("result", [])[:10]  # A small batch is kinder to the service.
        query_id = payload.get("id", location.query_id)
        if not result_ids:
            return [], safe_delay

        fetch_url = "https://www.pathofexile.com/api/trade2/fetch/" + ",".join(result_ids)
        fetched = self._get(fetch_url, {"query": query_id, "realm": "poe2"})
        safe_delay = max(safe_delay, _retry_seconds(fetched, 60))
        if fetched.status_code == 429:
            raise TradeError(
                f"Rate limited while fetching listings. Waiting at least {safe_delay} seconds.",
                retry_after=safe_delay,
            )
        if not fetched.ok:
            raise TradeError(f"Listing details returned HTTP {fetched.status_code}; try again later.")
        try:
            rows = fetched.json().get("result", [])
        except ValueError as exc:
            raise TradeError("Listing details were not valid JSON.") from exc

        matches = []
        for row in rows:
            listing = row.get("listing", {})
            price = listing.get("price") or {}
            amount, currency = price.get("amount"), str(price.get("currency", "")).lower()
            if not isinstance(amount, (int, float)):
                continue
            if currency != configured_currency.lower() or float(amount) > float(max_price):
                continue
            item = row.get("item", {})
            name = item.get("name") or item.get("typeLine") or "Unnamed item"
            matches.append({
                "id": row.get("id", ""), "item_name": name,
                "price_amount": float(amount), "price_currency": currency,
                "whisper": listing.get("whisper"),
                "account_name": (listing.get("account") or {}).get("name"),
                "listing_url": search_url,
            })
        return matches, safe_delay
