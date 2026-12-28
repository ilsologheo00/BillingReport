import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCustomers, getReportSummary } from "../api/customers";
import { AppShell } from "../components/AppShell";
import { SyncAllControl } from "../components/SyncAllControl";
import { MoneyCell, formatMoney } from "../components/MoneyCell";
import { CUSTOMER_COLUMNS } from "../components/customerColumns";
import { CustomerAccordion } from "../components/CustomerAccordion";
import { MarginBadge } from "../components/MarginBadge";
import { HorizontalBarChart } from "../components/BarChart";
import { CoverageMeter } from "../components/CoverageMeter";
import { SkeletonStatBar, SkeletonTable } from "../components/Skeleton";
import { useLanguage } from "../i18n/LanguageContext";
import { useSync } from "../sync/SyncContext";
import { ShieldIcon } from "../components/icons";
import type { CustomerSummary, ReportSummary } from "../api/types";

export function DashboardPage() {
  const { t } = useLanguage();
  const { version } = useSync();
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [customerList, reportSummary] = await Promise.all([getCustomers(), getReportSummary()]);
      setCustomers(customerList);
      setSummary(reportSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failedToLoadData"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // Re-fetch whenever a sync completes anywhere in the app: the sidebar buttons or "sync all" in the header.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const topMargin = [...customers]
    .filter((c) => c.total_margin !== null)
    .sort((a, b) => Number(b.total_margin) - Number(a.total_margin))
    .slice(0, 8)
    .map((c) => ({ label: c.name, value: Number(c.total_margin) }));

  const coverage = [...customers]
    .filter((c) => (c.device_count ?? 0) > 0)
    .sort((a, b) => (b.device_count ?? 0) - (a.device_count ?? 0))
    .slice(0, 8);

  const query = search.trim().toLowerCase();
  const filteredCustomers = query
    ? customers.filter((c) => c.name.toLowerCase().includes(query))
    : customers;
  const emptyText = customers.length === 0 ? t("dashboard.table.empty") : t("dashboard.table.noMatches");

  return (
    <AppShell>
      <div className="dash-page">
        <header className="dash-band">
          <div className="dash-band-inner">
          <div className="dash-band-top">
            <span className="dash-mark">BillingReport</span>
            <label className="dash-search-label">
              {t("dashboard.table.searchLabel")}
              <input
                type="search"
                className="dash-search"
                placeholder={t("dashboard.table.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <SyncAllControl />
          </div>

          <div className="dash-band-heading">
            <h1 className="dash-title">{t("dashboard.title")}</h1>
            {summary && <span className="dash-client-count">{summary.customer_count} {t("common.customers").toLowerCase()}</span>}
          </div>

          {loading && !summary ? (
            <SkeletonStatBar count={3} />
          ) : summary ? (
            <div className="dash-statement reveal">
              <div className="dash-statement-item">
                <span className="dash-statement-label">{t("common.totalCost")}</span>
                <span className="dash-statement-value"><MoneyCell value={summary.total_cost} /></span>
              </div>
              <div className="dash-statement-item">
                <span className="dash-statement-label">{t("common.totalPrice")}</span>
                <span className="dash-statement-value"><MoneyCell value={summary.total_price} /></span>
              </div>
              <div className="dash-statement-item dash-statement-result">
                <span className="dash-statement-label">{t("common.margin")}</span>
                <span className="dash-statement-value">
                  <MarginBadge margin={summary.total_margin} marginPct={summary.margin_pct} />
                </span>
              </div>
            </div>
          ) : null}
          </div>
        </header>

        <div className="dash-body">
          <div className="dash-body-inner">
          {error && <div className="error-text" role="alert">{error}</div>}

          {!loading && customers.length > 0 && (
            <div className="dash-charts reveal">
              <section className="dash-chart">
                <h2>{t("dashboard.topMargin.title")}</h2>
                <p className="dash-chart-subtitle">{t("dashboard.topMargin.subtitle")}</p>
                <HorizontalBarChart items={topMargin} formatValue={(v) => formatMoney(String(v))} noDataLabel={t("dashboard.topMargin.empty")} />
              </section>
              <section className="dash-chart">
                <h2>
                  <ShieldIcon width={15} height={15} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  {t("dashboard.coverage.title")}
                </h2>
                <p className="dash-chart-subtitle">{t("dashboard.coverage.subtitle")}</p>
                {coverage.length > 0 ? (
                  <div className="bar-chart">
                    {coverage.map((c, index) => (
                      <CoverageMeter key={c.id} label={c.name} covered={c.sentinelone_count ?? 0} total={c.device_count ?? 0} index={index} />
                    ))}
                  </div>
                ) : (
                  <p className="empty-row">{t("dashboard.coverage.empty")}</p>
                )}
              </section>
            </div>
          )}

          {loading ? (
            <SkeletonTable rows={6} cols={11} />
          ) : (
            <>
            <div className="table-scroll dash-ledger-scroll reveal">
            <table className="data-table dash-ledger">
              <thead>
                <tr>
                  <th>{t("dashboard.table.customer")}</th>
                  {CUSTOMER_COLUMNS.map((column) => {
                    const Icon = column.icon;
                    return (
                      <th key={column.key} className={column.numeric ? "num" : undefined}>
                        {Icon && (
                          <>
                            <Icon width={13} height={13} style={{ verticalAlign: "-2px" }} />{" "}
                          </>
                        )}
                        {t(column.labelKey)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c.id}>
                    <td data-label={t("dashboard.table.customer")}>
                      <Link to={`/customers/${c.id}`} title={!c.ion_customer_id ? t("dashboard.table.ninjaOnlyTooltip") : undefined}>
                        {c.name}
                      </Link>
                    </td>
                    {CUSTOMER_COLUMNS.map((column) => (
                      <td key={column.key} className={column.numeric ? "num" : undefined} data-label={t(column.labelKey)}>
                        {column.render(c)}
                      </td>
                    ))}
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={CUSTOMER_COLUMNS.length + 1} className="empty-row">
                      {emptyText}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
            <CustomerAccordion customers={filteredCustomers} emptyText={emptyText} />
            </>
          )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
