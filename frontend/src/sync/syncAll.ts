// The logic of "sync all": the services, the outcome of one sync and of a whole run.
// Pure: the API calls are passed in, so nothing here imports src/api/* (MSAL cannot load under Vitest).

export type SyncService = "ion" | "ninjaone" | "acronis" | "sentinelone";

/** The services in the order a full run syncs them, with the name the interface shows. */
export const SYNC_SERVICES: readonly { readonly key: SyncService; readonly label: string }[] = [
  { key: "ion", label: "ION" },
  { key: "ninjaone", label: "NinjaOne" },
  { key: "acronis", label: "Acronis" },
  { key: "sentinelone", label: "SentinelOne" },
];

export function labelOf(service: SyncService): string {
  const entry = SYNC_SERVICES.find(({ key }) => key === service);
  if (entry === undefined) throw new Error(`No label for sync service ${service}`);
  return entry.label;
}

export type SyncOutcome = { readonly ok: true } | { readonly ok: false; readonly error: string };
export type SyncOutcomes = Readonly<Record<SyncService, SyncOutcome>>;

export interface SyncFailure {
  readonly service: SyncService;
  readonly label: string;
  readonly error: string;
}

export type SyncAllResult = { readonly kind: "success" } | { readonly kind: "failed"; readonly failures: readonly SyncFailure[] };

/** The outcome of one sync, and the log to show: null means nothing new, keep the current one. */
export interface ServiceSyncResult<T> {
  readonly outcome: SyncOutcome;
  readonly log: T | null;
}

/** Runs one sync; on failure rereads the status, so the failed log is shown at once. Never rejects. */
export async function runServiceSync<T>(
  trigger: () => Promise<T>,
  getStatus: () => Promise<T>,
  fallbackError: string,
): Promise<ServiceSyncResult<T>> {
  try {
    return { outcome: { ok: true }, log: await trigger() };
  } catch (err) {
    const error = err instanceof Error ? err.message : fallbackError;
    return { outcome: { ok: false, error }, log: await readStatus(getStatus) };
  }
}

async function readStatus<T>(getStatus: () => Promise<T>): Promise<T | null> {
  try {
    return await getStatus();
  } catch {
    // The sync error is already reported; an unreadable status only means there is no newer log to show.
    return null;
  }
}

/** Runs every service one after another, in SYNC_SERVICES order, without stopping at a failure. */
export async function runInSequence(runners: Readonly<Record<SyncService, () => Promise<SyncOutcome>>>): Promise<SyncOutcomes> {
  const outcomes: Partial<Record<SyncService, SyncOutcome>> = {};
  // Sequential on purpose: SQLite has no busy timeout and the ION sync holds its write transaction open.
  for (const { key } of SYNC_SERVICES) {
    outcomes[key] = await runners[key]();
  }
  return {
    ion: outcomeOf(outcomes, "ion"),
    ninjaone: outcomeOf(outcomes, "ninjaone"),
    acronis: outcomeOf(outcomes, "acronis"),
    sentinelone: outcomeOf(outcomes, "sentinelone"),
  };
}

function outcomeOf(outcomes: Partial<Record<SyncService, SyncOutcome>>, service: SyncService): SyncOutcome {
  const outcome = outcomes[service];
  if (outcome === undefined) throw new Error(`Sync service ${service} is not in SYNC_SERVICES`);
  return outcome;
}

export function summarizeSyncAll(outcomes: SyncOutcomes): SyncAllResult {
  const failures = SYNC_SERVICES.flatMap(({ key, label }): SyncFailure[] => {
    const outcome = outcomes[key];
    return outcome.ok ? [] : [{ service: key, label, error: outcome.error }];
  });
  return failures.length === 0 ? { kind: "success" } : { kind: "failed", failures };
}
