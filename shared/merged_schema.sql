-- Vorgeschlagenes gemeinsames SQLite-Schema (NEU, MIT).
-- Grundlage: Eryzil-Schema (profiles, listings, settings) + scalpel-deals
-- Watch/History + appello Seen-Set + Filterfelder aus allen Projekten.
-- Dieses Schema ist ein Entwurf für zukünftige Integration, kein Bestand der
-- Originalprojekte. Jedes Original behält seine eigene Persistenz.

PRAGMA foreign_keys = ON;

-- Watch-Profil (Eryzil: profiles, erweitert um scalpel-Filterparameter)
CREATE TABLE IF NOT EXISTS watch_profiles (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT NOT NULL,
    league            TEXT NOT NULL DEFAULT '',
    search_url        TEXT NOT NULL DEFAULT '',
    max_price         REAL,
    min_price         REAL,
    currency          TEXT NOT NULL DEFAULT 'divine',
    refresh_seconds   INTEGER NOT NULL DEFAULT 60 CHECK (refresh_seconds >= 15),
    enabled           INTEGER NOT NULL DEFAULT 1,
    notes             TEXT NOT NULL DEFAULT '',
    tags              TEXT NOT NULL DEFAULT '',
    -- Filterparameter im Stil von scalpel-deals:
    flag_multiplier   REAL NOT NULL DEFAULT 0.6,
    percentile        REAL NOT NULL DEFAULT 0.15,
    mad_k             REAL NOT NULL DEFAULT 2.5,
    min_samples       INTEGER NOT NULL DEFAULT 8,
    min_price_divine  REAL,
    max_price_divine  REAL,
    notify_cooldown_ms INTEGER NOT NULL DEFAULT 120000,
    last_checked_at   TEXT,
    next_check_at     TEXT,
    last_error        TEXT,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- Gefundene Listings (Eryzil: listings, erweitert)
CREATE TABLE IF NOT EXISTS listings (
    id                TEXT PRIMARY KEY,              -- Trade-API-Listing-ID
    profile_id        INTEGER REFERENCES watch_profiles(id) ON DELETE CASCADE,
    item_name         TEXT NOT NULL,
    base_type         TEXT,
    price_amount      REAL NOT NULL,
    price_currency    TEXT NOT NULL,
    price_divine      REAL,
    whisper           TEXT,
    listing_url       TEXT,
    account_name      TEXT,
    online            INTEGER NOT NULL DEFAULT 1,
    explicit_mods     TEXT,                          -- JSON-Array
    implicit_mods     TEXT,                          -- JSON-Array
    seen              INTEGER NOT NULL DEFAULT 0,
    first_seen_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_listings_profile_seen ON listings(profile_id, seen);
CREATE INDEX IF NOT EXISTS idx_listings_first_seen ON listings(first_seen_at);

-- Preisverlauf je Watch (scalpel-deals: WatchHistory.prices / seenIds)
CREATE TABLE IF NOT EXISTS watch_price_history (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id        INTEGER NOT NULL REFERENCES watch_profiles(id) ON DELETE CASCADE,
    price_divine      REAL NOT NULL CHECK (price_divine > 0),
    observed_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_history_profile_time ON watch_price_history(profile_id, observed_at);

-- Alarm-Feed (scalpel-deals: Alert) / Benachrichtigungen
CREATE TABLE IF NOT EXISTS alerts (
    id                TEXT PRIMARY KEY,
    profile_id        INTEGER REFERENCES watch_profiles(id) ON DELETE CASCADE,
    listing_id        TEXT NOT NULL,
    item_name         TEXT NOT NULL,
    price_label       TEXT,
    price_divine      REAL,
    vs_median         REAL,
    reasons           TEXT,                          -- JSON-Array (percentile/mad/multiplier)
    score_label       TEXT,
    trade_url         TEXT,
    whisper           TEXT,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- Einstellungen (Eryzil: settings key/value)
CREATE TABLE IF NOT EXISTS settings (
    key               TEXT PRIMARY KEY,
    value             TEXT NOT NULL
);
