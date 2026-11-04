from app.config import Settings, settings as default_settings
from app.services.sentinelone.base import SentinelOneProvider
from app.services.sentinelone.live_provider import LiveSentinelOneProvider
from app.services.sentinelone.mock_provider import MockSentinelOneProvider


def get_sentinelone_provider(settings: Settings = default_settings) -> SentinelOneProvider:
    if settings.sentinelone_mode == "live":
        return LiveSentinelOneProvider(settings)
    return MockSentinelOneProvider()
