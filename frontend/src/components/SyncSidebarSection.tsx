import { useSync } from "../sync/SyncContext";
import { labelOf } from "../sync/syncAll";
import { useLanguage } from "../i18n/LanguageContext";
import { RefreshIcon } from "./icons";
import { syncItemStatus } from "./syncItemStatus";
import type { AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog } from "../api/types";

function SyncItem({
  label,
  syncing,
  lastSync,
  tooltip,
  onClick,
}: {
  label: string;
  syncing: boolean;
  lastSync: { status: string } | null;
  tooltip: string;
  onClick: () => void;
}) {
  const status = syncItemStatus(lastSync, syncing);
  const failedClass = status === "failed" ? " sidebar-sync-link-failed" : "";
  return (
    <button className={`sidebar-link sidebar-sync-link${failedClass}`} onClick={onClick} disabled={syncing} title={tooltip}>
      <RefreshIcon className={syncing ? "spin" : undefined} />
      {label}
      <span className={`sync-dot sync-dot-${status}`} />
    </button>
  );
}

export function SyncSidebarSection() {
  const { t, lang } = useLanguage();
  const { ion, ninjaone, acronis, sentinelone } = useSync();

  function tooltipFor(lastSync: SyncLog | null): string {
    if (!lastSync) return t("sync.never");
    return t("sync.lastSynced", {
      date: new Date(lastSync.started_at).toLocaleString(lang),
      status: t(`status.${lastSync.status}`),
    });
  }

  function tooltipForMatch(
    lastSync: NinjaSyncLog | AcronisSyncLog | SentinelOneSyncLog | null,
    matched: number,
    unmatched: number
  ): string {
    if (!lastSync) return t("sync.never");
    return t("sync.lastSyncedMatch", {
      date: new Date(lastSync.started_at).toLocaleString(lang),
      status: t(`status.${lastSync.status}`),
      matched,
      unmatched,
    });
  }

  return (
    <div className="sidebar-section">
      <p className="sidebar-section-label">{t("nav.sync")}</p>
      <SyncItem label={labelOf("ion")} syncing={ion.syncing} lastSync={ion.lastSync} tooltip={tooltipFor(ion.lastSync)} onClick={ion.sync} />
      <SyncItem
        label={labelOf("ninjaone")}
        syncing={ninjaone.syncing}
        lastSync={ninjaone.lastSync}
        tooltip={tooltipForMatch(ninjaone.lastSync, ninjaone.lastSync?.orgs_matched ?? 0, ninjaone.lastSync?.orgs_unmatched ?? 0)}
        onClick={ninjaone.sync}
      />
      <SyncItem
        label={labelOf("acronis")}
        syncing={acronis.syncing}
        lastSync={acronis.lastSync}
        tooltip={tooltipForMatch(acronis.lastSync, acronis.lastSync?.tenants_matched ?? 0, acronis.lastSync?.tenants_unmatched ?? 0)}
        onClick={acronis.sync}
      />
      <SyncItem
        label={labelOf("sentinelone")}
        syncing={sentinelone.syncing}
        lastSync={sentinelone.lastSync}
        tooltip={tooltipForMatch(sentinelone.lastSync, sentinelone.lastSync?.sites_matched ?? 0, sentinelone.lastSync?.sites_unmatched ?? 0)}
        onClick={sentinelone.sync}
      />
      {(ion.error || ninjaone.error || acronis.error || sentinelone.error) && (
        <span className="error-text small" role="alert">{ion.error || ninjaone.error || acronis.error || sentinelone.error}</span>
      )}
    </div>
  );
}
