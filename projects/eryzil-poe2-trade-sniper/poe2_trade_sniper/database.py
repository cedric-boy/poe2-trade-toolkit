"""Small SQLite data layer.

Keeping SQL in this file makes the Streamlit page easier for beginners to read.
"""

import sqlite3
from pathlib import Path
from typing import Any


DB_PATH = Path(__file__).resolve().parent.parent / "poe2_trade_sniper.db"


def normalise_currency(value: str) -> str:
    """Convert beginner-friendly currency names to trade API labels."""
    cleaned = value.strip().lower()
    aliases = {"divine orb": "divine", "exalted orb": "exalted"}
    return aliases.get(cleaned, cleaned)


def connect() -> sqlite3.Connection:
    """Open the database and return rows that behave like dictionaries."""
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def _has_column(connection: sqlite3.Connection, table: str, column: str) -> bool:
    """Return True when a table already contains a column.

    This tiny migration helper keeps upgrades safe for people who already ran
    older versions of the app and have an existing local SQLite database.
    """
    rows = connection.execute(f"PRAGMA table_info({table})").fetchall()
    return any(row["name"] == column for row in rows)


def initialise() -> None:
    """Create tables and tidy exact duplicates from older app versions."""
    with connect() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                league TEXT NOT NULL DEFAULT 'Runes of Aldur',
                search_url TEXT NOT NULL DEFAULT '',
                max_price REAL NOT NULL CHECK (max_price >= 0),
                currency TEXT NOT NULL,
                refresh_seconds INTEGER NOT NULL CHECK (refresh_seconds >= 60),
                enabled INTEGER NOT NULL DEFAULT 1,
                notes TEXT NOT NULL DEFAULT '',
                tags TEXT NOT NULL DEFAULT '',
                last_checked_at TEXT,
                next_check_at TEXT,
                last_error TEXT
            );

            CREATE TABLE IF NOT EXISTS listings (
                id TEXT PRIMARY KEY,
                profile_id INTEGER NOT NULL,
                item_name TEXT NOT NULL,
                price_amount REAL NOT NULL,
                price_currency TEXT NOT NULL,
                whisper TEXT,
                listing_url TEXT,
                account_name TEXT,
                seen INTEGER NOT NULL DEFAULT 0,
                first_seen_at TEXT NOT NULL,
                FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        if not _has_column(db, "profiles", "notes"):
            db.execute("ALTER TABLE profiles ADD COLUMN notes TEXT NOT NULL DEFAULT ''")
        if not _has_column(db, "profiles", "tags"):
            db.execute("ALTER TABLE profiles ADD COLUMN tags TEXT NOT NULL DEFAULT ''")
        if not _has_column(db, "listings", "seen"):
            db.execute("ALTER TABLE listings ADD COLUMN seen INTEGER NOT NULL DEFAULT 0")
        # Early versions added three empty examples. They were visual clutter and
        # never performed checks, so it is safe to remove only those exact rows.
        db.execute(
            """DELETE FROM profiles WHERE search_url = '' AND name IN
               ('Emerald rare attack speed', 'Titan mace upgrade', 'Resistance ring')"""
        )
        db.execute("UPDATE profiles SET currency = 'divine' WHERE lower(currency) = 'divine orb'")
        db.execute("UPDATE profiles SET currency = 'exalted' WHERE lower(currency) = 'exalted orb'")
        # A repeated Save click should not create identical copies. Keep the first.
        db.execute(
            """DELETE FROM profiles WHERE id NOT IN (
                   SELECT MIN(id) FROM profiles
                   GROUP BY name, league, search_url, max_price, currency,
                            refresh_seconds, enabled, notes, tags
               )"""
        )


def profiles() -> list[dict[str, Any]]:
    with connect() as db:
        rows = db.execute("SELECT * FROM profiles ORDER BY name COLLATE NOCASE").fetchall()
    return [dict(row) for row in rows]


def profile(profile_id: int) -> dict[str, Any] | None:
    with connect() as db:
        row = db.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
    return dict(row) if row else None


def save_profile(values: dict[str, Any], profile_id: int | None = None) -> None:
    data = (
        values["name"].strip(), values["league"].strip(), values["search_url"].strip(),
        float(values["max_price"]), normalise_currency(values["currency"]),
        max(60, int(values["refresh_seconds"])), int(values["enabled"]),
        values.get("notes", "").strip(), values.get("tags", "").strip(),
    )
    with connect() as db:
        if profile_id is None:
            duplicate = db.execute(
                """SELECT id FROM profiles WHERE name=? AND league=? AND search_url=?
                   AND max_price=? AND currency=? AND refresh_seconds=? AND enabled=?
                   AND notes=? AND tags=?""",
                data,
            ).fetchone()
            if duplicate:
                return
            db.execute(
                """INSERT INTO profiles
                   (name, league, search_url, max_price, currency, refresh_seconds,
                    enabled, notes, tags)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""", data,
            )
        else:
            db.execute(
                """UPDATE profiles SET name=?, league=?, search_url=?, max_price=?,
                   currency=?, refresh_seconds=?, enabled=?, notes=?, tags=? WHERE id=?""",
                data + (profile_id,),
            )


def duplicate_profile(profile_id: int) -> int | None:
    """Duplicate a profile and return the new local id."""
    original = profile(profile_id)
    if not original:
        return None

    base_name = f'{original["name"]} Copy'
    with connect() as db:
        copy_name = base_name
        counter = 2
        while db.execute("SELECT 1 FROM profiles WHERE name = ?", (copy_name,)).fetchone():
            copy_name = f"{base_name} {counter}"
            counter += 1

        cursor = db.execute(
            """INSERT INTO profiles
               (name, league, search_url, max_price, currency, refresh_seconds,
                enabled, notes, tags)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                copy_name,
                original["league"],
                original["search_url"],
                original["max_price"],
                original["currency"],
                original["refresh_seconds"],
                original["enabled"],
                original.get("notes", ""),
                original.get("tags", ""),
            ),
        )
        return int(cursor.lastrowid)


def delete_profile(profile_id: int) -> None:
    with connect() as db:
        db.execute("DELETE FROM listings WHERE profile_id = ?", (profile_id,))
        db.execute("DELETE FROM profiles WHERE id = ?", (profile_id,))


def pause_all_profiles() -> int:
    """Disable every watch profile. Return the number of rows changed."""
    with connect() as db:
        cursor = db.execute("UPDATE profiles SET enabled = 0 WHERE enabled = 1")
        return int(cursor.rowcount)


def due_profiles(now_iso: str) -> list[dict[str, Any]]:
    with connect() as db:
        rows = db.execute(
            """SELECT * FROM profiles WHERE enabled = 1 AND search_url <> ''
               AND (next_check_at IS NULL OR next_check_at <= ?)""", (now_iso,),
        ).fetchall()
    return [dict(row) for row in rows]


def update_check(profile_id: int, checked_at: str, next_at: str, error: str | None) -> None:
    with connect() as db:
        db.execute(
            "UPDATE profiles SET last_checked_at=?, next_check_at=?, last_error=? WHERE id=?",
            (checked_at, next_at, error, profile_id),
        )


def remember_listing(profile_id: int, listing: dict[str, Any], seen_at: str) -> bool:
    """Store a listing. Return True only when it was not seen before."""
    with connect() as db:
        cursor = db.execute(
            """INSERT OR IGNORE INTO listings
               (id, profile_id, item_name, price_amount, price_currency, whisper,
                listing_url, account_name, first_seen_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (listing["id"], profile_id, listing["item_name"], listing["price_amount"],
             listing["price_currency"], listing.get("whisper"), listing.get("listing_url"),
             listing.get("account_name"), seen_at),
        )
        return cursor.rowcount == 1


def latest_listings(limit: int = 100) -> list[dict[str, Any]]:
    return listings(limit=limit)


def listings(limit: int = 100, offset: int = 0, unseen_only: bool = False) -> list[dict[str, Any]]:
    """Return remembered matches newest-first."""
    where = "WHERE listings.seen = 0" if unseen_only else ""
    with connect() as db:
        rows = db.execute(
            """SELECT listings.*, profiles.name AS profile_name
               FROM listings JOIN profiles ON profiles.id = listings.profile_id
               {where}
               ORDER BY first_seen_at DESC LIMIT ? OFFSET ?""".format(where=where),
            (limit, offset),
        ).fetchall()
    return [dict(row) for row in rows]


def listing_count() -> int:
    """Return the total number of remembered matches."""
    with connect() as db:
        return int(db.execute("SELECT COUNT(*) FROM listings").fetchone()[0])


def unseen_listing_count() -> int:
    """Return how many remembered matches are still marked unseen."""
    with connect() as db:
        return int(db.execute("SELECT COUNT(*) FROM listings WHERE seen = 0").fetchone()[0])


def mark_all_seen() -> int:
    """Mark every remembered match as seen."""
    with connect() as db:
        cursor = db.execute("UPDATE listings SET seen = 1 WHERE seen = 0")
        return int(cursor.rowcount)


def clear_listings() -> int:
    """Clear local match history without touching watch profiles."""
    with connect() as db:
        cursor = db.execute("DELETE FROM listings")
        return int(cursor.rowcount)


def get_setting(key: str, default: str = "") -> str:
    with connect() as db:
        row = db.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row[0] if row else default


def set_setting(key: str, value: str) -> None:
    with connect() as db:
        db.execute(
            """INSERT INTO settings (key, value) VALUES (?, ?)
               ON CONFLICT(key) DO UPDATE SET value=excluded.value""",
            (key, value),
        )
