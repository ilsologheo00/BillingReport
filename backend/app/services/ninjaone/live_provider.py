"""Real NinjaOne API client.

Auth is OAuth2 client_credentials against {ninjaone_token_url}. Organizations
come from GET /v2/organizations and devices from GET /v2/devices (paginated
via an "after" cursor on device id) - both verified against a live tenant.

SentinelOne coverage used to be inferred here from NinjaOne's installed-
software data (GET /v2/queries/antivirus-status) - replaced by a direct
SentinelOne integration (app/services/sentinelone/) that reads real
protection status instead of guessing from an installed-software list, so
this provider is device inventory only now.
"""

import time
from typing import Any

import httpx

from app.config import Settings
from app.services.ninjaone.base import NinjaApiError, NinjaOrgStatsDTO

# nodeClass values NinjaOne returns for /v2/devices that do NOT have a Ninja
# agent installed - network-discovered devices (NMS_*: switches, printers,
# firewalls, phones, ...) and the VMware host/guest records that come from
# the ESXi/vCenter integration rather than an agent inside the VM. Verified
# against a live tenant (see nodeClass breakdown across all orgs) - counting
# these inflated per-customer device_count well above actual agent count.
_NON_AGENT_NODE_CLASSES = {"VMWARE_VM_GUEST", "VMWARE_VM_HOST"}

# nodeClass values for devices with the NinjaOne mobile agent (phones/tablets,
# managed as MDM-style endpoints rather than full desktop/server agents).
# ANDROID and APPLE_IOS confirmed live on this tenant; APPLE_IPADOS is
# NinjaOne's documented class for iPadOS but hasn't shown up on a real device
# here yet, so it's included on the strength of the docs alone.
_MOBILE_NODE_CLASSES = {"ANDROID", "APPLE_IOS", "APPLE_IPADOS"}


def _has_agent(device: dict[str, Any]) -> bool:
    node_class = str(device.get("nodeClass", ""))
    if node_class.startswith("NMS_"):
        return False
    return node_class not in _NON_AGENT_NODE_CLASSES


def _is_mobile(device: dict[str, Any]) -> bool:
    return str(device.get("nodeClass", "")) in _MOBILE_NODE_CLASSES


class LiveNinjaOneProvider:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._token: str | None = None
        self._token_expires_at: float = 0.0

    def get_org_stats(self) -> list[NinjaOrgStatsDTO]:
        orgs = self._get_all_pages("/v2/organizations")
        org_name_by_id = {str(org.get("id")): str(org.get("name", "")) for org in orgs}

        devices = self._get_all_pages("/v2/devices", after_field="id")
        device_count_by_org: dict[str, int] = {}
        mobile_count_by_org: dict[str, int] = {}
        for device in devices:
            if not _has_agent(device):
                continue
            org_id = str(device.get("organizationId"))
            if _is_mobile(device):
                mobile_count_by_org[org_id] = mobile_count_by_org.get(org_id, 0) + 1
            else:
                device_count_by_org[org_id] = device_count_by_org.get(org_id, 0) + 1

        results: list[NinjaOrgStatsDTO] = []
        for org_id, org_name in org_name_by_id.items():
            results.append(NinjaOrgStatsDTO(
                org_name=org_name,
                device_count=device_count_by_org.get(org_id, 0),
                mobile_count=mobile_count_by_org.get(org_id, 0),
            ))
        return results

    # -- internals -----------------------------------------------------

    def _fetch_token(self) -> str:
        now = time.time()
        if self._token and now < self._token_expires_at - 60:
            return self._token

        payload = {
            "grant_type": "client_credentials",
            "client_id": self._settings.ninjaone_client_id,
            "client_secret": self._settings.ninjaone_client_secret,
            "scope": self._settings.ninjaone_scope,
        }

        try:
            with httpx.Client(timeout=30) as client:
                resp = client.post(str(self._settings.ninjaone_token_url), data=payload)
                resp.raise_for_status()
                body = resp.json()
        except httpx.HTTPError as exc:
            raise NinjaApiError(f"Failed to obtain NinjaOne access token: {exc}") from exc

        if not isinstance(body, dict):
            raise NinjaApiError("NinjaOne token response is not a JSON object")
        token = body.get("access_token")
        if not isinstance(token, str) or not token:
            raise NinjaApiError("NinjaOne token response did not contain an access_token")

        self._token = token
        self._token_expires_at = now + int(body.get("expires_in", 3600))
        return token

    def _get_all_pages(
        self, path: str, after_field: str | None = None, cursor_field: str | None = None
    ) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        params: dict[str, Any] = {}
        while True:
            data = self._get(path, params)
            batch = data.get("results", data) if isinstance(data, dict) else data
            if not isinstance(batch, list) or not batch:
                break
            results.extend(batch)

            if after_field:
                params = {"after": batch[-1].get(after_field)}
            elif cursor_field:
                next_cursor = data.get("cursor") if isinstance(data, dict) else None
                if not next_cursor:
                    break
                params = {"cursor": next_cursor}
            else:
                break
        return results

    def _get(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any] | list[Any]:
        token = self._fetch_token()
        url = f"{self._settings.ninjaone_base_url.rstrip('/')}{path}"
        headers = {"Authorization": f"Bearer {token}"}

        last_error: Exception | None = None
        for attempt in range(2):
            try:
                with httpx.Client(timeout=30, follow_redirects=True) as client:
                    resp = client.get(url, headers=headers, params=params)
                if resp.status_code >= 500 and attempt == 0:
                    last_error = NinjaApiError(f"NinjaOne returned {resp.status_code} for {url}")
                    continue
                resp.raise_for_status()
                body = resp.json()
            except httpx.HTTPError as exc:
                last_error = NinjaApiError(f"NinjaOne request to {url} failed: {exc}")
                continue
            if not isinstance(body, (dict, list)):
                raise NinjaApiError(f"NinjaOne returned an unexpected JSON body for {url}")
            return body

        raise last_error or NinjaApiError(f"NinjaOne request to {url} failed")
