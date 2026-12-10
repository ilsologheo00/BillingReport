import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCustomers } from "../api/customers";
import { createStandaloneCustomer, getUnmappedSites, saveSiteMapping } from "../api/sentinelone";
import { AppShell } from "../components/AppShell";
import { SkeletonTable } from "../components/Skeleton";
import { useLanguage } from "../i18n/LanguageContext";
import type { CustomerSummary, SentinelOneOrgStat } from "../api/types";

function MappingRow({
  site,
  customers,
  onMapped,
}: {
  site: SentinelOneOrgStat;
  customers: CustomerSummary[];
  onMapped: (siteId: string) => void;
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
      await saveSiteMapping(site.site_id, Number(customerId));
      onMapped(site.site_id);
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
      await createStandaloneCustomer(site.site_id);
      onMapped(site.site_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToSaveMapping"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr>
      <td data-label={t("sentinelOneMapping.table.site")}>{site.site_name}</td>
      <td data-label={t("common.sentinelone")}>{site.protected_count}</td>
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

export function SentinelOneMappingPage() {
  const { t } = useLanguage();
  const [sites, setSites] = useState<SentinelOneOrgStat[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [unmapped, customerList] = await Promise.all([getUnmappedSites(), getCustomers()]);
      setSites(unmapped);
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

  function handleMapped(siteId: string) {
    setSites((prev) => prev.filter((site) => site.site_id !== siteId));
  }

  return (
    <AppShell>
      <div className="page">
        <header className="page-header">
          <div>
            <Link to="/" className="link-button">
              {t("common.back")}
            </Link>
            <h1>{t("sentinelOneMapping.title")}</h1>
          </div>
        </header>

        {error && <div className="error-text" role="alert">{error}</div>}

        {loading ? (
          <SkeletonTable rows={5} cols={4} />
        ) : (
          <div className="table-scroll reveal">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("sentinelOneMapping.table.site")}</th>
                <th>{t("common.sentinelone")}</th>
                <th>{t("dashboard.table.customer")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => (
                <MappingRow key={site.site_id} site={site} customers={customers} onMapped={handleMapped} />
              ))}
              {sites.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty-row">
                    {t("sentinelOneMapping.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
