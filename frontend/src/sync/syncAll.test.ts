import { describe, expect, test } from "vitest";
import {
  SYNC_SERVICES,
  labelOf,
  runInSequence,
  runServiceSync,
  summarizeSyncAll,
  type SyncOutcome,
  type SyncOutcomes,
  type SyncService,
} from "./syncAll";

interface FakeLog {
  readonly status: "success" | "failed";
}

const SUCCESS_LOG: FakeLog = { status: "success" };
const FAILED_LOG: FakeLog = { status: "failed" };
const ERROR_MESSAGE = "boom";
const FALLBACK_ERROR = "Sync failed";
const OK: SyncOutcome = { ok: true };

// The fakes of the API calls: a trigger or a status read that answers, or that refuses.
const resolvesWith = (log: FakeLog) => (): Promise<FakeLog> => Promise.resolve(log);
const rejectsWith = (reason: unknown) => (): Promise<FakeLog> => Promise.reject(reason);
const failedWith = (error: string): SyncOutcome => ({ ok: false, error });

// A getStatus that records whether it was called.
function recordingStatus(log: FakeLog): { readonly read: () => Promise<FakeLog>; readonly calls: () => number } {
  let calls = 0;
  return {
    read: () => {
      calls += 1;
      return Promise.resolve(log);
    },
    calls: () => calls,
  };
}

// Runners that record when each one starts and ends, answering the outcome given for its service.
function recordingRunners(outcomes: SyncOutcomes): {
  readonly runners: Record<SyncService, () => Promise<SyncOutcome>>;
  readonly record: string[];
} {
  const record: string[] = [];
  const runnerFor = (service: SyncService) => async (): Promise<SyncOutcome> => {
    record.push(`start:${service}`);
    await Promise.resolve();
    record.push(`end:${service}`);
    return outcomes[service];
  };
  return {
    runners: {
      ion: runnerFor("ion"),
      ninjaone: runnerFor("ninjaone"),
      acronis: runnerFor("acronis"),
      sentinelone: runnerFor("sentinelone"),
    },
    record,
  };
}

const ALL_OK: SyncOutcomes = { ion: OK, ninjaone: OK, acronis: OK, sentinelone: OK };

describe("SYNC_SERVICES", () => {
  test("SYNC_SERVICES lists ion, ninjaone, acronis, sentinelone in this order with their labels", () => {
    expect(SYNC_SERVICES).toEqual([
      { key: "ion", label: "ION" },
      { key: "ninjaone", label: "NinjaOne" },
      { key: "acronis", label: "Acronis" },
      { key: "sentinelone", label: "SentinelOne" },
    ]);
  });

  test.each([
    ["ion", "ION"],
    ["ninjaone", "NinjaOne"],
    ["acronis", "Acronis"],
    ["sentinelone", "SentinelOne"],
  ] as const)("labelOf returns the SYNC_SERVICES label of each service (%s)", (service, label) => {
    expect(labelOf(service)).toBe(label);
  });
});

describe("runServiceSync", () => {
  test("runServiceSync on success resolves the ok outcome with the trigger's log and does not read the status", async () => {
    const status = recordingStatus(FAILED_LOG);

    const result = await runServiceSync(resolvesWith(SUCCESS_LOG), status.read, FALLBACK_ERROR);

    expect(result).toEqual({ outcome: { ok: true }, log: SUCCESS_LOG });
    expect(status.calls()).toBe(0);
  });

  test("runServiceSync when the trigger rejects with an Error resolves its message and the failed log reread from the status", async () => {
    const result = await runServiceSync(rejectsWith(new Error(ERROR_MESSAGE)), resolvesWith(FAILED_LOG), FALLBACK_ERROR);

    expect(result).toEqual({ outcome: failedWith(ERROR_MESSAGE), log: FAILED_LOG });
  });

  test("runServiceSync when the trigger rejects with a non-Error value uses the fallback message as the error", async () => {
    const result = await runServiceSync(rejectsWith(ERROR_MESSAGE), resolvesWith(FAILED_LOG), FALLBACK_ERROR);

    expect(result.outcome).toEqual(failedWith(FALLBACK_ERROR));
  });

  test("runServiceSync when both the trigger and the status read reject resolves the error with no log", async () => {
    const result = await runServiceSync(rejectsWith(new Error(ERROR_MESSAGE)), rejectsWith(new Error("down")), FALLBACK_ERROR);

    expect(result).toEqual({ outcome: failedWith(ERROR_MESSAGE), log: null });
  });
});

describe("runInSequence", () => {
  test("runInSequence calls the runners in SYNC_SERVICES order, each one after the previous has resolved", async () => {
    const { runners, record } = recordingRunners(ALL_OK);

    await runInSequence(runners);

    expect(record).toEqual(SYNC_SERVICES.flatMap(({ key }) => [`start:${key}`, `end:${key}`]));
  });

  test("runInSequence keeps going after a failed outcome and returns every service's outcome", async () => {
    const outcomes: SyncOutcomes = { ...ALL_OK, ninjaone: failedWith(ERROR_MESSAGE) };
    const { runners, record } = recordingRunners(outcomes);

    const result = await runInSequence(runners);

    expect(result).toEqual(outcomes);
    expect(record).toContain("end:sentinelone");
  });
});

describe("summarizeSyncAll", () => {
  test("summarizeSyncAll with every outcome ok returns success", () => {
    expect(summarizeSyncAll(ALL_OK)).toEqual({ kind: "success" });
  });

  test("summarizeSyncAll with failures lists only the failed services, in SYNC_SERVICES order, with label and error", () => {
    const outcomes: SyncOutcomes = { ...ALL_OK, sentinelone: failedWith("s1 down"), ion: failedWith(ERROR_MESSAGE) };

    expect(summarizeSyncAll(outcomes)).toEqual({
      kind: "failed",
      failures: [
        { service: "ion", label: "ION", error: ERROR_MESSAGE },
        { service: "sentinelone", label: "SentinelOne", error: "s1 down" },
      ],
    });
  });
});
