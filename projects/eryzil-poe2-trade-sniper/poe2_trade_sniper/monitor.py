"""Background trade monitor that keeps running while the server is alive."""

from datetime import datetime, timedelta, timezone
import threading

from poe2_trade_sniper import database as db
from poe2_trade_sniper.alerts import notify
from poe2_trade_sniper.trade_client import TradeClient, TradeError


class BackgroundMonitor:
    """Check due profiles on a small daemon thread.

    A daemon thread stops automatically when the user closes the Streamlit/
    PowerShell process. It never controls the game or sends a whisper.
    """

    def __init__(self) -> None:
        self.client = TradeClient()
        self.sound_enabled = True
        self._stop = threading.Event()
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None

    @property
    def running(self) -> bool:
        return bool(self._thread and self._thread.is_alive() and not self._stop.is_set())

    def start(self) -> None:
        if self.running:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="poe2-trade-monitor", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _run(self) -> None:
        # Wake frequently, but due_profiles enforces each profile's interval.
        while not self._stop.wait(5):
            self.check_once()

    def check_once(self, selected_ids: set[int] | None = None) -> tuple[int, int]:
        """Check due profiles and return (profiles checked, new matches)."""
        if not self._lock.acquire(blocking=False):
            return 0, 0
        try:
            now = datetime.now(timezone.utc)
            candidates = db.profiles() if selected_ids is not None else db.due_profiles(now.isoformat())
            candidates = [p for p in candidates if p["enabled"] and p["search_url"]]
            if selected_ids is not None:
                candidates = [p for p in candidates if p["id"] in selected_ids]
            candidates = [
                p for p in candidates
                if not p["next_check_at"] or p["next_check_at"] <= now.isoformat()
            ]

            checked = new_count = 0
            for profile in candidates:
                checked += 1
                delay = max(60, profile["refresh_seconds"])
                error = None
                try:
                    listings, server_delay = self.client.check(
                        profile["search_url"], profile["currency"], profile["max_price"]
                    )
                    delay = max(delay, server_delay)
                    for listing in listings:
                        if listing["id"] and db.remember_listing(profile["id"], listing, now.isoformat()):
                            new_count += 1
                            notify(
                                "PoE2 Trade Sniper",
                                f'{listing["item_name"]} — {listing["price_amount"]:g} {listing["price_currency"]}',
                                sound=self.sound_enabled,
                            )
                except TradeError as exc:
                    error = str(exc)
                    if exc.retry_after is not None:
                        delay = max(delay, exc.retry_after)
                db.update_check(
                    profile["id"], now.isoformat(),
                    (now + timedelta(seconds=delay)).isoformat(), error,
                )
                # If the server rate-limits us, do not continue hitting other profiles.
                if isinstance(error, str) and "Rate limited" in error:
                    break
            return checked, new_count
        finally:
            self._lock.release()

