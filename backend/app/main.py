import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.routers import acronis_sync, customers, ninjaone_sync, prices, purchase_orders, report, sentinelone_sync, sync
from app.version import APP_VERSION

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    logger.info("BillingReport API starting", extra={"version": APP_VERSION})
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="BillingReport API", version=APP_VERSION, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sync.router)
app.include_router(ninjaone_sync.router)
app.include_router(acronis_sync.router)
app.include_router(sentinelone_sync.router)
app.include_router(customers.router)
app.include_router(prices.router)
app.include_router(purchase_orders.router)
app.include_router(report.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "ion_mode": settings.ion_mode, "version": app.version}
