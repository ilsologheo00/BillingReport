// What the "sync all" control shows: the pop-up of a finished run, and the line with the latest success.
import type { Translate } from "../billing/billingLabels";
import type { Lang } from "../i18n/translations";
import type { SyncAllResult } from "./syncAll";

/** How long the green pop-up stays before it closes by itself. */
export const SUCCESS_NOTICE_MS = 5000;

export type SyncAllNoticeTone = "success" | "error";

export interface SyncAllNotice {
  readonly tone: SyncAllNoticeTone;
  readonly title: string;
  readonly lines: readonly string[];
  /** null: the pop-up stays until the user closes it. */
  readonly autoCloseMs: number | null;
}

export function noticeOf(result: SyncAllResult, t: Translate): SyncAllNotice {
  switch (result.kind) {
    case "success":
      return { tone: "success", title: t("syncAll.success"), lines: [], autoCloseMs: SUCCESS_NOTICE_MS };
    case "failed":
      return {
        tone: "error",
        title: t("syncAll.failed"),
        lines: result.failures.map((failure) => t("syncAll.failureLine", { service: failure.label, error: failure.error })),
        autoCloseMs: null,
      };
  }
}

/** The latest successful sync as the control knows it: still loading, read (null when none), or unreadable. */
export type LastSuccessState =
  | { readonly kind: "loading" }
  | { readonly kind: "loaded"; readonly at: string | null }
  | { readonly kind: "unavailable" };

export function lastSuccessText(state: LastSuccessState, lang: Lang, t: Translate): string {
  switch (state.kind) {
    case "loading":
      return "";
    case "loaded":
      return state.at === null ? t("syncAll.never") : t("syncAll.lastSuccess", { date: new Date(state.at).toLocaleString(lang) });
    case "unavailable":
      return t("syncAll.lastSuccessUnavailable");
  }
}
