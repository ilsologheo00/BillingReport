"""One-off migration: add the SentinelOne tracking columns to `customers`
(`sentinelone_site_name`, `sentinelone_synced_at` - `sentinelone_count`
already existed, written until now by the NinjaOne integration). The new
`sentinelone_sync_logs` and `sentinelone_org_stats` tables don't need this
script - SQLAlchemy's create_all() creates missing tables automatically on
startup, it just never adds columns to existing ones. Safe to re-run - skips
columns that already exist.

Usage (inside the backend container): python -m app.scripts.migrate_sentinelone_columns
"""

import logging
import sqlite3

from app.config import settings

logger = logging.getLogger(__name__)

_NEW_COLUMNS = [
    ("sentinelone_site_name", "VARCHAR"),
    ("sentinelone_synced_at", "DATETIME"),
]


def main() -> None:
    db_path = settings.database_url.removeprefix("sqlite:///")
    conn = sqlite3.connect(db_path)
    try:
        added = []
        existing = {row[1] for row in conn.execute("PRAGMA table_info(customers)")}
        for name, coltype in _NEW_COLUMNS:
            if name not in existing:
                conn.execute(f"ALTER TABLE customers ADD COLUMN {name} {coltype}")
                added.append(f"customers.{name}")
        conn.commit()
    finally:
        conn.close()

    if added:
        logger.info("Added columns: %s", ", ".join(added))
    else:
        logger.info("No columns to add - already up to date.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    main()
