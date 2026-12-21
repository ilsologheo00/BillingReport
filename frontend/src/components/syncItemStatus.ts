/** What a sync item of the sidebar shows: its dot, and its red colour when the last sync failed. */
export type SyncItemStatus = "none" | "success" | "failed" | "running";

export function syncItemStatus(lastSync: { readonly status: string } | null, syncing: boolean): SyncItemStatus {
  if (syncing) return "running";
  if (lastSync === null) return "none";
  if (lastSync.status === "success") return "success";
  if (lastSync.status === "failed") return "failed";
  return "running";
}
