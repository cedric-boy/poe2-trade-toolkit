"""Header-basiertes Rate-Limit-Pacing und Budget-Headroom (NEU, MIT).

Quellen:
- ``RateWindow`` / ``parse_rate_windows`` / ``parse_retry_after`` /
  ``response_wait_secs`` / ``RateLimiter``: Portierung aus PoE2 Oracle
  (``projects/poe2-oracle/crates/trade-client/src/rate_limit.rs``, MIT OR
  Apache-2.0, © 2026 mttzzz). Header-Format live geprüft 2026-09-22:
  ``X-Rate-Limit-<family>: hits:period_secs:restrict_secs,...`` und
  ``X-Rate-Limit-<family>-State: hits:period_secs:restricted_secs,...``;
  ein 429 sperrt die ganze IP, ``Retry-After`` kommt in Sekunden. Bereits eine
  Anfrage unterhalb der Kappungsgrenze (``hits + 1 >= cap``) wartet, weil ein
  Überlauf Minuten kostet.
- ``headroom``: Portierung der Idee aus Arbiter
  (``projects/arbiter-shazam-poe2-dashboard/backend/app/gateway.py``,
  ``Policy.headroom``, MIT, © 2026 Shazambom): freier Anteil des engsten
  zuletzt gemeldeten Fensters.
"""
from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Mapping, Sequence

__all__ = [
    "DEFAULT_REFUSAL_WAIT_SECS",
    "RateWindow",
    "RateLimiter",
    "parse_rate_windows",
    "parse_retry_after",
    "response_wait_secs",
    "headroom",
]

DEFAULT_REFUSAL_WAIT_SECS = 60


@dataclass(frozen=True)
class RateWindow:
    hits: int
    period_secs: int
    restrict_secs: int


def _parse_window(triple: str) -> RateWindow | None:
    parts = triple.strip().split(":")
    if len(parts) != 3:
        return None
    try:
        hits, period_secs, restrict_secs = (int(p) for p in parts)
    except ValueError:
        return None
    return RateWindow(hits=hits, period_secs=period_secs, restrict_secs=restrict_secs)


def parse_rate_windows(value: str) -> list[RateWindow] | None:
    """Parst die Tripel-Liste; ``None``, wenn ein Tripel fehlerhaft ist."""
    windows: list[RateWindow] = []
    for part in str(value).split(","):
        window = _parse_window(part)
        if window is None:
            return None
        windows.append(window)
    return windows


def _lower_headers(headers: Mapping[str, str] | None) -> dict[str, str]:
    return {str(k).lower(): str(v) for k, v in (headers or {}).items()}


def parse_retry_after(headers: Mapping[str, str] | None) -> int | None:
    """``Retry-After`` in ganzen Sekunden (nur diese Form sendet die Trade-API)."""
    value = _lower_headers(headers).get("retry-after")
    if value is None:
        return None
    try:
        return int(value.strip())
    except ValueError:
        return None


def response_wait_secs(status: int, headers: Mapping[str, str] | None) -> int | None:
    """Wartezeit (Sekunden ab Erhalt), die eine Antwort impliziert.

    ``None``, wenn die Antwort gar keine Rate-Limit-Information trägt. Jede
    Regel-Familie zählt (z. B. ``ip`` und ``account``); kaputte Paare werden
    übersprungen, nicht als Fehler behandelt.
    """
    h = _lower_headers(headers)
    wait_secs: int | None = parse_retry_after(h) if status == 429 else None
    for name, value in h.items():
        if not name.endswith("-state"):
            continue
        family = name[: -len("-state")]
        if not family.startswith("x-rate-limit-"):
            continue
        raw_policy = h.get(family)
        if raw_policy is None:
            continue
        policy = parse_rate_windows(raw_policy)
        state = parse_rate_windows(value)
        if policy is None or state is None:
            continue
        for window in state:
            at_cap = any(
                cap.period_secs == window.period_secs and window.hits + 1 >= cap.hits
                for cap in policy
            )
            window_wait = (
                max(window.restrict_secs, window.period_secs)
                if at_cap
                else window.restrict_secs
            )
            wait_secs = max(wait_secs or 0, window_wait)
    return wait_secs


class RateLimiter:
    """Merkt sich den nächsten sicheren Zeitpunkt je Endpunkt-Familie.

    Wie im Original eine monotone Uhr in Sekunden. ``record_response`` für
    JEDE Antwort (auch Fehler) aufrufen, bevor der Status bewertet wird.
    """

    def __init__(self) -> None:
        self.ready_at: float | None = None
        self.refused_until: float | None = None

    def record_response(
        self,
        status: int,
        headers: Mapping[str, str] | None = None,
        now: float | None = None,
    ) -> None:
        moment = time.monotonic() if now is None else now
        wait_secs = response_wait_secs(status, headers)
        if wait_secs is None and status == 429:
            wait_secs = DEFAULT_REFUSAL_WAIT_SECS
        if wait_secs is not None:
            self.ready_at = moment + wait_secs
            if status == 429:
                self.refused_until = self.ready_at

    def required_wait(self, now: float | None = None) -> float | None:
        """Sekunden bis zur nächsten sicheren Anfrage; ``None`` = sofort frei."""
        moment = time.monotonic() if now is None else now
        if self.ready_at is None:
            return None
        wait = self.ready_at - moment
        return wait if wait > 0 else None

    def hold_until(self, deadline: float) -> None:
        """Familie bis ``deadline`` sperren (z. B. 429 einer anderen Familie)."""
        self.ready_at = deadline if self.ready_at is None else max(self.ready_at, deadline)

    def merge(self, other: "RateLimiter") -> None:
        """Späteren Stand übernehmen (zwei parallele Anfragen derselben Familie)."""
        if other.ready_at is not None:
            self.ready_at = (
                other.ready_at if self.ready_at is None else max(self.ready_at, other.ready_at)
            )
        if other.refused_until is not None:
            self.refused_until = (
                other.refused_until
                if self.refused_until is None
                else max(self.refused_until, other.refused_until)
            )


def headroom(
    states: Sequence[tuple[int, int, float]],
    reported_at: float,
    now: float | None = None,
) -> float:
    """Freier Anteil (0..1) des engsten noch laufenden Fensters.

    ``states``: ``(hits, window_s, limit)`` wie vom Trade-Server gemeldet
    (Arbiter ``Policy.last_states``). Abgelaufene Fenster zählen als frei;
    ohne Angaben ist der Wert ``1.0``.
    """
    moment = time.time() if now is None else now
    free = [
        1.0 - hits / limit
        for hits, window_s, limit in states
        if limit and moment - reported_at < window_s
    ]
    return max(0.0, min(free, default=1.0))
