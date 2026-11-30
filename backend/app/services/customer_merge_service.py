import json
from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import (
    AcronisOrgStat,
    Customer,
    CustomerMergeLog,
    LicenseLine,
    NinjaOrgStat,
    SellPrice,
    SentinelOneOrgStat,
)
from app.services.acronis_sync_service import apply_acronis_stats_to_customer
from app.services.sentinelone_sync_service import apply_sentinelone_stats_to_customer

# The only Customer fields that matter for recreating its identity on undo -
# everything else (ninja_org_name, backup_*, etc.) is re-derived fresh from
# whichever stat rows end up pointing at it, by _recompute_provider_fields.
_IDENTITY_FIELDS = ["name", "ion_customer_id", "consolidate_license_lines"]


def _reset_provider_fields(customer: Customer) -> None:
    customer.ninja_org_name = None
    customer.device_count = None
    customer.mobile_count = None
    customer.ninja_synced_at = None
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
    customer.sentinelone_site_name = None
    customer.sentinelone_count = None
    customer.sentinelone_synced_at = None


def _recompute_provider_fields(db: Session, customer: Customer) -> None:
    """(Re)derive a customer's Ninja/Acronis/SentinelOne fields from whichever
    stat rows currently point at it. Needed after merge/undo, where a
    customer's set of linked orgs/tenants/sites can gain or lose members."""
    _reset_provider_fields(customer)
    for stat in db.query(NinjaOrgStat).filter(NinjaOrgStat.customer_id == customer.id).all():
        customer.ninja_org_name = stat.org_name
        customer.device_count = stat.device_count
        customer.mobile_count = stat.mobile_count
        customer.ninja_synced_at = datetime.utcnow()
    for stat in db.query(AcronisOrgStat).filter(AcronisOrgStat.customer_id == customer.id).all():
        apply_acronis_stats_to_customer(customer, stat)
    for stat in db.query(SentinelOneOrgStat).filter(SentinelOneOrgStat.customer_id == customer.id).all():
        apply_sentinelone_stats_to_customer(customer, stat)


def merge_customers(db: Session, keep_customer_id: int, merge_customer_id: int) -> Customer:
    """Merge `merge_customer_id` into `keep_customer_id`: move its NinjaOne/Acronis
    links, license lines and sell prices onto the surviving customer, then delete
    the now-empty duplicate. Used when the same real customer ended up as two
    rows (e.g. a NinjaOne org and an Acronis tenant with different display names
    that name-matching couldn't tell apart, like "Buratti" vs "Buratti Ilde").

    Records a CustomerMergeLog snapshot first, so this can be reversed later
    with undo_merge() - the merged-away row itself is hard-deleted and
    otherwise unrecoverable."""
    if keep_customer_id == merge_customer_id:
        raise ValueError("Cannot merge a customer into itself")

    keep = db.query(Customer).filter(Customer.id == keep_customer_id).first()
    if keep is None:
        raise ValueError(f"Unknown customer id: {keep_customer_id}")
    merge = db.query(Customer).filter(Customer.id == merge_customer_id).first()
    if merge is None:
        raise ValueError(f"Unknown customer id: {merge_customer_id}")

    license_line_ids = [
        id_ for (id_,) in db.query(LicenseLine.id).filter(LicenseLine.customer_id == merge_customer_id)
    ]
    ninja_org_stat_ids = [
        id_ for (id_,) in db.query(NinjaOrgStat.id).filter(NinjaOrgStat.customer_id == merge_customer_id)
    ]
    acronis_org_stat_ids = [
        id_ for (id_,) in db.query(AcronisOrgStat.id).filter(AcronisOrgStat.customer_id == merge_customer_id)
    ]
    sentinelone_org_stat_ids = [
        id_ for (id_,) in db.query(SentinelOneOrgStat.id).filter(SentinelOneOrgStat.customer_id == merge_customer_id)
    ]
    customer_snapshot = {field: getattr(merge, field) for field in _IDENTITY_FIELDS}

    # PurchaseOrder keys off license_line_id, not customer_id, so it travels
    # automatically with the reassignment below - nothing to move/snapshot by hand.
    db.query(LicenseLine).filter(LicenseLine.customer_id == merge_customer_id).update(
        {"customer_id": keep_customer_id}
    )

    # SellPrice has a unique (customer_id, sku) constraint - if the surviving
    # customer already has a price for a SKU also priced on the duplicate, keep
    # the surviving customer's price and drop the duplicate's rather than erroring.
    # Both outcomes are recorded so undo_merge() can replay them.
    keep_skus = {
        sku for (sku,) in db.query(SellPrice.sku).filter(SellPrice.customer_id == keep_customer_id)
    }
    sell_price_moved_ids: list[int] = []
    sell_price_deleted: list[dict] = []
    for price in db.query(SellPrice).filter(SellPrice.customer_id == merge_customer_id).all():
        if price.sku in keep_skus:
            sell_price_deleted.append({"sku": price.sku, "unit_price": str(price.unit_price)})
            db.delete(price)
        else:
            price.customer_id = keep_customer_id
            sell_price_moved_ids.append(price.id)
    db.flush()

    db.query(NinjaOrgStat).filter(NinjaOrgStat.customer_id == merge_customer_id).update(
        {"customer_id": keep_customer_id}
    )
    db.query(AcronisOrgStat).filter(AcronisOrgStat.customer_id == merge_customer_id).update(
        {"customer_id": keep_customer_id}
    )
    db.query(SentinelOneOrgStat).filter(SentinelOneOrgStat.customer_id == merge_customer_id).update(
        {"customer_id": keep_customer_id}
    )
    db.flush()

    _recompute_provider_fields(db, keep)

    db.add(
        CustomerMergeLog(
            keep_customer_id=keep_customer_id,
            merged_customer_name=merge.name,
            snapshot=json.dumps(
                {
                    "customer": customer_snapshot,
                    "license_line_ids": license_line_ids,
                    "sell_price_moved_ids": sell_price_moved_ids,
                    "sell_price_deleted": sell_price_deleted,
                    "ninja_org_stat_ids": ninja_org_stat_ids,
                    "acronis_org_stat_ids": acronis_org_stat_ids,
                    "sentinelone_org_stat_ids": sentinelone_org_stat_ids,
                }
            ),
        )
    )

    db.delete(merge)
    db.commit()
    db.refresh(keep)
    return keep


def undo_merge(db: Session, merge_log_id: int) -> Customer:
    """Reverse a previous merge_customers() call. Recreates the merged-away
    customer - reusing an existing row with the same ion_customer_id if one
    has since reappeared via an ION sync, instead of creating a duplicate -
    and moves back exactly the rows recorded in the snapshot, but only the
    ones still actually on the keep customer, so anything that moved again
    for an unrelated reason afterwards is left alone."""
    log = db.query(CustomerMergeLog).filter(CustomerMergeLog.id == merge_log_id).first()
    if log is None:
        raise ValueError(f"Unknown merge log id: {merge_log_id}")
    if log.undone_at is not None:
        raise ValueError("This merge was already undone")

    keep = db.query(Customer).filter(Customer.id == log.keep_customer_id).first()
    if keep is None:
        raise ValueError(f"The surviving customer (id {log.keep_customer_id}) no longer exists")

    data = json.loads(log.snapshot)
    snap = data["customer"]

    restored = None
    ion_customer_id = snap.get("ion_customer_id")
    if ion_customer_id:
        restored = db.query(Customer).filter(Customer.ion_customer_id == ion_customer_id).first()
    if restored is None:
        restored = Customer(name=snap["name"], ion_customer_id=ion_customer_id)
        db.add(restored)
    restored.consolidate_license_lines = snap.get("consolidate_license_lines")
    db.flush()

    db.query(LicenseLine).filter(
        LicenseLine.id.in_(data["license_line_ids"]), LicenseLine.customer_id == keep.id
    ).update({"customer_id": restored.id}, synchronize_session=False)

    db.query(NinjaOrgStat).filter(
        NinjaOrgStat.id.in_(data["ninja_org_stat_ids"]), NinjaOrgStat.customer_id == keep.id
    ).update({"customer_id": restored.id}, synchronize_session=False)
    db.query(AcronisOrgStat).filter(
        AcronisOrgStat.id.in_(data["acronis_org_stat_ids"]), AcronisOrgStat.customer_id == keep.id
    ).update({"customer_id": restored.id}, synchronize_session=False)
    db.query(SentinelOneOrgStat).filter(
        SentinelOneOrgStat.id.in_(data["sentinelone_org_stat_ids"]), SentinelOneOrgStat.customer_id == keep.id
    ).update({"customer_id": restored.id}, synchronize_session=False)
    db.flush()

    restored_skus = {sku for (sku,) in db.query(SellPrice.sku).filter(SellPrice.customer_id == restored.id)}
    for price in db.query(SellPrice).filter(
        SellPrice.id.in_(data["sell_price_moved_ids"]), SellPrice.customer_id == keep.id
    ).all():
        if price.sku in restored_skus:
            continue
        price.customer_id = restored.id
        restored_skus.add(price.sku)
    for deleted in data["sell_price_deleted"]:
        if deleted["sku"] in restored_skus:
            continue
        db.add(SellPrice(customer_id=restored.id, sku=deleted["sku"], unit_price=Decimal(deleted["unit_price"])))
        restored_skus.add(deleted["sku"])
    db.flush()

    _recompute_provider_fields(db, keep)
    _recompute_provider_fields(db, restored)

    log.undone_at = datetime.utcnow()
    db.commit()
    db.refresh(restored)
    return restored
