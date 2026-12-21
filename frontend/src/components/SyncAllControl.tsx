import { useEffect, useState, type ReactElement } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import { useSync } from "../sync/SyncContext";
import { lastSuccessText, noticeOf, type SyncAllNotice } from "../sync/syncAllView";
import { RefreshIcon } from "./icons";

/** The "sync all" button of the dashboard header, the latest successful sync below it, and the outcome pop-up. */
export function SyncAllControl(): ReactElement {
  const { t, lang } = useLanguage();
  const { syncAll, syncingAll, lastSuccess } = useSync();
  const [notice, setNotice] = useState<SyncAllNotice | null>(null);

  useEffect(() => {
    if (notice === null || notice.autoCloseMs === null) return;
    const timer = setTimeout(() => setNotice(null), notice.autoCloseMs);
    return () => clearTimeout(timer);
  }, [notice]);

  function startSyncAll() {
    setNotice(null);
    void syncAll().then((result) => setNotice(noticeOf(result, t)));
  }

  return (
    <div className="sync-all">
      <button type="button" className="sync-all-button" onClick={startSyncAll} disabled={syncingAll} aria-busy={syncingAll}>
        <RefreshIcon className={syncingAll ? "spin" : undefined} />
        {syncingAll ? t("syncAll.syncing") : t("syncAll.button")}
      </button>
      <span className="sync-all-last">{lastSuccessText(lastSuccess, lang, t)}</span>
      {notice && (
        <div className={`sync-all-notice sync-all-notice-${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"}>
          <div className="sync-all-notice-head">
            <strong>{notice.title}</strong>
            {notice.tone === "error" && (
              <button type="button" className="sync-all-notice-close" onClick={() => setNotice(null)} aria-label={t("syncAll.close")}>
                ×
              </button>
            )}
          </div>
          {notice.lines.length > 0 && (
            <ul className="sync-all-notice-lines">
              {notice.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
