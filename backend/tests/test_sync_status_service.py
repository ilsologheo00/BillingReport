from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog
from app.services.sync_status_service import latest_successful_sync_at
from tests.db_helpers import add_sync_log

EARLIER = datetime(2026, 3, 2, 8, 0, 0, tzinfo=UTC)
LATER = datetime(2026, 3, 2, 9, 30, 0, tzinfo=UTC)
LATEST = datetime(2026, 3, 2, 11, 15, 0, tzinfo=UTC)


def test_latest_successful_sync_at_no_logs_returns_none(db_session: Session) -> None:
    assert latest_successful_sync_at(db_session) is None


def test_latest_successful_sync_at_only_failed_or_running_returns_none(db_session: Session) -> None:
    add_sync_log(db_session, SyncLog, "failed", LATER)
    add_sync_log(db_session, NinjaSyncLog, "running", None)

    assert latest_successful_sync_at(db_session) is None


def test_latest_successful_sync_at_one_success_returns_its_finished_at_as_utc(db_session: Session) -> None:
    add_sync_log(db_session, NinjaSyncLog, "success", EARLIER)

    result = latest_successful_sync_at(db_session)

    assert result is not None
    assert result.tzinfo is UTC
    assert result == EARLIER


def test_latest_successful_sync_at_picks_most_recent_success_across_tables(db_session: Session) -> None:
    add_sync_log(db_session, SyncLog, "success", EARLIER)
    add_sync_log(db_session, AcronisSyncLog, "success", LATEST)
    add_sync_log(db_session, SentinelOneSyncLog, "success", LATER)

    assert latest_successful_sync_at(db_session) == LATEST


def test_latest_successful_sync_at_ignores_newer_failure(db_session: Session) -> None:
    add_sync_log(db_session, SyncLog, "success", EARLIER)
    add_sync_log(db_session, NinjaSyncLog, "failed", LATEST)

    assert latest_successful_sync_at(db_session) == EARLIER


def test_latest_successful_sync_at_newer_failure_in_same_table_keeps_older_success(db_session: Session) -> None:
    add_sync_log(db_session, AcronisSyncLog, "success", EARLIER)
    add_sync_log(db_session, AcronisSyncLog, "failed", LATER)

    assert latest_successful_sync_at(db_session) == EARLIER
