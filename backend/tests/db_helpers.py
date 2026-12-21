from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog

type SyncLogModel = type[SyncLog] | type[NinjaSyncLog] | type[AcronisSyncLog] | type[SentinelOneSyncLog]


def reloaded[T](db_session: Session, row: T) -> T:
    """Refresh a row from the database and hand it back, so a test reads its stored state.

    Returning it (instead of calling db_session.refresh alone) also tells the type checker that
    the attributes may have changed since the test last asserted on them.
    """
    db_session.refresh(row)
    return row


def add_sync_log(db_session: Session, model: SyncLogModel, status: str, finished_at: datetime | None) -> None:
    """Store one sync log row of any service, with the status and end time a test is about.

    The time is stored as the app stores it (app/timeutil.py): UTC with its tzinfo removed.
    """
    stored = None if finished_at is None else finished_at.astimezone(UTC).replace(tzinfo=None)
    db_session.add(model(started_at=stored, finished_at=stored, status=status))
    db_session.commit()
