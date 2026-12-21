import { apiFetch } from "./client";
import type { LastSuccessfulSync, SyncLog } from "./types";

export function triggerSync(): Promise<SyncLog> {
  return apiFetch<SyncLog>("/api/sync", { method: "POST" });
}

export function getSyncStatus(): Promise<SyncLog> {
  return apiFetch<SyncLog>("/api/sync/status");
}

export function getLastSuccessfulSync(): Promise<LastSuccessfulSync> {
  return apiFetch<LastSuccessfulSync>("/api/sync/last-success");
}
