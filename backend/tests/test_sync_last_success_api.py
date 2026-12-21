from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import SentinelOneSyncLog, SyncLog
from tests.db_helpers import add_sync_log

LAST_SUCCESS_URL = "/api/sync/last-success"
EARLIER = datetime(2026, 3, 2, 8, 0, 0, tzinfo=UTC)
LATER = datetime(2026, 3, 2, 9, 30, 0, tzinfo=UTC)


def test_last_success_without_auth_is_rejected(client: TestClient) -> None:
    resp = client.get(LAST_SUCCESS_URL)

    assert resp.status_code in (401, 403)


def test_last_success_no_successful_sync_returns_null(
    client: TestClient, auth_headers: dict[str, str], db_session: Session
) -> None:
    add_sync_log(db_session, SyncLog, "failed", EARLIER)

    resp = client.get(LAST_SUCCESS_URL, headers=auth_headers)

    assert resp.status_code == 200
    assert resp.json() == {"last_success_at": None}


def test_last_success_returns_latest_success_with_utc_offset(
    client: TestClient, auth_headers: dict[str, str], db_session: Session
) -> None:
    add_sync_log(db_session, SyncLog, "success", EARLIER)
    add_sync_log(db_session, SentinelOneSyncLog, "success", LATER)

    resp = client.get(LAST_SUCCESS_URL, headers=auth_headers)

    assert resp.status_code == 200
    last_success_at = datetime.fromisoformat(resp.json()["last_success_at"])
    assert last_success_at.utcoffset() == timedelta(0)
    assert last_success_at == LATER
