import logging
from collections.abc import Callable
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from unittest.mock import create_autospec

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app
from app.services.acronis.base import AcronisProvider
from app.services.acronis_sync_service import acronis_sync_all
from app.models import Customer, LicenseLine
from app.services.ion.base import IonCustomerDTO, IonLicenseLineDTO, IonProvider
from app.services.ion.factory import get_ion_provider
from app.services.ion.mock_provider import MockIonProvider
from app.services.ninjaone.base import NinjaOneProvider
from app.services.ninjaone_sync_service import ninjaone_sync_all
from app.services.sentinelone.base import SentinelOneProvider
from app.services.sentinelone_sync_service import sentinelone_sync_all
from app.services.sync_service import sync_all


def test_sync_with_mock_provider(client: TestClient, auth_headers: dict[str, str], db_session: Session) -> None:
    app.dependency_overrides[get_ion_provider] = lambda: MockIonProvider()
    try:
        resp = client.post("/api/sync", headers=auth_headers)
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "success"
        assert body["customers_synced"] == 4
        assert body["lines_synced"] == 8
    finally:
        del app.dependency_overrides[get_ion_provider]

    customers_resp = client.get("/api/customers", headers=auth_headers)
    assert customers_resp.status_code == 200
    names = {c["name"] for c in customers_resp.json()}
    assert "Acme Corp" in names


def test_resync_preserves_sell_price(client: TestClient, auth_headers: dict[str, str]) -> None:
    app.dependency_overrides[get_ion_provider] = lambda: MockIonProvider()
    try:
        client.post("/api/sync", headers=auth_headers)

        customers = client.get("/api/customers", headers=auth_headers).json()
        acme = next(c for c in customers if c["name"] == "Acme Corp")

        price_resp = client.put(
            "/api/prices",
            json={"customer_id": acme["id"], "sku": "MS365-E3", "unit_price": "25.00"},
            headers=auth_headers,
        )
        assert price_resp.status_code == 200

        # Re-run sync — price should survive since sync never touches SellPrice.
        client.post("/api/sync", headers=auth_headers)

        detail = client.get(f"/api/customers/{acme['id']}", headers=auth_headers).json()
        line = next(l for l in detail["license_lines"] if l["sku"] == "MS365-E3")
        assert Decimal(line["unit_price"]) == Decimal("25.00")
        assert line["unit_margin"] is not None
    finally:
        del app.dependency_overrides[get_ion_provider]


_INTERNAL_DETAIL = "secret internal detail"


@dataclass(frozen=True)
class _VendorSync:
    vendor: str
    protocol: type[Any]
    fetch_methods: tuple[str, ...]
    sync: Callable[[Session, Any], Any]


_VENDOR_SYNCS = (
    _VendorSync("ION", IonProvider, ("get_customers", "get_license_lines"), sync_all),
    _VendorSync("Acronis", AcronisProvider, ("get_tenant_stats",), acronis_sync_all),
    _VendorSync("NinjaOne", NinjaOneProvider, ("get_org_stats",), ninjaone_sync_all),
    _VendorSync("SentinelOne", SentinelOneProvider, ("get_site_stats",), sentinelone_sync_all),
)


def _failing_provider(vendor_sync: _VendorSync) -> Any:
    """A double of the vendor's provider Protocol whose every fetch raises an unexpected error."""
    provider = create_autospec(vendor_sync.protocol, instance=True)
    for method in vendor_sync.fetch_methods:
        getattr(provider, method).side_effect = RuntimeError(_INTERNAL_DETAIL)
    return provider


@pytest.mark.parametrize("vendor_sync", _VENDOR_SYNCS, ids=lambda v: v.vendor)
def test_sync_all_unexpected_error_hides_detail_and_logs_traceback(
    vendor_sync: _VendorSync, db_session: Session, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.ERROR):
        log = vendor_sync.sync(db_session, _failing_provider(vendor_sync))

    assert log.status == "failed"
    assert _INTERNAL_DETAIL not in log.error_message
    assert vendor_sync.vendor in log.error_message
    assert any(record.levelno == logging.ERROR and record.exc_info for record in caplog.records)


def test_trigger_sync_unexpected_error_returns_502_without_detail(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    app.dependency_overrides[get_ion_provider] = lambda: _failing_provider(_VENDOR_SYNCS[0])
    try:
        response = client.post("/api/sync", headers=auth_headers)
    finally:
        del app.dependency_overrides[get_ion_provider]

    assert response.status_code == 502
    assert _INTERNAL_DETAIL not in response.json()["detail"]


def test_mock_ion_provider_license_lines_unit_cost_is_decimal() -> None:
    lines = MockIonProvider().get_license_lines()

    assert lines
    assert all(isinstance(line.unit_cost, Decimal) for line in lines)


_TERM_MONTHLY = "P1M"
_TERM_ANNUAL = "P12M"
_ACME_ION_ID = "mock-cust-001"
_SKU = "MS365-E3"


class _TermProvider:
    """An IonProvider returning the mock customers and one Acme line per (sku, billing_term) pair."""

    def __init__(self, lines: list[tuple[str, str]]) -> None:
        self._lines = lines

    def get_customers(self) -> list[IonCustomerDTO]:
        return MockIonProvider().get_customers()

    def get_license_lines(self) -> list[IonLicenseLineDTO]:
        return [
            IonLicenseLineDTO(
                ion_line_id=f"term-line-{index}", ion_customer_id=_ACME_ION_ID, sku=sku,
                product_name="Microsoft 365 E3", vendor="Microsoft", quantity=1, unit_cost=Decimal("10"),
                billing_period="monthly", billing_term=term,
            )
            for index, (sku, term) in enumerate(self._lines)
        ]


def _stored_acme_line(db_session: Session, sku: str) -> LicenseLine:
    return (
        db_session.query(LicenseLine)
        .join(Customer)
        .filter(Customer.ion_customer_id == _ACME_ION_ID, LicenseLine.sku == sku)
        .one()
    )


def test_sync_stores_billing_term(db_session: Session) -> None:
    sync_all(db_session, MockIonProvider())

    assert _stored_acme_line(db_session, _SKU).billing_term == _TERM_ANNUAL


def test_consolidated_line_takes_first_billing_term(db_session: Session) -> None:
    sync_all(db_session, _TermProvider([(_SKU, _TERM_ANNUAL), (_SKU, _TERM_MONTHLY)]))

    assert _stored_acme_line(db_session, _SKU).billing_term == _TERM_ANNUAL


def test_resync_updates_billing_term(db_session: Session) -> None:
    sync_all(db_session, _TermProvider([(_SKU, _TERM_MONTHLY)]))

    sync_all(db_session, _TermProvider([(_SKU, _TERM_ANNUAL)]))

    assert _stored_acme_line(db_session, _SKU).billing_term == _TERM_ANNUAL
