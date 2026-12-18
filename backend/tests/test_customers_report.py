from decimal import Decimal

from fastapi.testclient import TestClient

from app.database import get_db
from app.main import app
from app.services.ion.factory import get_ion_provider
from app.services.ion.mock_provider import MockIonProvider


def _sync(client: TestClient, auth_headers: dict[str, str]) -> None:
    app.dependency_overrides[get_ion_provider] = lambda: MockIonProvider()
    try:
        client.post("/api/sync", headers=auth_headers)
    finally:
        del app.dependency_overrides[get_ion_provider]


def test_report_summary_reflects_prices(client: TestClient, auth_headers: dict[str, str]) -> None:
    _sync(client, auth_headers)

    summary_before = client.get("/api/report/summary", headers=auth_headers).json()
    assert summary_before["customer_count"] == 4
    assert summary_before["total_price"] is None

    customers = client.get("/api/customers", headers=auth_headers).json()
    acme = next(c for c in customers if c["name"] == "Acme Corp")
    client.put(
        "/api/prices",
        json={"customer_id": acme["id"], "sku": "MS365-E3", "unit_price": "25.00"},
        headers=auth_headers,
    )

    summary_after = client.get("/api/report/summary", headers=auth_headers).json()
    assert summary_after["total_price"] is not None
    assert Decimal(summary_after["total_price"]) == Decimal("25.00") * 120


def test_customer_detail_not_found(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.get("/api/customers/9999", headers=auth_headers)
    assert resp.status_code == 404


def test_customer_detail_lines_carry_billing_term(client: TestClient, auth_headers: dict[str, str]) -> None:
    _sync(client, auth_headers)
    customers = client.get("/api/customers", headers=auth_headers).json()
    acme = next(c for c in customers if c["name"] == "Acme Corp")

    detail = client.get(f"/api/customers/{acme['id']}", headers=auth_headers).json()

    line = next(line for line in detail["license_lines"] if line["sku"] == "MS365-E3")
    assert line["billing_term"] == "P12M"
