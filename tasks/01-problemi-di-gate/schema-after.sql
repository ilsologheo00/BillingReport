CREATE TABLE acronis_org_stats (
	id INTEGER NOT NULL, 
	tenant_id VARCHAR NOT NULL, 
	tenant_name VARCHAR NOT NULL, 
	backup_total_bytes NUMERIC(20, 0), 
	backup_used_bytes NUMERIC(20, 0), 
	backup_server_count INTEGER, 
	backup_workstation_count INTEGER, 
	backup_vm_count INTEGER, 
	backup_mailboxes_count INTEGER, 
	dr_storage_total_bytes NUMERIC(20, 0), 
	dr_storage_used_bytes NUMERIC(20, 0), 
	customer_id INTEGER, 
	synced_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES customers (id)
)
CREATE TABLE acronis_sync_logs (
	id INTEGER NOT NULL, 
	started_at DATETIME, 
	finished_at DATETIME, 
	status VARCHAR, 
	tenants_matched INTEGER, 
	tenants_unmatched INTEGER, 
	error_message TEXT, 
	PRIMARY KEY (id)
)
CREATE TABLE customer_merge_logs (
	id INTEGER NOT NULL, 
	merged_at DATETIME, 
	keep_customer_id INTEGER NOT NULL, 
	merged_customer_name VARCHAR NOT NULL, 
	snapshot TEXT NOT NULL, 
	undone_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(keep_customer_id) REFERENCES customers (id)
)
CREATE TABLE customers (
	id INTEGER NOT NULL, 
	ion_customer_id VARCHAR, 
	name VARCHAR NOT NULL, 
	created_at DATETIME, 
	updated_at DATETIME, 
	consolidate_license_lines BOOLEAN, 
	ninja_org_name VARCHAR, 
	device_count INTEGER, 
	mobile_count INTEGER, 
	ninja_synced_at DATETIME, 
	sentinelone_site_name VARCHAR, 
	sentinelone_count INTEGER, 
	sentinelone_synced_at DATETIME, 
	acronis_tenant_name VARCHAR, 
	backup_total_bytes NUMERIC(20, 0), 
	backup_used_bytes NUMERIC(20, 0), 
	backup_server_count INTEGER, 
	backup_workstation_count INTEGER, 
	backup_vm_count INTEGER, 
	backup_mailboxes_count INTEGER, 
	dr_storage_total_bytes NUMERIC(20, 0), 
	dr_storage_used_bytes NUMERIC(20, 0), 
	acronis_synced_at DATETIME, 
	PRIMARY KEY (id)
)
CREATE UNIQUE INDEX ix_acronis_org_stats_tenant_id ON acronis_org_stats (tenant_id)
CREATE INDEX ix_customer_merge_logs_keep_customer_id ON customer_merge_logs (keep_customer_id)
CREATE UNIQUE INDEX ix_customers_ion_customer_id ON customers (ion_customer_id)
CREATE INDEX ix_license_lines_customer_id ON license_lines (customer_id)
CREATE UNIQUE INDEX ix_license_lines_ion_line_id ON license_lines (ion_line_id)
CREATE INDEX ix_license_lines_sku ON license_lines (sku)
CREATE UNIQUE INDEX ix_ninja_org_stats_org_name ON ninja_org_stats (org_name)
CREATE UNIQUE INDEX ix_purchase_orders_license_line_id ON purchase_orders (license_line_id)
CREATE INDEX ix_sell_prices_customer_id ON sell_prices (customer_id)
CREATE INDEX ix_sell_prices_sku ON sell_prices (sku)
CREATE UNIQUE INDEX ix_sentinelone_org_stats_site_id ON sentinelone_org_stats (site_id)
CREATE TABLE license_lines (
	id INTEGER NOT NULL, 
	ion_line_id VARCHAR NOT NULL, 
	customer_id INTEGER NOT NULL, 
	sku VARCHAR NOT NULL, 
	product_name VARCHAR NOT NULL, 
	vendor VARCHAR NOT NULL, 
	quantity INTEGER NOT NULL, 
	unit_cost NUMERIC(12, 4) NOT NULL, 
	term_start DATE, 
	term_end DATE, 
	billing_period VARCHAR, 
	last_synced_at DATETIME, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES customers (id)
)
CREATE TABLE ninja_org_stats (
	id INTEGER NOT NULL, 
	org_name VARCHAR NOT NULL, 
	device_count INTEGER, 
	mobile_count INTEGER, 
	customer_id INTEGER, 
	synced_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES customers (id)
)
CREATE TABLE ninja_sync_logs (
	id INTEGER NOT NULL, 
	started_at DATETIME, 
	finished_at DATETIME, 
	status VARCHAR, 
	orgs_matched INTEGER, 
	orgs_unmatched INTEGER, 
	error_message TEXT, 
	PRIMARY KEY (id)
)
CREATE TABLE purchase_orders (
	id INTEGER NOT NULL, 
	license_line_id INTEGER NOT NULL, 
	po_name VARCHAR NOT NULL, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(license_line_id) REFERENCES license_lines (id)
)
CREATE TABLE sell_prices (
	id INTEGER NOT NULL, 
	customer_id INTEGER NOT NULL, 
	sku VARCHAR NOT NULL, 
	unit_price NUMERIC(12, 4) NOT NULL, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_sell_price_customer_sku UNIQUE (customer_id, sku), 
	FOREIGN KEY(customer_id) REFERENCES customers (id)
)
CREATE TABLE sentinelone_org_stats (
	id INTEGER NOT NULL, 
	site_id VARCHAR NOT NULL, 
	site_name VARCHAR NOT NULL, 
	protected_count INTEGER, 
	customer_id INTEGER, 
	synced_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES customers (id)
)
CREATE TABLE sentinelone_sync_logs (
	id INTEGER NOT NULL, 
	started_at DATETIME, 
	finished_at DATETIME, 
	status VARCHAR, 
	sites_matched INTEGER, 
	sites_unmatched INTEGER, 
	error_message TEXT, 
	PRIMARY KEY (id)
)
CREATE TABLE sync_logs (
	id INTEGER NOT NULL, 
	started_at DATETIME, 
	finished_at DATETIME, 
	status VARCHAR, 
	customers_synced INTEGER, 
	lines_synced INTEGER, 
	error_message TEXT, 
	PRIMARY KEY (id)
)
