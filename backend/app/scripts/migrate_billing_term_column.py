"""One-off migration: add the `billing_term` column to `license_lines` (the subscription's
commitment duration from StreamOne ION, e.g. "P12M"). SQLAlchemy's create_all() only creates
missing tables, never adds columns to existing ones, so this must be run manually after
deploying this feature to an existing database. Safe to re-run - skips the column if it
already exists. The term fills in at the next ION sync.

Usage (inside the backend container): python -m app.scripts.migrate_billing_term_column
"""

import logging
import sqlite3

from app.config import settings

logger = logging.getLogger(__name__)


def main() -> None:
    db_path = settings.database_url.removeprefix("sqlite:///")
    conn = sqlite3.connect(db_path)
    try:
        existing = {row[1] for row in conn.execute("PRAGMA table_info(license_lines)")}
        added = "billing_term" not in existing
        if added:
            conn.execute("ALTER TABLE license_lines ADD COLUMN billing_term VARCHAR")
        conn.commit()
    finally:
        conn.close()

    if added:
        logger.info("Added column %s", "license_lines.billing_term")
    else:
        logger.info("No column to add - already up to date.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    main()
