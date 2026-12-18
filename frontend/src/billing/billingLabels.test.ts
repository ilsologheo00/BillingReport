import { describe, expect, test } from "vitest";
import { formatBillingCycle, formatBillingTerm, type Translate } from "./billingLabels";
import { translations } from "../i18n/translations";

const NO_VALUE = "-";

// A fake of the translator: the key alone, or the key with its count, so a test sees which label and which number.
const t: Translate = (key, vars) => (vars === undefined ? key : `${key}:${String(vars.n)}`);

describe("formatBillingTerm", () => {
  test("formatBillingTerm turns P1M into the monthly label", () => {
    expect(formatBillingTerm("P1M", t)).toBe("billing.monthly");
  });

  test.each(["P12M", "P1Y"])("formatBillingTerm turns twelve months into the annual label (%s)", (term) => {
    expect(formatBillingTerm(term, t)).toBe("billing.annual");
  });

  test.each([
    ["P24M", 2],
    ["P36M", 3],
    ["P48M", 4],
    ["P3Y", 3],
  ])("formatBillingTerm shows other multiples of twelve as years (%s)", (term, years) => {
    expect(formatBillingTerm(term, t)).toBe(`billing.years:${String(years)}`);
  });

  test.each([
    ["P3M", 3],
    ["P18M", 18],
  ])("formatBillingTerm shows other counts as months (%s)", (term, months) => {
    expect(formatBillingTerm(term, t)).toBe(`billing.months:${String(months)}`);
  });

  test.each([null, "", "P0M", "12 months", "P1D", "P1Y6M"])(
    "formatBillingTerm shows a dash for a missing or unreadable term (%s)",
    (term) => {
      expect(formatBillingTerm(term, t)).toBe(NO_VALUE);
    },
  );
});

describe("formatBillingCycle", () => {
  test.each([
    ["monthly", "billing.monthly"],
    ["annual", "billing.annual"],
  ])("formatBillingCycle labels monthly and annual (%s)", (cycle, label) => {
    expect(formatBillingCycle(cycle, t)).toBe(label);
  });

  test.each([
    [null, NO_VALUE],
    ["none", "none"],
  ])("formatBillingCycle shows a dash for null and other values as given (%s)", (cycle, shown) => {
    expect(formatBillingCycle(cycle, t)).toBe(shown);
  });
});

describe("translations", () => {
  test("the billing labels exist in Italian and English", () => {
    expect(translations.it["billing.monthly"]).toBe("Mensile");
    expect(translations.it["billing.annual"]).toBe("Annuale");
    expect(translations.it["billing.years"]).toBe("{n} anni");
    expect(translations.it["billing.months"]).toBe("{n} mesi");
    expect(translations.it["customerDetail.table.billingTerm"]).toBe("Termine Sottoscrizione");
    expect(translations.it["nav.version"]).toBe("v{version}");
    expect(translations.en["billing.monthly"]).toBe("Monthly");
    expect(translations.en["billing.annual"]).toBe("Annual");
    expect(translations.en["billing.years"]).toBe("{n} years");
    expect(translations.en["billing.months"]).toBe("{n} months");
    expect(translations.en["customerDetail.table.billingTerm"]).toBe("Subscription term");
    expect(translations.en["nav.version"]).toBe("v{version}");
  });
});
