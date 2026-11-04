from typing import Protocol

from pydantic import BaseModel


class SentinelOneSiteStatsDTO(BaseModel):
    site_id: str
    site_name: str
    protected_count: int


class SentinelOneApiError(Exception):
    """Raised when the SentinelOne API call fails (auth, network, or unexpected response shape)."""


class SentinelOneProvider(Protocol):
    def get_site_stats(self) -> list[SentinelOneSiteStatsDTO]: ...
