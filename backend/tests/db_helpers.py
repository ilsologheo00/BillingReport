from sqlalchemy.orm import Session


def reloaded[T](db_session: Session, row: T) -> T:
    """Refresh a row from the database and hand it back, so a test reads its stored state.

    Returning it (instead of calling db_session.refresh alone) also tells the type checker that
    the attributes may have changed since the test last asserted on them.
    """
    db_session.refresh(row)
    return row
