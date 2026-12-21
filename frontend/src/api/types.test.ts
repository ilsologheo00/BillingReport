// Type-only imports: src/api/client.ts loads MSAL, which touches `window` at import time and cannot run under
// Vitest's node environment. These expectations are checked by the compiler in `npm run check`.
import { describe, expectTypeOf, test } from "vitest";
import type { getHealth } from "./health";
import type { getLastSuccessfulSync } from "./sync";
import type { Health, LastSuccessfulSync, LicenseLine } from "./types";

describe("API types", () => {
  test("a license line carries its billing term as an optional string", () => {
    expectTypeOf<LicenseLine["billing_term"]>().toEqualTypeOf<string | null>();
  });

  test("the health answer carries status, ion mode and version", () => {
    expectTypeOf<Health>().toEqualTypeOf<{ status: string; ion_mode: string; version: string }>();
  });

  test("getHealth returns the health answer", () => {
    expectTypeOf<ReturnType<typeof getHealth>>().toEqualTypeOf<Promise<Health>>();
  });

  test("the last successful sync answer carries last_success_at as an optional string", () => {
    expectTypeOf<LastSuccessfulSync>().toEqualTypeOf<{ last_success_at: string | null }>();
  });

  test("getLastSuccessfulSync returns the last successful sync answer", () => {
    expectTypeOf<ReturnType<typeof getLastSuccessfulSync>>().toEqualTypeOf<Promise<LastSuccessfulSync>>();
  });
});
