from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog

_SUCCESS = "success"


def latest_successful_sync_at(db: Session) -> datetime | None:
    """The latest successful sync of any service as an aware UTC instant, or None when none ever succeeded."""
    finished = [
        db.scalar(select(func.max(SyncLog.finished_at)).where(SyncLog.status == _SUCCESS)),
        db.scalar(select(func.max(NinjaSyncLog.finished_at)).where(NinjaSyncLog.status == _SUCCESS)),
        db.scalar(select(func.max(AcronisSyncLog.finished_at)).where(AcronisSyncLog.status == _SUCCESS)),
        db.scalar(select(func.max(SentinelOneSyncLog.finished_at)).where(SentinelOneSyncLog.status == _SUCCESS)),
    ]
    known = [instant for instant in finished if instant is not None]
    if not known:
        return None
    # Stored values are naive UTC (app/timeutil.py), so attaching UTC states what they already are.
    return max(known).replace(tzinfo=UTC)
