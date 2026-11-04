from app.services.sentinelone.base import SentinelOneSiteStatsDTO

_SITE_STATS = [
    SentinelOneSiteStatsDTO(site_id="mock-acme", site_name="Acme Corp", protected_count=38),
    SentinelOneSiteStatsDTO(site_id="mock-northwind", site_name="Northwind Traders", protected_count=17),
    SentinelOneSiteStatsDTO(site_id="mock-contoso", site_name="Contoso Ltd", protected_count=50),
    SentinelOneSiteStatsDTO(site_id="mock-globex", site_name="Globex Inc", protected_count=0),
]


class MockSentinelOneProvider:
    """Deterministic fake SentinelOne data so the integration is demoable without real API credentials."""

    def get_site_stats(self) -> list[SentinelOneSiteStatsDTO]:
        return list(_SITE_STATS)
