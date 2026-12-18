from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.timeutil import utc_now


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Nullable: customers seen only in NinjaOne (no StreamOne/ION counterpart) are
    # kept as standalone rows with ion_customer_id=None - see create_standalone_customer_for_org.
    ion_customer_id: Mapped[str | None] = mapped_column(String, unique=True, nullable=True, index=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, onupdate=utc_now, nullable=True)

    # Nullable, treated as True when unset: ION splits each purchase batch of the
    # same product into its own subscription, which sync_service normally merges
    # into one license_line per (customer, sku). Set to False to keep this
    # customer's batches as separate lines instead - e.g. so each batch can carry
    # its own PurchaseOrder note.
    consolidate_license_lines: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    ninja_org_name: Mapped[str | None] = mapped_column(String, nullable=True)
    device_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mobile_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ninja_synced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    sentinelone_site_name: Mapped[str | None] = mapped_column(String, nullable=True)
    sentinelone_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sentinelone_synced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    acronis_tenant_name: Mapped[str | None] = mapped_column(String, nullable=True)
    backup_total_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), nullable=True)
    backup_used_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), nullable=True)
    backup_server_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    backup_workstation_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    backup_vm_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    backup_mailboxes_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dr_storage_total_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), nullable=True)
    dr_storage_used_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), nullable=True)
    acronis_synced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    license_lines: Mapped[list["LicenseLine"]] = relationship(back_populates="customer", cascade="all, delete-orphan")
    sell_prices: Mapped[list["SellPrice"]] = relationship(back_populates="customer", cascade="all, delete-orphan")


class LicenseLine(Base):
    __tablename__ = "license_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ion_line_id: Mapped[str] = mapped_column(String, unique=True, nullable=False, index=True)
    customer_id: Mapped[int] = mapped_column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    sku: Mapped[str] = mapped_column(String, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String, nullable=False)
    vendor: Mapped[str] = mapped_column(String, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    unit_cost: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=0)
    term_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    term_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    billing_period: Mapped[str | None] = mapped_column(String, nullable=True)
    billing_term: Mapped[str | None] = mapped_column(String, nullable=True)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    created_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)

    customer: Mapped["Customer"] = relationship(back_populates="license_lines")
    purchase_order: Mapped["PurchaseOrder | None"] = relationship(back_populates="license_line", uselist=False, cascade="all, delete-orphan")


class SellPrice(Base):
    __tablename__ = "sell_prices"
    __table_args__ = (UniqueConstraint("customer_id", "sku", name="uq_sell_price_customer_sku"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    customer_id: Mapped[int] = mapped_column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    sku: Mapped[str] = mapped_column(String, nullable=False, index=True)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, onupdate=utc_now, nullable=True)

    customer: Mapped["Customer"] = relationship(back_populates="sell_prices")


class PurchaseOrder(Base):
    """Manually-entered PO reference per license line - StreamOne/ION does not
    expose a purchase-order field on subscriptions or orders via the public API
    (confirmed live), so this is tracked entirely within the app. Keyed by
    license_line_id (not customer+sku) so that a customer with consolidation
    disabled - see Customer.consolidate_license_lines - can carry a distinct PO
    per purchase batch of the same product, not just one per SKU."""

    __tablename__ = "purchase_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    license_line_id: Mapped[int] = mapped_column(Integer, ForeignKey("license_lines.id"), unique=True, nullable=False, index=True)
    po_name: Mapped[str] = mapped_column(String, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, onupdate=utc_now, nullable=True)

    license_line: Mapped["LicenseLine"] = relationship(back_populates="purchase_order")


class CustomerMergeLog(Base):
    """Snapshot of a merge_customers() call, letting it be undone later via
    undo_merge(). The merged-away Customer row is hard-deleted at merge time,
    so this is the only record of what it looked like and which rows moved."""

    __tablename__ = "customer_merge_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    merged_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    keep_customer_id: Mapped[int] = mapped_column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    merged_customer_name: Mapped[str] = mapped_column(String, nullable=False)
    snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    undone_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    keep_customer: Mapped["Customer"] = relationship()


class SyncLog(Base):
    __tablename__ = "sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    status: Mapped[str | None] = mapped_column(String, default="running", nullable=True)  # running | success | failed
    customers_synced: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    lines_synced: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)


class NinjaSyncLog(Base):
    __tablename__ = "ninja_sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    status: Mapped[str | None] = mapped_column(String, default="running", nullable=True)  # running | success | failed
    orgs_matched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    orgs_unmatched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)


class NinjaOrgStat(Base):
    """Latest per-organization stats from NinjaOne, plus the customer it's
    linked to (via automatic name matching or a manual mapping). Kept for
    every org NinjaOne returns, matched or not, so unmatched orgs can be
    shown for manual mapping without re-hitting the NinjaOne API."""

    __tablename__ = "ninja_org_stats"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    org_name: Mapped[str] = mapped_column(String, unique=True, nullable=False, index=True)
    device_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    mobile_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    customer_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("customers.id"), nullable=True)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)

    customer: Mapped["Customer | None"] = relationship()


class AcronisSyncLog(Base):
    __tablename__ = "acronis_sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    status: Mapped[str | None] = mapped_column(String, default="running", nullable=True)  # running | success | failed
    tenants_matched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    tenants_unmatched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)


class AcronisOrgStat(Base):
    """Latest per-tenant backup stats from Acronis, plus the customer it's
    linked to (via automatic name matching or a manual mapping). Kept for
    every customer-kind tenant Acronis returns, matched or not, so unmatched
    tenants can be shown for manual mapping without re-hitting the API."""

    __tablename__ = "acronis_org_stats"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[str] = mapped_column(String, unique=True, nullable=False, index=True)
    tenant_name: Mapped[str] = mapped_column(String, nullable=False)
    backup_total_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), default=0, nullable=True)
    backup_used_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), default=0, nullable=True)
    backup_server_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    backup_workstation_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    backup_vm_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    backup_mailboxes_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    dr_storage_total_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), nullable=True)
    dr_storage_used_bytes: Mapped[Decimal | None] = mapped_column(Numeric(20, 0), default=0, nullable=True)
    customer_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("customers.id"), nullable=True)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)

    customer: Mapped["Customer | None"] = relationship()


class SentinelOneSyncLog(Base):
    __tablename__ = "sentinelone_sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    status: Mapped[str | None] = mapped_column(String, default="running", nullable=True)  # running | success | failed
    sites_matched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    sites_unmatched: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)


class SentinelOneOrgStat(Base):
    """Latest per-site protected-device counts from SentinelOne, plus the
    customer it's linked to (via automatic name matching or a manual
    mapping). Kept for every site SentinelOne returns, matched or not, so
    unmatched sites can be shown for manual mapping without re-hitting the
    API. Keyed by the site's own id (stable) rather than its name, same as
    AcronisOrgStat.tenant_id - a site could in principle be renamed."""

    __tablename__ = "sentinelone_org_stats"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    site_id: Mapped[str] = mapped_column(String, unique=True, nullable=False, index=True)
    site_name: Mapped[str] = mapped_column(String, nullable=False)
    protected_count: Mapped[int | None] = mapped_column(Integer, default=0, nullable=True)
    customer_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("customers.id"), nullable=True)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime, default=utc_now, nullable=True)

    customer: Mapped["Customer | None"] = relationship()
