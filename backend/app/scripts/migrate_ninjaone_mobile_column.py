"""One-off migration: add the `mobile_count` column to `customers` and
`ninja_org_stats`. SQLAlchemy's create_all() only creates missing tables,
never adds columns to existing ones, so this must be run manually after
deploying this feature to an existing database. Safe to re-run - skips
columns that already exist.

Usage (inside the backend container): python -m app.scripts.migrate_ninjaone_mobile_column
"""

import logging
import sqlite3

from app.config import settings

logger = logging.getLogger(__name__)


def main() -> None:
    db_path = settings.database_url.removeprefix("sqlite:///")
    conn = sqlite3.connect(db_path)
    try:
        added = []
        for table in ("customers", "ninja_org_stats"):
            existing = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
            if "mobile_count" not in existing:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN mobile_count INTEGER")
                added.append(f"{table}.mobile_count")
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
