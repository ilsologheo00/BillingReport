import { apiFetch } from "./client";
import type { SentinelOneOrgStat, SentinelOneSyncLog } from "./types";

export function triggerSentinelOneSync(): Promise<SentinelOneSyncLog> {
  return apiFetch<SentinelOneSyncLog>("/api/sentinelone/sync", { method: "POST" });
}

export function getSentinelOneSyncStatus(): Promise<SentinelOneSyncLog> {
  return apiFetch<SentinelOneSyncLog>("/api/sentinelone/sync/status");
}

export function getUnmappedSites(): Promise<SentinelOneOrgStat[]> {
  return apiFetch<SentinelOneOrgStat[]>("/api/sentinelone/unmapped");
}

export function saveSiteMapping(siteId: string, customerId: number): Promise<SentinelOneOrgStat> {
  return apiFetch<SentinelOneOrgStat>("/api/sentinelone/mapping", {
    method: "POST",
    body: JSON.stringify({ site_id: siteId, customer_id: customerId }),
  });
}

export function createStandaloneCustomer(siteId: string): Promise<SentinelOneOrgStat> {
  return apiFetch<SentinelOneOrgStat>("/api/sentinelone/mapping/standalone", {
    method: "POST",
    body: JSON.stringify({ site_id: siteId }),
  });
}
