import type { TranslationKey } from "../i18n/translations";

/** The translator the labels are written with: the caller's `useLanguage().t`. */
export type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** What a column shows when there is no value to show. */
export const NO_VALUE = "-";

const MONTHS_PER_YEAR = 12;
const MONTHLY = 1;

// A ReadonlyMap, not a Record: the lookup of an arbitrary ION string must not hit Object.prototype keys
// ("constructor"), and Object.hasOwn is ES2022 while tsconfig "lib" is ES2020.
const CYCLE_LABELS: ReadonlyMap<string, TranslationKey> = new Map<string, TranslationKey>([
  ["monthly", "billing.monthly"],
  ["annual", "billing.annual"],
]);

// An ISO-8601 duration of whole years or whole months, as ION gives a subscription's term ("P12M", "P1Y").
const TERM_PATTERN = /^P(?:(\d+)Y|(\d+)M)$/;

/** The months an ION billing term lasts, or null when it is not a whole number of years or months above zero. */
export function parseTermMonths(term: string): number | null {
  const match = TERM_PATTERN.exec(term);
  if (match === null) return null;
  const [, years, months] = match;
  const total = years === undefined ? Number(months) : Number(years) * MONTHS_PER_YEAR;
  return total > 0 ? total : null;
}

/** The label of a subscription's commitment term: Mensile, Annuale, "n anni" or "n mesi"; "-" when unknown. */
export function formatBillingTerm(term: string | null, t: Translate): string {
  if (term === null) return NO_VALUE;
  const months = parseTermMonths(term);
  if (months === null) return NO_VALUE;
  if (months === MONTHLY) return t("billing.monthly");
  if (months === MONTHS_PER_YEAR) return t("billing.annual");
  if (months % MONTHS_PER_YEAR === 0) return t("billing.years", { n: months / MONTHS_PER_YEAR });
  return t("billing.months", { n: months });
}

/** The label of a billing cycle: Mensile or Annuale; "-" when missing; any other ION value as it is. */
export function formatBillingCycle(cycle: string | null, t: Translate): string {
  if (cycle === null) return NO_VALUE;
  const key = CYCLE_LABELS.get(cycle);
  return key === undefined ? cycle : t(key);
}
