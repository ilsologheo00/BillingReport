# Feature: 02-subscription-term

## Requirements
From ui-ticket-mcp reviews #1 #2 on page `customers/50` (Giacomo) and the user, LISTEN + BRAINSTORM
2026-12-18. **Confirmed list** (confirmed by the user 2026-12-18):

1. **Subscription term column** — in the license lines table of the customer detail page, right after
   "Fatturazione": the subscription's **commitment duration**, from ION. Label it "Termine
   Sottoscrizione", en "Subscription term".
   - Source (ION API Reference Guide v3, "List Customer Subscriptions", pp. 123-128): field
     `subscriptionBillingTerm`, free string, ISO-8601 duration in months — samples P1M, P12M, P24M,
     P36M, P48M. Not verified on our account: no local live call is possible (see Constraints).
   - Display: P1M → Mensile / Monthly; P12M (or P1Y) → Annuale / Annual; any other duration in clear
     text (multiple of 12 → "N anni" / "N years", else "N mesi" / "N months"); empty or unreadable → "-".
   - Existing lines get the term at the next ION sync (lines are rewritten every sync).
2. **Fatturazione translated** — same rendering as the term column: monthly → Mensile / Monthly,
   annual → Annuale / Annual; empty → "-"; any other value shown as ION gives it.
3. **Wider customer detail page** — so the license lines table needs no horizontal scroll on a desktop
   screen (dashboard already uses max-width 1400px).
4. **Versioning** — every push of main is a release:
   - SemVer, annotated git tag `vX.Y.Z` on main; MINOR for a feature, PATCH for a fix
   - the version in `frontend/package.json` and in the backend, exposed by `/api/health`
   - shown in the UI in the **sidebar footer**, read from `/api/health` (the version really deployed)
   - `CHANGELOG.md`, one entry per version; no GitHub Release
   - first tagged release: **1.0.0** = this feature

Constraints found in BRAINSTORM:
- ION rotates the refresh token at every use: the production server owns it. A local live ION call
  with a valid token would invalidate the server's → no live ION calls from dev machines.

## Analysis
```
CODE-NAV PREFLIGHT
- tool: lsai -> available? yes; TypeScript plugin Ready (workspace billingreport-typescript-1)
        Python plugin NOT INSTALLED ("pip install ty-lsai") -> backend lookups by grep, LOW-CONFIDENCE
- ready: Ready
- scope: frontend/src/, backend/app/, backend/tests/ ; .venv, node_modules, dist excluded? yes
```

### What the work touches
**Backend — the term flows ION → DTO → consolidation → row → API** (grep, low-confidence; read file by file):
- `app/services/ion/base.py` `IonLicenseLineDTO` — has `term_start`, `term_end`, `billing_period`; no term.
- `app/services/ion/live_provider.py` `_map_line` — reads the raw dict by key (`raw.get("subscriptionBillingCycle")`);
  the new field is read the same way, from `subscriptionBillingTerm`.
- `app/services/ion/mock_provider.py` — 8 deterministic lines with `billing_period`; each needs a term.
- `app/services/sync_service.py` `_consolidate_lines` — merged line takes `first.billing_period`; the term
  follows the same rule. `sync_all` copies each DTO field onto `LicenseLine` (lines 98-107).
- `app/models.py` `LicenseLine` — `billing_period: Mapped[str | None]`; a new nullable column.
- `app/scripts/migrate_*.py` — idempotent `PRAGMA table_info` + `ALTER TABLE ADD COLUMN` (pattern:
  `migrate_ninjaone_mobile_column.py`), run by hand in the container (data 12, junior golden rule 4).
- `app/schemas.py` `LicenseLineOut` + `app/routers/customers.py:126-128` — copies the line's fields to the DTO.
- `app/main.py` `health()` — returns `{"status", "ion_mode"}`, unauthenticated (declared public); the version
  is added here. No `pyproject.toml` (requirements.txt + lock): `importlib.metadata.version` is not
  available — the version needs a home inside `backend/` (the Docker build context is `./backend`).
- Tests: `tests/test_sync.py` drives `/api/sync` with `MockIonProvider` through `TestClient` + in-memory
  SQLite (conftest). No test on `/api/health`.

**Frontend** (lsai):
- `src/api/types.ts` `LicenseLine` — hand-written (project decision, not generated: systemPatterns);
  `billing_period` used only in `CustomerDetailPage.tsx:457` (lsai_usages).
- `src/pages/CustomerDetailPage.tsx` — table header 432-440, row cell 457 renders the raw
  `billing_period ?? "—"`; the empty row has `colSpan={9}` → 10. Page wrapper `<div className="page">` (261).
- `src/styles.css` — `.page { max-width: 1120px }` (295) shared by the customer page and the 3 mapping
  pages; the dashboard uses `.dash-body-inner { max-width: 1400px }`. `.table-scroll { overflow-x: auto }`.
- `src/components/AppShell.tsx` — `.sidebar-footer` holds language / theme / sign-out; the version goes there.
- `src/i18n/translations.ts` — `en`/`it` maps, `TranslationKey = keyof translations.en`; `t()` from `useLanguage`.
- `src/api/client.ts` `apiFetch` — adds the MSAL bearer; fine for `/api/health` too (auth code untouched).
- No test runner in the frontend yet (j-settings: the first block that writes a test adds Vitest).

### Mindsets that apply
- principles 2.1-2.3 (search first), 3.6/3.7 (value with one home), 4.3, 5.1, 6.1 zero warnings.
- code-principles 2.5 rules as data (term/cycle → label mapping), 3.3 closed sets typed, 3.6 every value
  one home (the version), 4.10. 3.7 (typed JSON reading): the live provider reads ION by key today —
  already in BACKLOG "LiveProviders→typed JSON models"; this feature adds one key in the same style and
  does not widen the scope.
- data 12-13: migration ADD only, works with the running version (nullable column).
- api 7: the contract changes by addition (new field `billing_term`, new `version` in health).
- operations 2: every build has a version and the running program reports it — this is that requirement.
- frontend 2: a value is converted only where it is shown — the ISO term travels as ION gives it
  (`P12M`) and the view formats it.
- testing: backend unit/integration with pytest as the project runs it (`tests/`, kept layout);
  frontend unit with Vitest (new) for the formatter.
- !MicrosoftAuth untouched: `security.py`, `src/auth/*` not edited.

## Inventory — capabilities and where they already live
| # | Capability (what it does) | In the project | Outside | Decision |
|---|---|---|---|---|
| 1 | Read the commitment term of an ION subscription | `live_provider.py` `LiveIonProvider._map_line` reads every other subscription field (grep, low-confidence) | ION API Reference Guide v3: `subscriptionBillingTerm`, string | **extend** `_map_line` + `IonLicenseLineDTO` with `billing_term` |
| 2 | Carry a line field through consolidation and the upsert | `sync_service._consolidate_lines` (`first.billing_period`) + `sync_all` field copy | — | **extend**: term = `first.billing_term`, copied like `billing_period` |
| 3 | Give the mock deterministic data | `mock_provider.py` `_LINES` | — | **extend** each line with a term (P1M / P12M / one P36M, to exercise the "N anni" case) |
| 4 | Add a nullable column to an existing SQLite DB, idempotently | `app/scripts/migrate_*.py`, 7 scripts, each with its own `PRAGMA table_info` + `ALTER TABLE ADD` (no shared helper) | Alembic not used (techContext: ¬Alembic) | **write** `migrate_billing_term_column.py` in the same pattern (a shared helper would be a refactor of 7 scripts, not asked) |
| 5 | Expose a line field on the API | `LicenseLineOut` + `routers/customers.py` mapping | — | **extend** with `billing_term` |
| 6 | Give the app a version and report it | none: grep `version\|__version__` in `backend/app` → only comments in `security.py:30`, `acronis/live_provider.py:38`; lsai search `version` in frontend → only `SyncContext.version` (a refetch counter, unrelated) | FastAPI `FastAPI(version=...)` puts it in OpenAPI (`app.version`); `importlib.metadata` needs a package (no pyproject) | **write** one constant `APP_VERSION` in the backend; **reuse** FastAPI's `version=` and `app.version` in `/api/health` |
| 7 | Keep frontend/package.json and backend version equal | none | — | **write** one backend test that reads `frontend/package.json` and compares |
| 8 | Call the backend from the UI with the bearer and error handling | `src/api/client.ts` `apiFetch` (lsai) | — | **reuse**: new `src/api/health.ts` `getHealth()` like `api/sync.ts` |
| 9 | Turn an ISO-8601 month duration (`P12M`, `P1Y`) into a label | lsai search `format` → `formatBytes`, `formatMoney`, `tooltipForMatch`; search `period` → only `types.ts` `billing_period` — nothing parses a duration | frontend has no date library; `Temporal.Duration` not baseline; `Intl.DurationFormat` not in TS 5.9 lib (`grep DurationFormat node_modules/typescript/lib` → empty) | **write** one small reader `parseTermMonths("P12M") → 12 \| null` + label from translations (`{n} anni` / `{n} mesi`, interpolation of `t()` exists) |
| 10 | Turn a billing cycle (`monthly`, `annual`) into a label | none (rendered raw at `CustomerDetailPage.tsx:457`) | — | **write**, same module as 9: a table value → translation key (rules as data) |
| 11 | Translate a label in it/en | `src/i18n/translations.ts` + `useLanguage().t` with `{var}` interpolation | — | **reuse**, new keys |
| 12 | A wider page container | `.dash-body-inner { max-width: 1400px }` for the dashboard; `.page` 1120px | — | **extend**: modifier `.page.page-wide` at the dashboard's width; one CSS variable for 1400px shared by both |
| 13 | Run frontend unit tests | none (j-settings: no runner) | Vitest (MIT), Vite's own runner | **add** Vitest + `test` script, as j-settings prescribes for the first frontend test |
| 14 | Record the release (bump, changelog, tag) | none: no tag, no CHANGELOG | git annotated tag | **write** `CHANGELOG.md` (1.0.0) + a "Release" section in README with the steps; the tag is made at CLOSE/push |

## Code Organization
1. **What is shared**
   - The rendering of a billing term and of a billing cycle: two columns of the same table today, the
     same words (Mensile/Annuale) → one module, not two inline ternaries.
   - The app version: read by FastAPI's metadata, `/api/health` and (via health) the UI → one constant.
   - The page width of 1400px: the dashboard and the customer page → one CSS variable.
2. **Who owns each part**
   - `backend/app/version.py` — `APP_VERSION = "1.0.0"`, the one home of the version in the backend.
   - `frontend/src/billing/billingLabels.ts` — `formatBillingTerm`, `formatBillingCycle` (+ `billingLabels.test.ts`).
   - `frontend/src/api/health.ts` — `getHealth()`; type `Health` in `src/api/types.ts`.
   - `frontend/src/components/AppVersion.tsx` — the "v1.0.0" line in the sidebar footer (used by `AppShell`).
   - `frontend/src/styles.css` — `--page-wide-max: 1400px` on `:root`, used by `.dash-body-inner`,
     `.dash-band-inner` and the new `.page.page-wide`.
   - Field `billing_term` (string | null, ISO as ION gives it) on `IonLicenseLineDTO`, `LicenseLine`,
     `LicenseLineOut`, TS `LicenseLine`; column added by `app/scripts/migrate_billing_term_column.py`.
3. **Contracts the consumers see**
   - `formatBillingTerm(term: string | null, t: Translate): string` — P1M → `billing.monthly`, P12M/P1Y →
     `billing.annual`, other n months → `billing.years` `{n}` when n % 12 == 0 else `billing.months` `{n}`;
     null / unreadable → "-".
   - `formatBillingCycle(cycle: string | null, t: Translate): string` — `monthly` / `annual` → the same keys;
     null → "-"; any other value returned as is.
   - `t` is passed in (the caller's `useLanguage().t`): the functions stay pure and testable, no hook inside.
   - `GET /api/health` → `{"status": "ok", "ion_mode": "...", "version": "1.0.0"}` (addition, api 7).
   - Nothing to inject: pure functions and a constant; the ION provider keeps its existing Protocol +
     factory (Strategy, untouched).
4. **What this feature does NOT own**
   - Sign-in, token, bearer: `src/auth/*`, `backend/app/security.py` (!untouchable) — `apiFetch` reused as is.
   - ION token handling and pagination: `LiveIonProvider` — only `_map_line` gains one field.
   - Consolidation rules: `sync_service` — the term follows `billing_period`'s rule (first line of the group).
   - Typed JSON reading of the live providers: BACKLOG item, not this feature.
5. **Mechanism**
   - Labels: **rules as data** (code-principles 2.5) — a table `{ monthly: "billing.monthly", annual:
     "billing.annual" }` and the month count → key; a new value is one row, not a new branch.
   - Version: **one named constant** (code-principles 3.6) + a test that fails when `frontend/package.json`
     differs — the second home the user asked for cannot drift.
   - Release procedure (bump both, CHANGELOG entry, annotated tag `vX.Y.Z`, `git push company main
     --follow-tags`): written in README "Release"; applied at CLOSE.

## TDDAB Rules Applied
1. **Bottom-up by layer**: version (operations) → ION mapping (provider DTO) → storage + sync
   (persistence, on real in-memory SQLite) → API field → frontend labels (pure logic, Vitest) → UI wiring.
   No block depends on a later one; each leaves the system working (the new field is nullable everywhere).
2. **RED is the contract**: each `- test:` names one behaviour of the block's own layer and says why it
   fails on the code the previous blocks leave — a symbol that does not exist yet, a key not returned yet.
   The UI-wiring block's RED is a type expectation (`expectTypeOf`), red in `npm run check`.
3. **Self-sufficient blocks**: every intro names full paths, the current shape of what it changes and its
   focused run; the mission carries the stack, the shared capabilities (`formatBillingTerm` /
   `formatBillingCycle`, `APP_VERSION`, `apiFetch`, `t()`), the rules and the commands.
4. **Reference code is structure**: signatures, the existing symbols, the key logic in one line; no test
   code, no bodies except decisions (the label table, the month rule).
5. **Non-testable setup merges into a block**: Vitest into the labels block, CHANGELOG/README/package.json
   bump into the version block; no setup blocks, no commit/MB/whole-suite requests in the plan.

## Status
- [x] Requirements gathered
- [x] Code analyzed
- [x] Inventory done
- [x] Organization approved
- [x] Plan reviewed
- [x] Development done (/dev:j-cvm-exec-plan)
- [ ] Closed (/dev:j-close)
