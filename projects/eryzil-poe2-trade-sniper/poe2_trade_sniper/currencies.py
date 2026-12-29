"""Currency choices shown by the profile editor.

Labels are friendly names; values are the identifiers returned in trade listings.
The special official-site choices that compare several currencies are intentionally
omitted because this local app does not guess exchange rates.
"""

CURRENCIES = {
    "Orb of Augmentation": "aug",
    "Orb of Transmutation": "transmute",
    "Exalted Orb": "exalted",
    "Regal Orb": "regal",
    "Chaos Orb": "chaos",
    "Vaal Orb": "vaal",
    "Orb of Alchemy": "alch",
    "Divine Orb": "divine",
    "Orb of Annulment": "annul",
    "Mirror of Kalandra": "mirror",
}


def currency_label(value: str) -> str:
    """Return a display label, including for old/custom database values."""
    for label, identifier in CURRENCIES.items():
        if identifier == value:
            return label
    return value.replace("-", " ").title()
