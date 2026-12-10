from decimal import Decimal
from typing import Any

import pytest
from sqlalchemy.orm import Session

from app.models import Customer, LicenseLine, NinjaOrgStat, SellPrice
from app.services.customer_merge_service import merge_customers, undo_merge
from tests.db_helpers import reloaded


def _make_customer(db_session: Session, **kwargs: Any) -> Customer:
    customer = Customer(**kwargs)
    db_session.add(customer)
    db_session.commit()
    db_session.refresh(customer)
    return customer


def test_merge_then_undo_restores_everything(db_session: Session) -> None:
    keep = _make_customer(db_session, name="ITECH", ion_customer_id="ion-itech")
    merge = _make_customer(db_session, name="KWORKS", ion_customer_id="ion-kworks")

    line = LicenseLine(
        ion_line_id="line-1",
        customer_id=merge.id,
        sku="SKU1",
        product_name="Product 1",
        vendor="Vendor",
        quantity=5,
        unit_cost=Decimal("10"),
    )
    price = SellPrice(customer_id=merge.id, sku="SKU1", unit_price=Decimal("20"))
    ninja_stat = NinjaOrgStat(org_name="KWORKS Org", device_count=7, mobile_count=1, customer_id=merge.id)
    db_session.add_all([line, price, ninja_stat])
    db_session.commit()

    merge_customers(db_session, keep.id, merge.id)

    # the duplicate is gone, its data moved onto the surviving customer
    assert db_session.query(Customer).filter(Customer.id == merge.id).first() is None
    keep = reloaded(db_session, keep)
    assert keep.device_count == 7
    assert keep.mobile_count == 1
    moved_line = db_session.query(LicenseLine).filter(LicenseLine.ion_line_id == "line-1").first()
    assert moved_line is not None
    assert moved_line.customer_id == keep.id
    moved_price = db_session.query(SellPrice).filter(SellPrice.sku == "SKU1", SellPrice.customer_id == keep.id).first()
    assert moved_price is not None

    from app.models import CustomerMergeLog

    merge_log = db_session.query(CustomerMergeLog).filter(CustomerMergeLog.keep_customer_id == keep.id).first()
    assert merge_log is not None
    assert merge_log.merged_customer_name == "KWORKS"

    restored = undo_merge(db_session, merge_log.id)

    assert restored.name == "KWORKS"
    assert restored.ion_customer_id == "ion-kworks"
    assert restored.device_count == 7
    assert restored.mobile_count == 1

    keep = reloaded(db_session, keep)
    assert keep.device_count is None
    assert keep.mobile_count is None

    moved_line = db_session.query(LicenseLine).filter(LicenseLine.ion_line_id == "line-1").first()
    assert moved_line is not None
    assert moved_line.customer_id == restored.id
    moved_price = db_session.query(SellPrice).filter(SellPrice.sku == "SKU1").first()
    assert moved_price is not None
    assert moved_price.customer_id == restored.id

    db_session.refresh(merge_log)
    assert merge_log.undone_at is not None


def test_undo_twice_fails(db_session: Session) -> None:
    keep = _make_customer(db_session, name="ITECH")
    merge = _make_customer(db_session, name="KWORKS")
    merge_customers(db_session, keep.id, merge.id)

    from app.models import CustomerMergeLog

    merge_log = db_session.query(CustomerMergeLog).filter(CustomerMergeLog.keep_customer_id == keep.id).first()
    assert merge_log is not None
    undo_merge(db_session, merge_log.id)

    try:
        undo_merge(db_session, merge_log.id)
        pytest.fail("undoing the same merge twice must raise ValueError")
    except ValueError:
        pass


def test_undo_reuses_self_healed_customer(db_session: Session) -> None:
    """If an ION sync already recreated a Customer row for the merged-away
    customer's ion_customer_id (self-healing) before undo runs, undo should
    reuse that row rather than creating a duplicate."""
    keep = _make_customer(db_session, name="ITECH", ion_customer_id="ion-itech")
    merge = _make_customer(db_session, name="KWORKS", ion_customer_id="ion-kworks")
    merge_customers(db_session, keep.id, merge.id)

    from app.models import CustomerMergeLog

    merge_log = db_session.query(CustomerMergeLog).filter(CustomerMergeLog.keep_customer_id == keep.id).first()
    assert merge_log is not None

    self_healed = _make_customer(db_session, name="KWORKS", ion_customer_id="ion-kworks")

    restored = undo_merge(db_session, merge_log.id)
    assert restored.id == self_healed.id
    assert db_session.query(Customer).filter(Customer.ion_customer_id == "ion-kworks").count() == 1
