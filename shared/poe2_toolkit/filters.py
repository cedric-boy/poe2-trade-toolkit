"""PoE2 Trade Toolkit — gemeinsame Filter-Bausteine.

NEU in diesem Monorepo (MIT, siehe Root-LICENSE). Die Funktionen sind aus den
Originalprojekten unter ``projects/`` extrahiert bzw. 1:1 portiert und mit
Quellenangabe versehen; sie ersetzen die Originale nicht.

Quellen der portierten Logik:
- ``evaluate_listing`` / ``currency_caps`` / ``account_base``:
  projects/appello-poe2-trade-watch/extension/lib/filter.js
- ``normalize_currency``: projects/eryzil-poe2-trade-sniper/poe2_trade_sniper/database.py
- ``in_price_band`` / ``compute_stats`` / ``median`` / ``quantile`` / ``mad_of`` /
  ``is_underpriced`` / ``score_mods``:
  projects/scalpel-deals/src/valuation.ts und src/monitor.ts
- ``SeenSet``: Begrenzung wie in appello (800), scalpel-deals (400) und
  eryzil (SQLite UNIQUE id).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Iterable, Mapping, Sequence

__all__ = [
    "DEFAULT_RULES",
    "FLAG_DEFAULTS",
    "ValuationStats",
    "Poe2FilterError",
    "account_base",
    "currency_caps",
    "normalize_currency",
    "evaluate_listing",
    "in_price_band",
    "sorted_finite",
    "quantile",
    "median",
    "mad_of",
    "compute_stats",
    "is_underpriced",
    "score_mods",
    "SeenSet",
]

# ---------------------------------------------------------------------------
# Appello: Preisdeckel je Währung + ausgeschlossene Accounts
# ---------------------------------------------------------------------------

DEFAULT_RULES: dict[str, Any] = {"maxPrice": {}, "excludeAccounts": []}


class Poe2FilterError(ValueError):
    """Fehler bei ungültigen Filterdaten."""


def currency_caps(rules: Mapping[str, Any] | None) -> dict[str, float]:
    """Preisdeckel je Währung (lowercase), nur endliche positive Zahlen.

    Portierung von ``currencyCaps`` (appello ``extension/lib/filter.js``).
    """
    out: dict[str, float] = {}
    mp = (rules or {}).get("maxPrice") or {}
    if isinstance(mp, Mapping):
        for key, value in mp.items():
            try:
                number = float(value)
            except (TypeError, ValueError):
                continue
            if number == number and number not in (float("inf"), float("-inf")) and number > 0:
                out[str(key).lower()] = number
    return out


def account_base(name: str | None) -> str:
    """Accountname ohne ``#tag``, lowercase (appello ``accountBase``)."""
    return str(name or "").split("#")[0].lower()


def evaluate_listing(
    listing: Mapping[str, Any] | None,
    item: Mapping[str, Any] | None = None,
    rules: Mapping[str, Any] | None = None,
) -> tuple[bool, str]:
    """Wendet die Appello-Filterregeln an: Ausschlussliste + Preisdeckel je Währung.

    Rückgabe: ``(ok, reason)``. Ein Preisdeckel ist nur aktiv, wenn für die
    jeweilige Währung ein Cap gesetzt ist; Listings in anderen Währungen
    werden dann abgelehnt. ``item`` wird derzeit nicht ausgewertet (wie im
    Original; ``describe`` nutzt es nur für Logs).
    """
    r = rules or DEFAULT_RULES
    l = listing or {}
    caps = currency_caps(r)
    cap_keys = list(caps)

    acct = str((l.get("account") or {}).get("name") or "")
    excluded = [
        str(s).strip().lower()
        for s in (r.get("excludeAccounts") or [])
        if str(s).strip()
    ]
    if acct and excluded:
        full = acct.lower()
        if full in excluded or account_base(acct) in excluded:
            return False, f"excluded account {acct}"

    if cap_keys:
        price = l.get("price")
        if not price:
            return False, "no price"
        cur = str(price.get("currency") or "").lower()
        if cur not in caps:
            return False, f"currency {cur or '?'} not allowed"
        amount = price.get("amount")
        try:
            amount_f = float(amount)
        except (TypeError, ValueError):
            return False, "bad price amount"
        if amount_f != amount_f or amount_f in (float("inf"), float("-inf")):
            return False, "bad price amount"
        if amount_f > caps[cur]:
            return False, f"price {amount} {cur} > {caps[cur]}"
    return True, "ok"


# ---------------------------------------------------------------------------
# Eryzil: Währungs-Normalisierung (für Watch-Profile)
# ---------------------------------------------------------------------------

_CURRENCY_ALIASES = {"divine orb": "divine", "exalted orb": "exalted"}


def normalize_currency(value: str) -> str:
    """'Divine Orb' -> 'divine' (eryzil ``database.normalise_currency``)."""
    cleaned = str(value).strip().lower()
    return _CURRENCY_ALIASES.get(cleaned, cleaned)


# ---------------------------------------------------------------------------
# scalpel-deals: Preisband und robuste Statistik (Median + MAD)
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class FlagOptions:
    percentile: float = 0.15
    mad_k: float = 2.5
    multiplier: float = 0.6
    min_samples: int = 8


FLAG_DEFAULTS = FlagOptions()
_MAD_SCALE = 1.4826


def in_price_band(
    price_divine: float | None,
    *,
    min_price_divine: float | None = None,
    max_price_divine: float | None = None,
) -> bool:
    """Preisband-Filter (scalpel ``monitor.ts: inPriceBand``)."""
    if min_price_divine is not None and (price_divine is None or price_divine < min_price_divine):
        return False
    if max_price_divine is not None and (price_divine is None or price_divine > max_price_divine):
        return False
    return True


def sorted_finite(samples: Iterable[float]) -> list[float]:
    nums: list[float] = []
    for n in samples:
        try:
            f = float(n)
        except (TypeError, ValueError):
            continue
        if f == f and f not in (float("inf"), float("-inf")) and f > 0:
            nums.append(f)
    return sorted(nums)


def quantile(sorted_values: Sequence[float], q: float) -> float:
    if not sorted_values:
        return float("nan")
    clamped = min(1.0, max(0.0, q))
    idx = (len(sorted_values) - 1) * clamped
    lo = int(idx // 1)
    hi = min(len(sorted_values) - 1, lo + 1)
    if lo == hi or idx == lo:
        return sorted_values[lo]
    t = idx - lo
    return sorted_values[lo] * (1 - t) + sorted_values[hi] * t


def median(sorted_values: Sequence[float]) -> float:
    return quantile(sorted_values, 0.5)


def mad_of(sorted_values: Sequence[float], med: float) -> float:
    deviations = sorted(abs(n - med) for n in sorted_values)
    return median(deviations)


@dataclass(frozen=True)
class ValuationStats:
    count: int
    median: float
    mad: float
    percentile: float
    reasons: tuple[str, ...] = field(default_factory=tuple)


def compute_stats(samples: Iterable[float], percentile: float = 0.15) -> ValuationStats | None:
    ordered = sorted_finite(samples)
    if not ordered:
        return None
    med = median(ordered)
    return ValuationStats(
        count=len(ordered),
        median=med,
        mad=mad_of(ordered, med),
        percentile=quantile(ordered, percentile),
    )


def is_underpriced(
    price: float,
    stats: ValuationStats,
    *,
    percentile: float | None = None,
    mad_k: float | None = None,
    multiplier: float | None = None,
    min_samples: int | None = None,
) -> tuple[bool, tuple[str, ...], float]:
    """Underpriced-Erkennung (scalpel ``valuation.ts: isUnderpriced``).

    Drei unabhängige Auslöser: unter dem Perzentil, unter Median - k*1.4826*MAD
    oder unter ``multiplier * median``. Gibt ``(flagged, reasons, vs_median)``
    zurück.
    """
    cfg = FLAG_DEFAULTS
    p = cfg.percentile if percentile is None else percentile
    k = cfg.mad_k if mad_k is None else mad_k
    mult = cfg.multiplier if multiplier is None else multiplier
    min_n = cfg.min_samples if min_samples is None else min_samples

    vs_median = price / stats.median if stats.median > 0 else float("nan")
    reasons: list[str] = []
    try:
        price_f = float(price)
    except (TypeError, ValueError):
        price_f = float("nan")
    if not (price_f == price_f) or price_f <= 0 or stats.count < min_n:
        return False, (), vs_median
    if price_f < stats.median and price_f <= stats.percentile + 1e-12:
        reasons.append("percentile")
    sigma = _MAD_SCALE * stats.mad
    if stats.mad > 0 and price_f < stats.median - k * sigma:
        reasons.append("mad")
    if mult > 0 and price_f < mult * stats.median:
        reasons.append("multiplier")
    return bool(reasons), tuple(reasons), vs_median


def _norm_mod(text: str) -> str:
    return " ".join(str(text).lower().split()).strip()


def score_mods(
    listing_mods: Sequence[str],
    weights: Sequence[Mapping[str, Any]],
) -> dict[str, Any]:
    """Mod-Filter/Score (scalpel ``valuation.ts: scoreMods``).

    ``weights``: Liste von ``{"text": str, "weight": number, "required": bool}``.
    """
    hay = [_norm_mod(m) for m in listing_mods]
    score = 0.0
    max_score = 0.0
    missing_required = False
    for w in weights:
        needle = _norm_mod(w.get("text", ""))
        if not needle:
            continue
        weight = float(w.get("weight", 0) or 0)
        max_score += max(0.0, weight)
        hit = any(needle in m or m in needle for m in hay)
        if hit:
            score += max(0.0, weight)
        elif w.get("required"):
            missing_required = True
    return {"score": score, "max_score": max_score, "missing_required": missing_required}


# ---------------------------------------------------------------------------
# Gemeinsames Seen-Set (In-Memory, begrenzt)
# ---------------------------------------------------------------------------

class SeenSet:
    """Begrenztes Seen-Set für Listing-IDs (Idee: appello ``seen.slice(-800)``,
    scalpel-deals ``SEEN_CAP = 400``; Dedupe über Listing-ID wie eryzil).
    """

    def __init__(self, max_size: int = 800) -> None:
        if max_size <= 0:
            raise Poe2FilterError("max_size must be > 0")
        self.max_size = max_size
        self._items: list[str] = []
        self._set: set[str] = set()

    def __len__(self) -> int:
        return len(self._items)

    def __contains__(self, item_id: str) -> bool:
        return item_id in self._set

    def add(self, item_id: str) -> bool:
        """Fügt hinzu; True, wenn die ID neu war."""
        if not item_id or item_id in self._set:
            return False
        self._items.append(item_id)
        self._set.add(item_id)
        while len(self._items) > self.max_size:
            old = self._items.pop(0)
            self._set.discard(old)
        return True

    def filter_new(self, ids: Iterable[str]) -> list[str]:
        fresh: list[str] = []
        queued: set[str] = set()
        for item_id in ids:
            if item_id and item_id not in self._set and item_id not in queued:
                fresh.append(item_id)
                queued.add(item_id)
        for item_id in fresh:
            self.add(item_id)
        return fresh
