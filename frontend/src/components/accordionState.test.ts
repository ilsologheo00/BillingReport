import { describe, expect, test } from "vitest";
import { translations } from "../i18n/translations";
import { nextOpenId } from "./accordionState";

const FIRST_CUSTOMER = 7;
const SECOND_CUSTOMER = 12;
const OPEN_DETAIL_KEY = "dashboard.table.openDetail";

describe("nextOpenId", () => {
  test("nextOpenId with nothing open opens the clicked customer", () => {
    expect(nextOpenId(null, FIRST_CUSTOMER)).toBe(FIRST_CUSTOMER);
  });

  test("nextOpenId on the open customer closes it", () => {
    expect(nextOpenId(FIRST_CUSTOMER, FIRST_CUSTOMER)).toBeNull();
  });

  test("nextOpenId on another customer while one is open opens only the clicked one", () => {
    expect(nextOpenId(FIRST_CUSTOMER, SECOND_CUSTOMER)).toBe(SECOND_CUSTOMER);
  });
});

describe("accordion translations", () => {
  test.each([
    ["en", "Open details"],
    ["it", "Apri dettaglio"],
  ] as const)("dashboard.table.openDetail reads %s → %s", (lang, text) => {
    const texts: Readonly<Record<string, string>> = translations[lang];

    expect(texts[OPEN_DETAIL_KEY]).toBe(text);
  });
});
