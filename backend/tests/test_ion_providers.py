from typing import Any

import pytest

from app.config import settings
from app.services.ion.live_provider import LiveIonProvider
from app.services.ion.mock_provider import MockIonProvider

_TERM_ANNUAL = "P12M"


def _raw_subscription(**overrides: object) -> dict[str, Any]:
    """One active ION subscription item, with the fields LiveIonProvider._map_line reads."""
    raw: dict[str, Any] = {
        "id": "sub-001",
        "customerId": "cust-001",
        "ccpSkuId": "MS365-E3",
        "subscriptionName": "Microsoft 365 E3",
        "cloudProviderId": 30,
        "subscriptionTotalLicenses": 10,
        "cost": 18.5,
        "subscriptionStartDate": "2026-01-01T00:00:00Z",
        "subscriptionEndDate": "2026-12-31T00:00:00Z",
        "subscriptionBillingCycle": "monthly",
        "subscriptionStatus": "active",
    }
    raw.update(overrides)
    return raw


def _provider_answering(monkeypatch: pytest.MonkeyPatch, item: dict[str, Any]) -> LiveIonProvider:
    """A LiveIonProvider whose HTTP boundary (_get) answers one page holding `item`: no token, no network."""
    provider = LiveIonProvider(settings)

    def fake_get(path: str, params: dict[str, str | int] | None = None) -> dict[str, Any]:
        return {"items": [item], "paginationResponse": {"totalSize": 1}}

    monkeypatch.setattr(provider, "_get", fake_get)
    return provider


def test_live_provider_maps_subscription_billing_term(monkeypatch: pytest.MonkeyPatch) -> None:
    provider = _provider_answering(monkeypatch, _raw_subscription(subscriptionBillingTerm=_TERM_ANNUAL))

    lines = provider.get_license_lines()

    assert lines[0].billing_term == _TERM_ANNUAL


def test_live_provider_missing_billing_term_is_none(monkeypatch: pytest.MonkeyPatch) -> None:
    provider = _provider_answering(monkeypatch, _raw_subscription())

    lines = provider.get_license_lines()

    assert lines[0].billing_term is None


def test_mock_provider_lines_carry_billing_terms() -> None:
    lines = MockIonProvider().get_license_lines()

    assert all(line.billing_term is not None for line in lines)
    assert {line.billing_term for line in lines} == {"P1M", "P12M", "P36M"}
