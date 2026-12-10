from datetime import UTC, datetime


def utc_now() -> datetime:
    """The current time as naive UTC, the form the database stores.

    The SQLite DateTime columns are naive: an aware value read back loses its
    offset, and aware and naive datetimes cannot be compared. So every
    timestamp the app writes is UTC with its tzinfo removed - the same value
    the deprecated datetime.utcnow() used to return.
    """
    return datetime.now(UTC).replace(tzinfo=None)
