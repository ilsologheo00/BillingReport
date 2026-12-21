import logging
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.main import app
from app.version import APP_VERSION

_FRONTEND_PACKAGE_JSON = Path(__file__).resolve().parents[2] / "frontend" / "package.json"
_STARTUP_MESSAGE = "BillingReport API starting"
_SEMVER = re.compile(r"\d+\.\d+\.\d+")


class _PackageJson(BaseModel):
    version: str


def test_health_reports_app_version(client: TestClient) -> None:
    resp = client.get("/api/health")

    assert resp.status_code == 200
    body = resp.json()
    assert body["version"] == APP_VERSION
    assert body["status"] == "ok"
    assert "ion_mode" in body


def test_app_version_is_semver() -> None:
    assert _SEMVER.fullmatch(APP_VERSION), APP_VERSION


def test_app_version_matches_frontend_package_json() -> None:
    package = _PackageJson.model_validate_json(_FRONTEND_PACKAGE_JSON.read_text(encoding="utf-8"))

    assert package.version == APP_VERSION


def test_openapi_info_carries_app_version() -> None:
    assert app.version == APP_VERSION


def test_startup_logs_app_version(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO, logger="app.main")

    with TestClient(app):
        pass

    starting = [record for record in caplog.records if record.name == "app.main" and record.getMessage() == _STARTUP_MESSAGE]
    assert len(starting) == 1
    assert getattr(starting[0], "version", None) == APP_VERSION
