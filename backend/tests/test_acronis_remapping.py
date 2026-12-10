from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.models import AcronisOrgStat, Customer
from app.services.acronis_sync_service import (
    apply_acronis_stats_to_customer,
    create_standalone_customer_for_tenant,
    set_tenant_mapping,
)
from tests.db_helpers import reloaded


def _make_customer(db_session: Session, **kwargs: Any) -> Customer:
    customer = Customer(**kwargs)
    db_session.add(customer)
    db_session.commit()
    db_session.refresh(customer)
    return customer


def test_split_tenant_into_standalone_customer_after_wrong_merge(db_session: Session) -> None:
    """Reproduces merging KWORKS into ITECH (both Acronis tenants end up
    pointing at ITECH's customer_id), then splitting KWORKS back out via
    create_standalone_customer_for_tenant - the fix for a tenant that's
    already mapped, not just brand-new unmapped ones."""
    itech = _make_customer(db_session, name="ITECH")

    itech_tenant = AcronisOrgStat(
        tenant_id="tenant-itech",
        tenant_name="ITECH",
        backup_total_bytes=Decimal("1000"),
        backup_used_bytes=Decimal("100"),
        backup_server_count=1,
        backup_workstation_count=2,
        backup_vm_count=0,
        backup_mailboxes_count=0,
        customer_id=itech.id,
    )
    kworks_tenant = AcronisOrgStat(
        tenant_id="tenant-kworks",
        tenant_name="KWORKS",
        backup_total_bytes=Decimal("2000"),
        backup_used_bytes=Decimal("200"),
        backup_server_count=3,
        backup_workstation_count=4,
        backup_vm_count=1,
        backup_mailboxes_count=5,
        # simulates the state right after a merge_customers() call: both
        # tenants now point at the surviving customer
        customer_id=itech.id,
    )
    db_session.add_all([itech_tenant, kworks_tenant])
    db_session.commit()

    restored = create_standalone_customer_for_tenant(db_session, "tenant-kworks")

    assert restored.customer_id != itech.id
    assert restored.customer_id is not None

    kworks = db_session.query(Customer).filter(Customer.id == restored.customer_id).first()
    assert kworks is not None
    assert kworks.name == "KWORKS"
    assert kworks.backup_server_count == 3
    assert kworks.backup_vm_count == 1

    db_session.refresh(itech)
    assert itech.backup_server_count == 1
    assert itech.backup_workstation_count == 2
    assert itech.acronis_tenant_name == "ITECH"


def test_set_tenant_mapping_recomputes_previous_customer(db_session: Session) -> None:
    a = _make_customer(db_session, name="A")
    b = _make_customer(db_session, name="B")
    tenant = AcronisOrgStat(
        tenant_id="tenant-1",
        tenant_name="Tenant One",
        backup_total_bytes=Decimal("500"),
        backup_used_bytes=Decimal("50"),
        backup_server_count=2,
        backup_workstation_count=0,
        backup_vm_count=0,
        backup_mailboxes_count=0,
        customer_id=a.id,
    )
    db_session.add(tenant)
    db_session.commit()
    apply_acronis_stats_to_customer(a, [tenant])
    db_session.commit()
    db_session.refresh(a)
    assert a.backup_server_count == 2

    set_tenant_mapping(db_session, "tenant-1", b.id)

    a = reloaded(db_session, a)
    b = reloaded(db_session, b)
    assert a.backup_server_count is None
    assert a.acronis_tenant_name is None
    assert b.backup_server_count == 2


def test_mapping_two_tenants_to_one_customer_sums_their_stats(db_session: Session) -> None:
    """A parent account (e.g. "itechsolution") with separately-protected
    sub-tenants (ITECH, KWORKS) should show combined totals on the customer,
    not just whichever sub-tenant was mapped or synced last."""
    macro = _make_customer(db_session, name="itechsolution")

    itech_tenant = AcronisOrgStat(
        tenant_id="tenant-itech",
        tenant_name="ITECH",
        backup_total_bytes=Decimal("1000"),
        backup_used_bytes=Decimal("100"),
        backup_server_count=1,
        backup_workstation_count=2,
        backup_vm_count=0,
        backup_mailboxes_count=3,
    )
    kworks_tenant = AcronisOrgStat(
        tenant_id="tenant-kworks",
        tenant_name="KWORKS",
        backup_total_bytes=Decimal("2000"),
        backup_used_bytes=Decimal("200"),
        backup_server_count=3,
        backup_workstation_count=4,
        backup_vm_count=1,
        backup_mailboxes_count=5,
    )
    db_session.add_all([itech_tenant, kworks_tenant])
    db_session.commit()

    set_tenant_mapping(db_session, "tenant-itech", macro.id)
    set_tenant_mapping(db_session, "tenant-kworks", macro.id)

    db_session.refresh(macro)
    assert macro.backup_total_bytes == 3000
    assert macro.backup_used_bytes == 300
    assert macro.backup_server_count == 4
    assert macro.backup_workstation_count == 6
    assert macro.backup_vm_count == 1
    assert macro.backup_mailboxes_count == 8
    assert macro.acronis_tenant_name == "ITECH, KWORKS"

    # A tenant with no fixed cap (None) makes the combined total unknown
    # too, rather than silently reporting a partial quota.
    itech_tenant.backup_total_bytes = None
    db_session.commit()
    set_tenant_mapping(db_session, "tenant-itech", macro.id)
    db_session.refresh(macro)
    assert macro.backup_total_bytes is None
