import { describe, expect, test } from "vitest";
import { syncItemStatus } from "./syncItemStatus";

const SUCCESS_LOG = { status: "success" };
const FAILED_LOG = { status: "failed" };
const RUNNING_LOG = { status: "running" };

describe("syncItemStatus", () => {
  test.each([
    ["no log", null],
    ["a successful log", SUCCESS_LOG],
    ["a failed log", FAILED_LOG],
  ])("syncItemStatus while syncing is running whatever the last log (%s)", (_name, lastSync) => {
    expect(syncItemStatus(lastSync, true)).toBe("running");
  });

  test("syncItemStatus with no log and not syncing is none", () => {
    expect(syncItemStatus(null, false)).toBe("none");
  });

  test.each([
    [SUCCESS_LOG, "success"],
    [FAILED_LOG, "failed"],
    [RUNNING_LOG, "running"],
  ])("syncItemStatus maps the log's status %o to %s when not syncing", (lastSync, expected) => {
    expect(syncItemStatus(lastSync, false)).toBe(expected);
  });
});
