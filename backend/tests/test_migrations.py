import sqlite3
from pathlib import Path

import pytest

from app.config import settings
from app.scripts import migrate_billing_term_column


def _columns(db_path: Path) -> list[str]:
    conn = sqlite3.connect(db_path)
    try:
        return [str(row[1]) for row in conn.execute("PRAGMA table_info(license_lines)")]
    finally:
        conn.close()


def test_migrate_billing_term_adds_column_once(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = tmp_path / "before.db"
    conn = sqlite3.connect(db_path)
    try:
        conn.execute("CREATE TABLE license_lines (id INTEGER PRIMARY KEY, billing_period VARCHAR)")
        conn.commit()
    finally:
        conn.close()
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_path}")

    migrate_billing_term_column.main()
    migrate_billing_term_column.main()

    assert _columns(db_path).count("billing_term") == 1
