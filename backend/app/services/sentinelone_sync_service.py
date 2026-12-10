import logging

from sqlalchemy.orm import Session

from app.models import Customer, SentinelOneOrgStat, SentinelOneSyncLog
from app.services.name_matching import find_by_name, normalize_name, unique_normalized_index
from app.services.sentinelone.base import SentinelOneApiError, SentinelOneProvider
from app.timeutil import utc_now

logger = logging.getLogger(__name__)


def apply_sentinelone_stats_to_customer(customer: Customer, row: SentinelOneOrgStat) -> None:
    customer.sentinelone_site_name = row.site_name
    customer.sentinelone_count = row.protected_count
    customer.sentinelone_synced_at = utc_now()


def sentinelone_sync_all(db: Session, provider: SentinelOneProvider) -> SentinelOneSyncLog:
    log = SentinelOneSyncLog(started_at=utc_now(), status="running")
    db.add(log)
    db.commit()
    db.refresh(log)

    try:
        stats = provider.get_site_stats()
        customers = db.query(Customer).all()
        customers_by_id = {c.id: c for c in customers}
        exact_by_name = {c.name.strip().lower(): c for c in customers}
        # Only trust the normalized match when it resolves to exactly one
        # customer - an ambiguous normalized match is worse than none.
        normalized_unique = unique_normalized_index(customers, lambda c: c.name)

        site_rows = {row.site_id: row for row in db.query(SentinelOneOrgStat).all()}

        matched = 0
        unmatched = 0
        for stat in stats:
            row = site_rows.get(stat.site_id)
            if row is None:
                row = SentinelOneOrgStat(site_id=stat.site_id, site_name=stat.site_name)
                db.add(row)
                db.flush()
                site_rows[stat.site_id] = row

            row.site_name = stat.site_name
            row.protected_count = stat.protected_count
            row.synced_at = utc_now()

            # A manually-mapped site (or one auto-matched on a previous sync)
            # keeps its customer_id; only try auto-matching when it's unset,
            # so a manual mapping is never silently overwritten.
            if row.customer_id is None:
                customer = exact_by_name.get(stat.site_name.strip().lower())
                if customer is None:
                    customer = normalized_unique.get(normalize_name(stat.site_name))
                if customer is not None:
                    row.customer_id = customer.id

            if row.customer_id is None:
                unmatched += 1
                continue

            customer = customers_by_id.get(row.customer_id)
            if customer is None:
                unmatched += 1
                continue

            apply_sentinelone_stats_to_customer(customer, row)
            matched += 1

        log.status = "success"
        log.sites_matched = matched
        log.sites_unmatched = unmatched
    except SentinelOneApiError as exc:
        db.rollback()
        db.add(log)
        log.status = "failed"
        log.error_message = str(exc)
    except Exception:
        logger.exception("Unexpected failure during the vendor sync", extra={"vendor": "SentinelOne"})
        db.rollback()
        db.add(log)
        log.status = "failed"
        log.error_message = "Unexpected error during the SentinelOne sync: see the server log"
    finally:
        log.finished_at = utc_now()
        db.commit()
        db.refresh(log)

    return log


def get_unmapped_sites(db: Session) -> list[SentinelOneOrgStat]:
    return (
        db.query(SentinelOneOrgStat)
        .filter(SentinelOneOrgStat.customer_id.is_(None))
        .order_by(SentinelOneOrgStat.site_name)
        .all()
    )


def create_standalone_customer_for_site(db: Session, site_id: str) -> SentinelOneOrgStat:
    """For a SentinelOne site with no StreamOne/ION counterpart: attach it to
    a customer with no ion_customer_id, so it can still be listed (with its
    protection stats) instead of sitting hidden in the unmapped-sites list
    forever. If NinjaOne or Acronis already created a standalone customer
    with a matching name (the same real customer, mapped from another
    integration first), reuse that row instead of creating a duplicate."""
    row = db.query(SentinelOneOrgStat).filter(SentinelOneOrgStat.site_id == site_id).first()
    if row is None:
        raise ValueError(f"Unknown SentinelOne site: {site_id}")
    if row.customer_id is not None:
        raise ValueError(f"SentinelOne site already mapped: {site_id}")

    customer = find_by_name(db.query(Customer).all(), lambda c: c.name, row.site_name)
    if customer is None:
        customer = Customer(ion_customer_id=None, name=row.site_name)
        db.add(customer)
        db.flush()

    row.customer_id = customer.id
    apply_sentinelone_stats_to_customer(customer, row)

    db.commit()
    db.refresh(row)
    return row


def set_site_mapping(db: Session, site_id: str, customer_id: int) -> SentinelOneOrgStat:
    row = db.query(SentinelOneOrgStat).filter(SentinelOneOrgStat.site_id == site_id).first()
    if row is None:
        raise ValueError(f"Unknown SentinelOne site: {site_id}")

    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if customer is None:
        raise ValueError(f"Unknown customer id: {customer_id}")

    row.customer_id = customer_id
    apply_sentinelone_stats_to_customer(customer, row)

    db.commit()
    db.refresh(row)
    return row
