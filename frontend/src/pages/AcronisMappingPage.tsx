import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCustomers } from "../api/customers";
import { createStandaloneCustomer, getAllTenants, getUnmappedTenants, saveTenantMapping } from "../api/acronis";
import { AppShell } from "../components/AppShell";
import { BytesCell } from "../components/BytesCell";
import { MachineBreakdownCell } from "../components/MachineBreakdownCell";
import { SkeletonTable } from "../components/Skeleton";
import { useLanguage } from "../i18n/LanguageContext";
import type { AcronisOrgStat, CustomerSummary } from "../api/types";

function MappingRow({
  tenant,
  customers,
  showCurrentCustomer,
  onSaved,
}: {
  tenant: AcronisOrgStat;
  customers: CustomerSummary[];
  showCurrentCustomer: boolean;
  onSaved: (updated: AcronisOrgStat) => void;
}) {
  const { t } = useLanguage();
  const [customerId, setCustomerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!customerId) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveTenantMapping(tenant.tenant_id, Number(customerId)));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToSaveMapping"));
    } finally {
      setSaving(false);
    }
  }

  async function saveStandalone() {
    setSaving(true);
    setError(null);
    try {
      onSaved(await createStandaloneCustomer(tenant.tenant_id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToSaveMapping"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr>
      <td data-label={t("acronisMapping.table.tenant")}>{tenant.tenant_name}</td>
      {showCurrentCustomer && (
        <td data-label={t("acronisMapping.table.currentCustomer")}>{tenant.customer_name ?? "—"}</td>
      )}
      <td data-label={t("common.backupUsedTotal")}>
        <BytesCell value={tenant.backup_used_bytes} /> / <BytesCell value={tenant.backup_total_bytes} />
      </td>
      <td data-label={t("common.machines")}>
        <MachineBreakdownCell
          serverCount={tenant.backup_server_count}
          workstationCount={tenant.backup_workstation_count}
          vmCount={tenant.backup_vm_count}
        />
      </td>
      <td data-label={t("common.mailboxes")}>{tenant.backup_mailboxes_count}</td>
      <td data-label={t("dashboard.table.customer")}>
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} disabled={saving}>
          <option value="">{t("common.selectCustomer")}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </td>
      <td data-label={t("common.actions")}>
        <button onClick={() => { void save(); }} disabled={saving || !customerId}>
          {saving ? t("common.saving") : t("common.save")}
        </button>{" "}
        <button onClick={() => { void saveStandalone(); }} disabled={saving}>
          {t("ninjaMapping.noIonCustomer")}
        </button>
        {error && <span className="error-text small" role="alert">{error}</span>}
      </td>
    </tr>
  );
}

export function AcronisMappingPage() {
  const { t } = useLanguage();
  const [tenants, setTenants] = useState<AcronisOrgStat[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAll, setShowAll] = useState(false);
  const [allTenants, setAllTenants] = useState<AcronisOrgStat[]>([]);
  const [loadingAll, setLoadingAll] = useState(false);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [unmapped, customerList] = await Promise.all([getUnmappedTenants(), getCustomers()]);
      setTenants(unmapped);
      setCustomers(customerList);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToLoadData"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadAllTenants() {
    setShowAll(true);
    if (allTenants.length > 0) return;
    setLoadingAll(true);
    try {
      setAllTenants(await getAllTenants());
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToLoadData"));
    } finally {
      setLoadingAll(false);
    }
  }

  function handleMapped(tenantId: string) {
    setTenants((prev) => prev.filter((tenant) => tenant.tenant_id !== tenantId));
  }

  function handleRemapped(updated: AcronisOrgStat) {
    setAllTenants((prev) => prev.map((tenant) => (tenant.tenant_id === updated.tenant_id ? updated : tenant)));
  }

  return (
    <AppShell>
      <div className="page">
        <header className="page-header">
          <div>
            <Link to="/" className="link-button">
              {t("common.back")}
            </Link>
            <h1>{t("acronisMapping.title")}</h1>
          </div>
        </header>

        {error && <div className="error-text" role="alert">{error}</div>}

        {loading ? (
          <SkeletonTable rows={5} cols={6} />
        ) : (
          <div className="table-scroll reveal">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("acronisMapping.table.tenant")}</th>
                <th>{t("common.backupUsedTotal")}</th>
                <th>{t("common.machines")}</th>
                <th>{t("common.mailboxes")}</th>
                <th>{t("dashboard.table.customer")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => (
                <MappingRow
                  key={tenant.tenant_id}
                  tenant={tenant}
                  customers={customers}
                  showCurrentCustomer={false}
                  onSaved={() => handleMapped(tenant.tenant_id)}
                />
              ))}
              {tenants.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    {t("acronisMapping.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        )}

        {!showAll ? (
          <button className="link-button" onClick={() => { void loadAllTenants(); }}>
            {t("acronisMapping.showAll")}
          </button>
        ) : (
          <>
            <h2>{t("acronisMapping.allTenants.title")}</h2>
            <p className="subtitle">{t("acronisMapping.allTenants.hint")}</p>
            {loadingAll ? (
              <SkeletonTable rows={5} cols={7} />
            ) : (
              <div className="table-scroll reveal">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("acronisMapping.table.tenant")}</th>
                    <th>{t("acronisMapping.table.currentCustomer")}</th>
                    <th>{t("common.backupUsedTotal")}</th>
                    <th>{t("common.machines")}</th>
                    <th>{t("common.mailboxes")}</th>
                    <th>{t("dashboard.table.customer")}</th>
                    <th>{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {allTenants.map((tenant) => (
                    <MappingRow
                      key={tenant.tenant_id}
                      tenant={tenant}
                      customers={customers}
                      showCurrentCustomer
                      onSaved={handleRemapped}
                    />
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
