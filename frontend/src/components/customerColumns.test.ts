import { describe, expect, test } from "vitest";
import { translations } from "../i18n/translations";
import { CUSTOMER_COLUMNS } from "./customerColumns";

// The table's columns after the customer name, with the label each one shows today.
const EXPECTED_LABELS = [
  ["lines", "dashboard.table.lines"],
  ["cost", "common.totalCost"],
  ["price", "common.totalPrice"],
  ["margin", "common.margin"],
  ["devices", "dashboard.table.devices"],
  ["mobile", "common.mobileDevices"],
  ["sentinelone", "common.sentinelone"],
  ["backup", "common.backupUsedTotal"],
  ["machines", "dashboard.table.machines"],
  ["mailboxes", "common.mailboxes"],
] as const;

const TEXT_COLUMN = "machines";

describe("CUSTOMER_COLUMNS", () => {
  test("CUSTOMER_COLUMNS lists the table's columns after the name, in table order", () => {
    expect(CUSTOMER_COLUMNS.map((column) => column.key)).toEqual(EXPECTED_LABELS.map(([key]) => key));
  });

  test("each column's label key is the one the table uses today", () => {
    expect(CUSTOMER_COLUMNS.map((column) => [column.key, column.labelKey])).toEqual(EXPECTED_LABELS.map(([key, label]) => [key, label]));
  });

  test.each(["en", "it"] as const)("every column's label key has a non-empty text in %s", (lang) => {
    const texts: Readonly<Record<string, string>> = translations[lang];

    for (const column of CUSTOMER_COLUMNS) {
      expect(texts[column.labelKey], column.labelKey).toBeTruthy();
    }
  });

  test("every column is numeric except machines", () => {
    expect(CUSTOMER_COLUMNS.filter((column) => !column.numeric).map((column) => column.key)).toEqual([TEXT_COLUMN]);
  });
});
