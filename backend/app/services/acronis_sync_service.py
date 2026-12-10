import logging
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import AcronisOrgStat, AcronisSyncLog, Customer
from app.services.acronis.base import AcronisApiError, AcronisProvider
from app.services.name_matching import find_by_name, normalize_name, unique_normalized_index
from app.timeutil import utc_now

logger = logging.getLogger(__name__)


def _summed_capacity(values: list[Decimal | None]) -> Decimal | None:
    """Sum a total/quota field across tenants, e.g. backup_total_bytes - but
    if any contributing tenant has no fixed cap (None, per-workload billing),
    the combined total is unknown too rather than a partial number."""
    if any(value is None for value in values):
        return None
    return sum((value for value in values if value is not None), Decimal(0))


def _summed_bytes(values: list[Decimal | None]) -> Decimal:
    """Sum a used-bytes field across tenants; a tenant with no value stored counts as 0."""
    return sum((value or Decimal(0) for value in values), Decimal(0))


def _summed_count(values: list[int | None]) -> int:
    """Sum a machine/seat count across tenants; a tenant with no value stored counts as 0."""
    return sum(value or 0 for value in values)


def _bytes_or_none(value: int | None) -> Decimal | None:
    return Decimal(value) if value is not None else None


def apply_acronis_stats_to_customer(customer: Customer, stats: list[AcronisOrgStat]) -> None:
    """Set a customer's Acronis fields from every tenant currently mapped to
    it, summed together. A customer can have more than one Acronis tenant -
    e.g. a parent account with separately-protected sub-tenants - so this
    always recomputes from the full set rather than applying one tenant at a
    time, which would just leave whichever tenant was last processed."""
    if not stats:
        customer.acronis_tenant_name = None
        customer.backup_total_bytes = None
        customer.backup_used_bytes = None
        customer.backup_server_count = None
        customer.backup_workstation_count = None
        customer.backup_vm_count = None
        customer.backup_mailboxes_count = None
        customer.dr_storage_total_bytes = None
        customer.dr_storage_used_bytes = None
        customer.acronis_synced_at = None
        return

    customer.acronis_tenant_name = stats[0].tenant_name if len(stats) == 1 else ", ".join(
        sorted(stat.tenant_name for stat in stats)
    )
    customer.backup_total_bytes = _summed_capacity([stat.backup_total_bytes for stat in stats])
    customer.backup_used_bytes = _summed_bytes([stat.backup_used_bytes for stat in stats])
    customer.backup_server_count = _summed_count([stat.backup_server_count for stat in stats])
    customer.backup_workstation_count = _summed_count([stat.backup_workstation_count for stat in stats])
    customer.backup_vm_count = _summed_count([stat.backup_vm_count for stat in stats])
    customer.backup_mailboxes_count = _summed_count([stat.backup_mailboxes_count for stat in stats])
    customer.dr_storage_total_bytes = _summed_capacity([stat.dr_storage_total_bytes for stat in stats])
    customer.dr_storage_used_bytes = _summed_bytes([stat.dr_storage_used_bytes for stat in stats])
    customer.acronis_synced_at = max((stat.synced_at for stat in stats if stat.synced_at is not None), default=None)


def acronis_sync_all(db: Session, provider: AcronisProvider) -> AcronisSyncLog:
    log = AcronisSyncLog(started_at=utc_now(), status="running")
    db.add(log)
    db.commit()
    db.refresh(log)

    try:
        stats = provider.get_tenant_stats()
        customers = db.query(Customer).all()
        customers_by_id = {c.id: c for c in customers}
        exact_by_name = {c.name.strip().lower(): c for c in customers}
        # Only trust the normalized match when it resolves to exactly one
        # customer - an ambiguous normalized match is worse than none.
        normalized_unique = unique_normalized_index(customers, lambda c: c.name)

        org_rows = {row.tenant_id: row for row in db.query(AcronisOrgStat).all()}

        matched = 0
        unmatched = 0
        touched_customer_ids: set[int] = set()
        for stat in stats:
            row = org_rows.get(stat.tenant_id)
            if row is None:
                row = AcronisOrgStat(tenant_id=stat.tenant_id, tenant_name=stat.tenant_name)
                db.add(row)
                db.flush()
                org_rows[stat.tenant_id] = row

            row.tenant_name = stat.tenant_name
            row.backup_total_bytes = _bytes_or_none(stat.backup_total_bytes)
            row.backup_used_bytes = Decimal(stat.backup_used_bytes)
            row.backup_server_count = stat.backup_server_count
            row.backup_workstation_count = stat.backup_workstation_count
            row.backup_vm_count = stat.backup_vm_count
            row.backup_mailboxes_count = stat.backup_mailboxes_count
            row.dr_storage_total_bytes = _bytes_or_none(stat.dr_storage_total_bytes)
            row.dr_storage_used_bytes = Decimal(stat.dr_storage_used_bytes)
            row.synced_at = utc_now()

            # A manually-mapped tenant (or one auto-matched on a previous
            # sync) keeps its customer_id; only try auto-matching when it's
            # unset, so a manual mapping is never silently overwritten.
            if row.customer_id is None:
                customer = exact_by_name.get(stat.tenant_name.strip().lower())
                if customer is None:
                    customer = normalized_unique.get(normalize_name(stat.tenant_name))
                if customer is not None:
                    row.customer_id = customer.id

            if row.customer_id is None:
                unmatched += 1
                continue

            customer = customers_by_id.get(row.customer_id)
            if customer is None:
                unmatched += 1
                continue

            touched_customer_ids.add(row.customer_id)
            matched += 1

        # Recomputed once per customer after the loop, not per tenant inside
        # it - a customer with several tenants mapped to it (e.g. a parent
        # account with sub-tenants) needs its fields summed across all of
        # them, not just set from whichever tenant was processed last.
        for customer_id in touched_customer_ids:
            _recompute_customer_acronis_fields(db, customer_id)

        log.status = "success"
        log.tenants_matched = matched
        log.tenants_unmatched = unmatched
    except AcronisApiError as exc:
        db.rollback()
        db.add(log)
        log.status = "failed"
        log.error_message = str(exc)
    except Exception:
        logger.exception("Unexpected failure during the vendor sync", extra={"vendor": "Acronis"})
        db.rollback()
        db.add(log)
        log.status = "failed"
        log.error_message = "Unexpected error during the Acronis sync: see the server log"
    finally:
        log.finished_at = utc_now()
        db.commit()
        db.refresh(log)

    return log


def _recompute_customer_acronis_fields(db: Session, customer_id: int) -> None:
    """Re-derive a customer's Acronis-backup fields from whichever tenants
    still point at it. Needed whenever a tenant is re-pointed away from a
    customer it was previously mapped to (e.g. undoing a wrong mapping left
    over from a customer merge), since that customer's own fields can't just
    be left as they were - they may have come from the tenant that just left."""
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if customer is None:
        return
    stats = db.query(AcronisOrgStat).filter(AcronisOrgStat.customer_id == customer_id).all()
    apply_acronis_stats_to_customer(customer, stats)


def create_standalone_customer_for_tenant(db: Session, tenant_id: str) -> AcronisOrgStat:
    """Point an Acronis tenant at a customer of its own, named after the
    tenant - for a tenant with no StreamOne/ION counterpart so it doesn't sit
    hidden in the unmapped-tenants list forever, or to split one back out of
    a customer it's currently (wrongly) mapped to, e.g. after an accidental
    customer merge. If NinjaOne already created a standalone customer with a
    matching name, or this tenant had one before, reuse that row instead of
    creating a duplicate."""
    row = db.query(AcronisOrgStat).filter(AcronisOrgStat.tenant_id == tenant_id).first()
    if row is None:
        raise ValueError(f"Unknown Acronis tenant: {tenant_id}")

    previous_customer_id = row.customer_id

    customer = find_by_name(db.query(Customer).all(), lambda c: c.name, row.tenant_name)
    if customer is None:
        customer = Customer(ion_customer_id=None, name=row.tenant_name)
        db.add(customer)
        db.flush()

    row.customer_id = customer.id
    db.flush()
    _recompute_customer_acronis_fields(db, customer.id)
    if previous_customer_id is not None and previous_customer_id != customer.id:
        _recompute_customer_acronis_fields(db, previous_customer_id)

    db.commit()
    db.refresh(row)
    return row


def get_unmapped_tenants(db: Session) -> list[AcronisOrgStat]:
    return db.query(AcronisOrgStat).filter(AcronisOrgStat.customer_id.is_(None)).order_by(AcronisOrgStat.tenant_name).all()


def get_all_tenants(db: Session) -> list[AcronisOrgStat]:
    return db.query(AcronisOrgStat).order_by(AcronisOrgStat.tenant_name).all()


def set_tenant_mapping(db: Session, tenant_id: str, customer_id: int) -> AcronisOrgStat:
    row = db.query(AcronisOrgStat).filter(AcronisOrgStat.tenant_id == tenant_id).first()
    if row is None:
        raise ValueError(f"Unknown Acronis tenant: {tenant_id}")

    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if customer is None:
        raise ValueError(f"Unknown customer id: {customer_id}")

    previous_customer_id = row.customer_id
    row.customer_id = customer_id
    db.flush()
    _recompute_customer_acronis_fields(db, customer_id)
    if previous_customer_id is not None and previous_customer_id != customer_id:
        _recompute_customer_acronis_fields(db, previous_customer_id)

    db.commit()
    db.refresh(row)
    return row
