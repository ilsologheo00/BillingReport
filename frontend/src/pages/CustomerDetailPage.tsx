import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCustomer, getCustomers, mergeCustomers, setConsolidation, undoMerge } from "../api/customers";
import { updatePrice } from "../api/prices";
import { updatePurchaseOrder } from "../api/purchaseOrders";
import { AppShell } from "../components/AppShell";
import { MoneyCell } from "../components/MoneyCell";
import { BytesCell } from "../components/BytesCell";
import { MachineBreakdownCell } from "../components/MachineBreakdownCell";
import { MailboxCoverageCell } from "../components/MailboxCoverageCell";
import { MarginBadge } from "../components/MarginBadge";
import { SkeletonStatBar, SkeletonTable } from "../components/Skeleton";
import { useLanguage } from "../i18n/LanguageContext";
import { formatBillingCycle, formatBillingTerm } from "../billing/billingLabels";
import type { CustomerDetail, CustomerSummary, LicenseLine } from "../api/types";

function MergeControl({ customer, onMerged }: { customer: CustomerDetail; onMerged: () => void }) {
  const { t } = useLanguage();
  const [candidates, setCandidates] = useState<CustomerSummary[]>([]);
  const [otherId, setOtherId] = useState("");
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCustomers()
      .then((all) => setCandidates(all.filter((c) => c.id !== customer.id)))
      .catch(() => {});
  }, [customer.id]);

  async function merge() {
    if (!otherId) return;
    const other = candidates.find((c) => String(c.id) === otherId);
    if (!other) return;
    if (!window.confirm(t("customerDetail.merge.confirm", { name: other.name }))) return;

    setMerging(true);
    setError(null);
    try {
      await mergeCustomers(customer.id, Number(otherId));
      setOtherId("");
      onMerged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToSave"));
    } finally {
      setMerging(false);
    }
  }

  if (candidates.length === 0) return null;

  return (
    <div className="merge-control">
      <span>{t("customerDetail.merge.label")}</span>
      <select value={otherId} onChange={(e) => setOtherId(e.target.value)} disabled={merging}>
        <option value="">{t("customerDetail.merge.select")}</option>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <button onClick={() => { void merge(); }} disabled={merging || !otherId}>
        {merging ? t("customerDetail.merge.merging") : t("customerDetail.merge.button")}
      </button>
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}

function MergeHistory({ customer, onUndone }: { customer: CustomerDetail; onUndone: (restoredName: string) => void }) {
  const { t, lang } = useLanguage();
  const [undoingId, setUndoingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (customer.merge_history.length === 0) return null;

  async function undo(logId: number, mergedName: string) {
    if (!window.confirm(t("customerDetail.mergeHistory.confirm", { name: mergedName }))) return;
    setUndoingId(logId);
    setError(null);
    try {
      const restored = await undoMerge(logId);
      onUndone(restored.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToSave"));
    } finally {
      setUndoingId(null);
    }
  }

  return (
    <div className="merge-history reveal">
      <span className="merge-history-label">{t("customerDetail.mergeHistory.label")}</span>
      <ul>
        {customer.merge_history.map((log) => (
          <li key={log.id}>
            <span>
              {t("customerDetail.mergeHistory.entry", {
                name: log.merged_customer_name,
                date: new Date(log.merged_at).toLocaleString(lang),
              })}
            </span>
            <button onClick={() => { void undo(log.id, log.merged_customer_name); }} disabled={undoingId === log.id}>
              {undoingId === log.id ? t("customerDetail.mergeHistory.undoing") : t("customerDetail.mergeHistory.undo")}
            </button>
          </li>
        ))}
      </ul>
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}

function PriceCell({ customerId, line, onUpdated }: { customerId: number; line: LicenseLine; onUpdated: () => void }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(line.unit_price ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  async function save() {
    if (value === "" || Number.isNaN(Number(value))) {
      setError(t("customerDetail.enterValidNumber"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updatePrice(customerId, line.sku, value);
      onUpdated();
      setJustSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToSave"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="price-cell">
      <input
        type="number"
        step="0.01"
        value={value}
        placeholder={t("customerDetail.setPricePlaceholder")}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => { void save(); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        disabled={saving}
        className={justSaved ? "just-saved" : undefined}
        onAnimationEnd={() => setJustSaved(false)}
      />
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}

function PoCell({ line, onUpdated }: { line: LicenseLine; onUpdated: () => void }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(line.po_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  async function save() {
    if (value === (line.po_name ?? "")) return;
    setSaving(true);
    setError(null);
    try {
      await updatePurchaseOrder(line.id, value);
      onUpdated();
      setJustSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToSave"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="price-cell">
      <input
        type="text"
        value={value}
        title={value || undefined}
        placeholder={t("customerDetail.setPoPlaceholder")}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => { void save(); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        disabled={saving}
        className={justSaved ? "just-saved" : undefined}
        onAnimationEnd={() => setJustSaved(false)}
      />
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}

function ConsolidationToggle({ customer, onUpdated }: { customer: CustomerDetail; onUpdated: () => void }) {
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setSaving(true);
    setError(null);
    try {
      await setConsolidation(customer.id, !customer.consolidate_license_lines);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToSave"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <label className="consolidation-toggle" title={t("customerDetail.consolidateHint")}>
      <input type="checkbox" checked={customer.consolidate_license_lines} onChange={() => { void toggle(); }} disabled={saving} />
      {t("customerDetail.consolidateToggle")}
      {error && <span className="error-text small" role="alert">{error}</span>}
    </label>
  );
}

export function CustomerDetailPage() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const customerId = Number(id);
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    try {
      setCustomer(await getCustomer(customerId));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customerDetail.failedToLoadCustomer"));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  if (error) {
    return (
      <AppShell>
        <div className="page error-text" role="alert">{error}</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="page page-wide">
        <header className="page-header">
          <div>
            <Link to="/" className="link-button">
              {t("common.back")}
            </Link>
            <h1>{customer?.name ?? t("common.loading")}</h1>
          </div>
          {customer && <MergeControl customer={customer} onMerged={() => { void refresh(); }} />}
        </header>

        {notice && (
          <div className="notice-banner reveal" role="status">
            {notice}
          </div>
        )}

        {customer && (
          <MergeHistory
            customer={customer}
            onUndone={(restoredName) => {
              setNotice(t("customerDetail.mergeHistory.undone", { name: restoredName }));
              void refresh();
            }}
          />
        )}

        {!customer ? (
          <>
            <SkeletonStatBar count={5} />
            <SkeletonTable rows={5} cols={9} />
          </>
        ) : (
          <>
            <div className="summary-bar reveal">
              <div>
                <span className="summary-label">{t("common.totalCost")}</span>
                <span className="summary-value"><MoneyCell value={customer.total_cost} /></span>
              </div>
              <div>
                <span className="summary-label">{t("common.totalPrice")}</span>
                <span className="summary-value"><MoneyCell value={customer.total_price} /></span>
              </div>
              <div>
                <span className="summary-label">{t("common.margin")}</span>
                <span className="summary-value">
                  <MarginBadge margin={customer.total_margin} marginPct={customer.margin_pct} />
                </span>
              </div>
            </div>

            <div className="charts-grid reveal">
              <div className="chart-card">
                <h2>{t("customerDetail.ninjaone.title")}</h2>
                <div className="card-stat">
                  <span className="summary-label">{t("common.devices")}</span>
                  <span className="summary-value">{customer.device_count ?? "—"}</span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("common.mobileDevices")}</span>
                  <span className="summary-value">{customer.mobile_count ?? "—"}</span>
                </div>
              </div>

              <div className="chart-card">
                <h2>{t("customerDetail.sentinelone.title")}</h2>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.sentinelone.protected")}</span>
                  <span className="summary-value">
                    {customer.sentinelone_count ?? "—"}{customer.device_count ? ` / ${customer.device_count}` : ""}
                  </span>
                </div>
              </div>

              <div className="chart-card">
                <h2>{t("customerDetail.acronis.title")}</h2>
                <div className="card-stat">
                  <span className="summary-label">{t("common.backupUsedTotal")}</span>
                  <span className="summary-value">
                    {customer.backup_used_bytes !== null ? (
                      <>
                        <BytesCell value={customer.backup_used_bytes} /> / <BytesCell value={customer.backup_total_bytes} />
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("common.backupAvailable")}</span>
                  <span className="summary-value"><BytesCell value={customer.backup_available_bytes} /></span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.backedUpServers")}</span>
                  <span className="summary-value">{customer.backup_server_count ?? "—"}</span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.backedUpWorkstations")}</span>
                  <span className="summary-value">{customer.backup_workstation_count ?? "—"}</span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.backedUpVms")}</span>
                  <span className="summary-value">{customer.backup_vm_count ?? "—"}</span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.backedUpMailboxes")}</span>
                  <span className="summary-value">
                    <MailboxCoverageCell backedUp={customer.backup_mailboxes_count} />
                  </span>
                </div>
                <div className="card-stat">
                  <span className="summary-label">{t("customerDetail.drStorage")}</span>
                  <span className="summary-value">
                    {customer.dr_storage_used_bytes !== null ? (
                      customer.dr_storage_total_bytes !== null ? (
                        <>
                          <BytesCell value={customer.dr_storage_used_bytes} /> / <BytesCell value={customer.dr_storage_total_bytes} />
                        </>
                      ) : (
                        <BytesCell value={customer.dr_storage_used_bytes} />
                      )
                    ) : (
                      "—"
                    )}
                  </span>
                </div>

                {customer.acronis_tenants.length > 1 && (
                  <div className="acronis-breakdown">
                    <span className="summary-label">{t("customerDetail.acronis.breakdown")}</span>
                    <div className="table-scroll">
                    <table className="data-table data-table-compact">
                      <thead>
                        <tr>
                          <th>{t("acronisMapping.table.tenant")}</th>
                          <th>{t("common.backupUsedTotal")}</th>
                          <th>{t("common.machines")}</th>
                          <th>{t("common.mailboxes")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customer.acronis_tenants.map((tenant) => (
                          <tr key={tenant.tenant_id}>
                            <td>{tenant.tenant_name}</td>
                            <td>
                              <BytesCell value={tenant.backup_used_bytes} /> / <BytesCell value={tenant.backup_total_bytes} />
                            </td>
                            <td>
                              <MachineBreakdownCell
                                serverCount={tenant.backup_server_count}
                                workstationCount={tenant.backup_workstation_count}
                                vmCount={tenant.backup_vm_count}
                              />
                            </td>
                            <td>{tenant.backup_mailboxes_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <ConsolidationToggle customer={customer} onUpdated={() => { void refresh(); }} />

            <div className="table-scroll reveal">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("customerDetail.table.product")}</th>
                  <th>{t("customerDetail.table.vendor")}</th>
                  <th>{t("customerDetail.table.sku")}</th>
                  <th>{t("customerDetail.table.qty")}</th>
                  <th>{t("customerDetail.table.unitCost")}</th>
                  <th>{t("customerDetail.table.unitPrice")}</th>
                  <th>{t("common.margin")}</th>
                  <th>{t("customerDetail.table.billing")}</th>
                  <th>{t("customerDetail.table.billingTerm")}</th>
                  <th>{t("customerDetail.table.po")}</th>
                </tr>
              </thead>
              <tbody>
                {customer.license_lines.map((line) => (
                  <tr key={line.id}>
                    <td data-label={t("customerDetail.table.product")}>{line.product_name}</td>
                    <td data-label={t("customerDetail.table.vendor")}>{line.vendor}</td>
                    <td data-label={t("customerDetail.table.sku")}>{line.sku}</td>
                    <td data-label={t("customerDetail.table.qty")}>{line.quantity}</td>
                    <td data-label={t("customerDetail.table.unitCost")}><MoneyCell value={line.unit_cost} /></td>
                    <td data-label={t("customerDetail.table.unitPrice")}>
                      <PriceCell customerId={customer.id} line={line} onUpdated={() => { void refresh(); }} />
                    </td>
                    <td data-label={t("common.margin")}>
                      <MarginBadge margin={line.total_margin} marginPct={line.margin_pct} />
                    </td>
                    <td data-label={t("customerDetail.table.billing")}>{formatBillingCycle(line.billing_period, t)}</td>
                    <td data-label={t("customerDetail.table.billingTerm")}>{formatBillingTerm(line.billing_term, t)}</td>
                    <td data-label={t("customerDetail.table.po")}>
                      <PoCell line={line} onUpdated={() => { void refresh(); }} />
                    </td>
                  </tr>
                ))}
                {customer.license_lines.length === 0 && (
                  <tr>
                    <td colSpan={10} className="empty-row">
                      {t("customerDetail.noLines")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
