import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSyncStatus, triggerSync } from "../api/sync";
import { getNinjaOneSyncStatus, triggerNinjaOneSync } from "../api/ninjaone";
import { getAcronisSyncStatus, triggerAcronisSync } from "../api/acronis";
import { getSentinelOneSyncStatus, triggerSentinelOneSync } from "../api/sentinelone";
import { useLanguage } from "../i18n/LanguageContext";
import { runServiceSync, type SyncOutcome } from "./syncAll";
import type { AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog } from "../api/types";

interface SyncSlice<T> {
  lastSync: T | null;
  syncing: boolean;
  error: string | null;
  /** Runs the sync and resolves its outcome; the slice's state follows it. */
  run: () => Promise<SyncOutcome>;
  sync: () => void;
}

interface SyncContextValue {
  ion: SyncSlice<SyncLog>;
  ninjaone: SyncSlice<NinjaSyncLog>;
  acronis: SyncSlice<AcronisSyncLog>;
  sentinelone: SyncSlice<SentinelOneSyncLog>;
  /** Bumped after every successful sync, so pages can watch it to know when to refetch their own data. */
  version: number;
}

const SyncContext = createContext<SyncContextValue | undefined>(undefined);

function useSyncSlice<T>(
  getStatus: () => Promise<T>,
  trigger: () => Promise<T>,
  onSynced: () => void
): SyncSlice<T> {
  const { t } = useLanguage();
  const [lastSync, setLastSync] = useState<T | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getStatus()
      .then(setLastSync)
      .catch(() => setLastSync(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = useCallback(async (): Promise<SyncOutcome> => {
    setSyncing(true);
    setError(null);
    // A failed sync comes back with the failed log reread from the status, so the sidebar turns red at once.
    const { outcome, log } = await runServiceSync(trigger, getStatus, t("sync.failed"));
    if (log !== null) setLastSync(log);
    if (outcome.ok) onSynced();
    else setError(outcome.error);
    setSyncing(false);
    return outcome;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const sync = useCallback(() => {
    void run();
  }, [run]);

  return { lastSync, syncing, error, run, sync };
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const ion = useSyncSlice(getSyncStatus, triggerSync, bump);
  const ninjaone = useSyncSlice(getNinjaOneSyncStatus, triggerNinjaOneSync, bump);
  const acronis = useSyncSlice(getAcronisSyncStatus, triggerAcronisSync, bump);
  const sentinelone = useSyncSlice(getSentinelOneSyncStatus, triggerSentinelOneSync, bump);

  const value = useMemo<SyncContextValue>(
    () => ({ ion, ninjaone, acronis, sentinelone, version }),
    [ion, ninjaone, acronis, sentinelone, version]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used within SyncProvider");
  return ctx;
}
