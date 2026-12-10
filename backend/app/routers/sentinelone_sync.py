from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SentinelOneOrgStat, SentinelOneSyncLog
from app.schemas import (
    SentinelOneOrgStatOut,
    SentinelOneSiteMappingUpsert,
    SentinelOneSiteStandaloneCreate,
    SentinelOneSyncLogResponse,
)
from app.security import get_current_user
from app.services.sentinelone.base import SentinelOneProvider
from app.services.sentinelone.factory import get_sentinelone_provider
from app.services.sentinelone_sync_service import (
    create_standalone_customer_for_site,
    get_unmapped_sites,
    sentinelone_sync_all,
    set_site_mapping,
)

router = APIRouter(prefix="/api/sentinelone", tags=["sentinelone"])


@router.post("/sync", response_model=SentinelOneSyncLogResponse)
def trigger_sentinelone_sync(
    db: Session = Depends(get_db),
    _user: dict[str, str] = Depends(get_current_user),
    provider: SentinelOneProvider = Depends(get_sentinelone_provider),
) -> SentinelOneSyncLog:
    log = sentinelone_sync_all(db, provider)
    if log.status == "failed":
        raise HTTPException(status_code=502, detail=log.error_message or "SentinelOne sync failed")
    return log


@router.get("/sync/status", response_model=SentinelOneSyncLogResponse)
def sentinelone_sync_status(db: Session = Depends(get_db), _user: dict[str, str] = Depends(get_current_user)) -> SentinelOneSyncLog:
    log = db.query(SentinelOneSyncLog).order_by(SentinelOneSyncLog.started_at.desc()).first()
    if log is None:
        raise HTTPException(status_code=404, detail="No SentinelOne sync has run yet")
    return log


@router.get("/unmapped", response_model=list[SentinelOneOrgStatOut])
def list_unmapped_sites(db: Session = Depends(get_db), _user: dict[str, str] = Depends(get_current_user)) -> list[SentinelOneOrgStat]:
    return get_unmapped_sites(db)


@router.post("/mapping", response_model=SentinelOneOrgStatOut)
def upsert_site_mapping(
    payload: SentinelOneSiteMappingUpsert,
    db: Session = Depends(get_db),
    _user: dict[str, str] = Depends(get_current_user),
) -> SentinelOneOrgStat:
    try:
        return set_site_mapping(db, payload.site_id, payload.customer_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/mapping/standalone", response_model=SentinelOneOrgStatOut)
def create_standalone_customer(
    payload: SentinelOneSiteStandaloneCreate,
    db: Session = Depends(get_db),
    _user: dict[str, str] = Depends(get_current_user),
) -> SentinelOneOrgStat:
    try:
        return create_standalone_customer_for_site(db, payload.site_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
