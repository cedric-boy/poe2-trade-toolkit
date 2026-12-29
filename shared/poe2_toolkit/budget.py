"""Suchbudget, Such-Boden-Margin und Margin-Gate (NEU, MIT).

Portiert aus Exilium (``projects/exilium``, MIT, © 2026 andrewli8):
- ``SearchWindow`` / ``DEFAULT_SEARCH_WINDOWS`` / ``next_search_slot`` /
  ``prune_search_history`` <- ``src/snipe/search-budget.ts``
  (Tests: ``tests/snipe-search-budget.test.ts``): clientseitige Suchfenster
  unterhalb der Trade-Policy (5/10 s, 10/60 s, 40/300 s) mit Headroom für
  manuelle Suchen.
- ``MarginAssessment`` / ``assess_margin`` / ``assess_margin_against_floor`` /
  ``passes_margin_gate`` <- ``src/snipe/margin.ts``
  (Tests: ``tests/snipe-margin.test.ts``): Marge gegen poe.ninja-Referenz oder
  gegen den Such-Boden (günstigstes anderes Listing derselben Suche).

Exilium rechnet in Chaos; die Umrechnung von Listing-Währung und Snapshots
(``toChaos`` / ``priceItem``) bleibt Aufgabe des Aufrufers. ``to_chaos`` ist
eine kleine Hilfe, wenn die Kurse (Chaos je Einheit) schon bekannt sind.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Mapping, Sequence

__all__ = [
    "SearchWindow",
    "DEFAULT_SEARCH_WINDOWS",
    "next_search_slot",
    "prune_search_history",
    "to_chaos",
    "MarginAssessment",
    "MarginGateResult",
    "assess_margin",
    "assess_margin_against_floor",
    "passes_margin_gate",
]


# ---------------------------------------------------------------------------
# Exilium: Suchbudget (src/snipe/search-budget.ts)
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class SearchWindow:
    max: int
    period_ms: int


DEFAULT_SEARCH_WINDOWS: tuple[SearchWindow, ...] = (
    SearchWindow(max=5, period_ms=10_000),
    SearchWindow(max=10, period_ms=60_000),
    SearchWindow(max=40, period_ms=300_000),
)


def next_search_slot(
    history: Iterable[float],
    now: float,
    windows: Sequence[SearchWindow] = DEFAULT_SEARCH_WINDOWS,
) -> float:
    """Frühester Zeitpunkt, zu dem eine neue Suche in jedes Fenster passt."""
    past = list(history)
    at = now
    for window in windows:
        recent = sorted(t for t in past if t > now - window.period_ms)
        if len(recent) >= window.max:
            at = max(at, recent[len(recent) - window.max] + window.period_ms)
    return at


def prune_search_history(
    history: Iterable[float],
    now: float,
    windows: Sequence[SearchWindow] = DEFAULT_SEARCH_WINDOWS,
) -> list[float]:
    """Historie auf das längste Fenster kürzen (begrenzte Liste)."""
    longest = max((w.period_ms for w in windows), default=0)
    return [t for t in history if t > now - longest]


# ---------------------------------------------------------------------------
# Exilium: Margin gegen Referenz oder Such-Boden (src/snipe/margin.ts)
# ---------------------------------------------------------------------------

def to_chaos(
    amount: float | None,
    currency: str,
    chaos_per_unit: Mapping[str, float],
) -> float | None:
    """Listing-Preis in Chaos; ``None`` bei unbekannter Währung (nie raten)."""
    if amount is None:
        return None
    rate = chaos_per_unit.get(currency)
    if rate is None:
        return None
    try:
        rate_f = float(rate)
        amount_f = float(amount)
    except (TypeError, ValueError):
        return None
    if rate_f != rate_f or rate_f in (float("inf"), float("-inf")):
        return None
    return amount_f * rate_f


@dataclass(frozen=True)
class MarginAssessment:
    listed_chaos: float | None
    reference_chaos: float | None
    reference_name: str | None
    margin_chaos: float | None
    margin_pct: float | None


@dataclass(frozen=True)
class MarginGateResult:
    passed: bool
    unknown_margin: bool


def _margin_pct(margin_chaos: float | None, reference_chaos: float | None) -> float | None:
    if margin_chaos is None or reference_chaos is None or reference_chaos <= 0:
        return None
    return (margin_chaos / reference_chaos) * 100


def assess_margin(
    listed_chaos: float | None,
    reference_chaos: float | None,
    reference_name: str | None = None,
) -> MarginAssessment:
    """Marge gegen eine Referenz (z. B. poe.ninja); Ableitung wie ``assessMargin``."""
    margin = (
        reference_chaos - listed_chaos
        if listed_chaos is not None and reference_chaos is not None
        else None
    )
    return MarginAssessment(
        listed_chaos=listed_chaos,
        reference_chaos=reference_chaos,
        reference_name=reference_name,
        margin_chaos=margin,
        margin_pct=_margin_pct(margin, reference_chaos),
    )


def assess_margin_against_floor(
    listed_chaos: float | None,
    floor_chaos: float | None,
    reference_name: str = "search floor",
) -> MarginAssessment:
    """Marge gegen den Such-Boden (günstigstes anderes Listing derselben Suche).

    Entspricht ``assessMarginAgainstFloor``; der Boden kommt aus Live-Listings
    (Freshness dort immer ``live``).
    """
    margin = (
        floor_chaos - listed_chaos
        if listed_chaos is not None and floor_chaos is not None
        else None
    )
    return MarginAssessment(
        listed_chaos=listed_chaos,
        reference_chaos=floor_chaos,
        reference_name=reference_name or "search floor",
        margin_chaos=margin,
        margin_pct=_margin_pct(margin, floor_chaos),
    )


def passes_margin_gate(
    margin_pct: float | None,
    min_margin_pct: float | None,
) -> MarginGateResult:
    """Margin-Schwelle: unbekannte Marge löst weiter aus, markiert (``unknown_margin``)."""
    if min_margin_pct is None:
        return MarginGateResult(passed=True, unknown_margin=False)
    if margin_pct is None:
        return MarginGateResult(passed=True, unknown_margin=True)
    return MarginGateResult(passed=margin_pct >= min_margin_pct, unknown_margin=False)
