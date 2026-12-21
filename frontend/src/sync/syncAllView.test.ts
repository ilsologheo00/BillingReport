import { describe, expect, test } from "vitest";
import type { Translate } from "../billing/billingLabels";
import { translations, type Lang } from "../i18n/translations";
import type { SyncAllResult } from "./syncAll";
import { SUCCESS_NOTICE_MS, lastSuccessText, noticeOf } from "./syncAllView";

// A fake of the translator: the key alone, or the key with its values, so a test sees which text and which values.
const t: Translate = (key, vars) => (vars === undefined ? key : `${key}:${JSON.stringify(vars)}`);

const LANG: Lang = "it";
const SUCCESS_AT = "2026-12-21T09:30:00+00:00";
const FIVE_SECONDS_MS = 5000;

const FAILED: SyncAllResult = {
  kind: "failed",
  failures: [
    { service: "ninjaone", label: "NinjaOne", error: "timeout" },
    { service: "sentinelone", label: "SentinelOne", error: "401 Unauthorized" },
  ],
};

const SYNC_ALL_KEYS = [
  "syncAll.button",
  "syncAll.syncing",
  "syncAll.lastSuccess",
  "syncAll.never",
  "syncAll.lastSuccessUnavailable",
  "syncAll.success",
  "syncAll.failed",
  "syncAll.failureLine",
  "syncAll.close",
];

describe("noticeOf", () => {
  test("noticeOf a success result is a success notice with no lines that closes after SUCCESS_NOTICE_MS", () => {
    expect(noticeOf({ kind: "success" }, t)).toEqual({
      tone: "success",
      title: "syncAll.success",
      lines: [],
      autoCloseMs: SUCCESS_NOTICE_MS,
    });
    expect(SUCCESS_NOTICE_MS).toBe(FIVE_SECONDS_MS);
  });

  test("noticeOf a failed result is an error notice that stays until closed", () => {
    const notice = noticeOf(FAILED, t);

    expect(notice.tone).toBe("error");
    expect(notice.title).toBe("syncAll.failed");
    expect(notice.autoCloseMs).toBeNull();
  });

  test("noticeOf a failed result has one line per failure, in order, with the service label and its error", () => {
    expect(noticeOf(FAILED, t).lines).toEqual([
      t("syncAll.failureLine", { service: "NinjaOne", error: "timeout" }),
      t("syncAll.failureLine", { service: "SentinelOne", error: "401 Unauthorized" }),
    ]);
  });
});

describe("lastSuccessText", () => {
  test("lastSuccessText of a loaded state with no success is the never text", () => {
    expect(lastSuccessText({ kind: "loaded", at: null }, LANG, t)).toBe("syncAll.never");
  });

  test("lastSuccessText of a loaded instant is the last-success text with the date in the user's language", () => {
    const date = new Date(SUCCESS_AT).toLocaleString(LANG);

    expect(lastSuccessText({ kind: "loaded", at: SUCCESS_AT }, LANG, t)).toBe(t("syncAll.lastSuccess", { date }));
  });

  test("lastSuccessText of an unavailable state says so, and of a loading state is empty", () => {
    expect(lastSuccessText({ kind: "unavailable" }, LANG, t)).toBe("syncAll.lastSuccessUnavailable");
    expect(lastSuccessText({ kind: "loading" }, LANG, t)).toBe("");
  });
});

describe("sync all translations", () => {
  test.each(["en", "it"] as const)("every syncAll key has a non-empty text in %s", (lang) => {
    const texts: Readonly<Record<string, string>> = translations[lang];

    for (const key of SYNC_ALL_KEYS) {
      expect(texts[key], key).toBeTruthy();
    }
  });
});
