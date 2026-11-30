from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AcronisSyncLog
from app.schemas import (
    AcronisOrgStatOut,
    AcronisSyncLogResponse,
    AcronisTenantMappingUpsert,
    AcronisTenantStandaloneCreate,
)
from app.security import get_current_user
from app.services.acronis.base import AcronisProvider
from app.services.acronis.factory import get_acronis_provider
from app.services.acronis_sync_service import (
    acronis_sync_all,
    create_standalone_customer_for_tenant,
    get_all_tenants,
    get_unmapped_tenants,
    set_tenant_mapping,
)

router = APIRouter(prefix="/api/acronis", tags=["acronis"])


def _tenant_out(row) -> AcronisOrgStatOut:
    return AcronisOrgStatOut(
        tenant_id=row.tenant_id,
        tenant_name=row.tenant_name,
        backup_total_bytes=row.backup_total_bytes,
        backup_used_bytes=row.backup_used_bytes,
        backup_server_count=row.backup_server_count,
        backup_workstation_count=row.backup_workstation_count,
        backup_vm_count=row.backup_vm_count,
        backup_mailboxes_count=row.backup_mailboxes_count,
        synced_at=row.synced_at,
        customer_id=row.customer_id,
        customer_name=row.customer.name if row.customer else None,
    )


@router.post("/sync", response_model=AcronisSyncLogResponse)
def trigger_acronis_sync(
    db: Session = Depends(get_db),
    _user: dict = Depends(get_current_user),
    provider: AcronisProvider = Depends(get_acronis_provider),
):
    log = acronis_sync_all(db, provider)
    if log.status == "failed":
        raise HTTPException(status_code=502, detail=log.error_message or "Acronis sync failed")
    return log


@router.get("/sync/status", response_model=AcronisSyncLogResponse)
def acronis_sync_status(db: Session = Depends(get_db), _user: dict = Depends(get_current_user)):
    log = db.query(AcronisSyncLog).order_by(AcronisSyncLog.started_at.desc()).first()
    if log is None:
        raise HTTPException(status_code=404, detail="No Acronis sync has run yet")
    return log


@router.get("/unmapped", response_model=list[AcronisOrgStatOut])
def list_unmapped_tenants(db: Session = Depends(get_db), _user: dict = Depends(get_current_user)):
    return [_tenant_out(row) for row in get_unmapped_tenants(db)]


@router.get("/tenants", response_model=list[AcronisOrgStatOut])
def list_all_tenants(db: Session = Depends(get_db), _user: dict = Depends(get_current_user)):
    return [_tenant_out(row) for row in get_all_tenants(db)]


@router.post("/mapping", response_model=AcronisOrgStatOut)
def upsert_tenant_mapping(
    payload: AcronisTenantMappingUpsert,
    db: Session = Depends(get_db),
    _user: dict = Depends(get_current_user),
):
    try:
        return _tenant_out(set_tenant_mapping(db, payload.tenant_id, payload.customer_id))
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/mapping/standalone", response_model=AcronisOrgStatOut)
def create_standalone_customer(
    payload: AcronisTenantStandaloneCreate,
    db: Session = Depends(get_db),
    _user: dict = Depends(get_current_user),
):
    try:
        return _tenant_out(create_standalone_customer_for_tenant(db, payload.tenant_id))
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
