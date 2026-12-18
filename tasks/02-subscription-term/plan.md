# TDDAB Plan: Subscription term column, wider customer page, app versioning 1.0.0
**Date:** 2026-12-18

<mission>
## Goal
BillingReport is an internal web app (FastAPI backend + React SPA) that syncs license lines from
TD SYNNEX StreamOne ION and shows cost / price / margin per customer. This plan delivers:
1. A **"Termine Sottoscrizione" / "Subscription term"** column in the license lines table of the
   customer detail page, right after "Fatturazione": the commitment duration of the subscription.
   ION gives it as `subscriptionBillingTerm`, an ISO-8601 duration string counted in months (`P1M`,
   `P12M`, `P24M`, `P36M`, `P48M`; `P1Y` is accepted too). It is stored and served **as ION gives it**
   (field `billing_term`, string or null) and converted to a label only in the view:
   `P1M` → Mensile / Monthly; 12 months (`P12M`, `P1Y`) → Annuale / Annual; another count of months n →
   "n anni" / "n years" when n is a multiple of 12 (n/12 years), else "n mesi" / "n months"; null or
   unreadable → `-`.
2. **"Fatturazione" translated** with the same words: `monthly` → Mensile / Monthly, `annual` →
   Annuale / Annual, null → `-`, any other value shown as ION gives it.
3. The customer detail page **wider** (max-width 1400px, the dashboard's width) so the table needs no
   horizontal scroll on a desktop screen. The three mapping pages keep 1120px.
4. **Versioning**: the app is version **1.0.0**. One constant in the backend, also in
   `frontend/package.json` (a test keeps them equal), reported by `GET /api/health` as `"version"`, shown
   in the sidebar footer as `v1.0.0`; `CHANGELOG.md` and a README "Release" section.

## Architecture (stays true for the whole execution)
- Repository root `C:\Projects\BillingReport`. Backend `backend/` (Python 3.12, FastAPI, SQLAlchemy 2
  typed `Mapped[]`, Pydantic 2, SQLite; deps in `requirements.txt` + `requirements.lock`, venv
  `backend/.venv`, run with `uv run`; **no pyproject.toml**). Frontend `frontend/` (React 18.3,
  TypeScript 5.9, Vite 5.4, react-router 7; hand-written API client in `src/api/`, not generated).
- Backend layout: `app/main.py` composition (FastAPI app, CORS, routers, `lifespan` runs
  `Base.metadata.create_all`, `GET /api/health` unauthenticated); `app/config.py` `settings`
  (pydantic-settings, `settings.database_url` like `sqlite:///...`); `app/models.py` SQLAlchemy models;
  `app/schemas.py` Pydantic DTOs; `app/routers/*` thin HTTP layer; `app/services/*` domain;
  `app/services/ion/` provider package (`base.py` DTOs + `IonProvider` Protocol, `live_provider.py`
  `LiveIonProvider`, `mock_provider.py` `MockIonProvider`, `factory.py` `get_ion_provider`);
  `app/scripts/migrate_*.py` one-off idempotent SQLite migrations run by hand in the container
  (`python -m app.scripts.<name>`): `PRAGMA table_info` then `ALTER TABLE ... ADD COLUMN` (schema is
  `create_all` + these scripts, no Alembic).
- Backend tests: `backend/tests/` (flat, kept as the project runs them), pytest. Fixtures in
  `backend/tests/conftest.py`: `db_session` (in-memory SQLite, `create_all`), `client` (`TestClient(app)`
  with `get_db` overridden), `auth_headers` (overrides `get_current_user`). ION provider is swapped with
  `app.dependency_overrides[get_ion_provider] = lambda: MockIonProvider()` (see `tests/test_sync.py`).
  Helper `tests/db_helpers.py` `reloaded(db_session, row)`.
- Frontend layout: `src/api/client.ts` `apiFetch<T>(path, options)` (adds the MSAL bearer, throws
  `ApiError`); `src/api/types.ts` hand-written response types; `src/i18n/translations.ts` (`translations.en`
  / `translations.it`, `TranslationKey = keyof translations.en`) and `src/i18n/LanguageContext.tsx`
  `useLanguage()` → `t(key, vars?)` with `{name}` interpolation; `src/components/AppShell.tsx` (sidebar with
  `.sidebar-footer`); `src/pages/CustomerDetailPage.tsx`; `src/styles.css`.
- **Untouchable**: Microsoft sign-in behaviour — `backend/app/security.py`, `frontend/src/auth/*`, MSAL
  config. Not edited by any block.
- **No live ION call** from a dev machine (it would rotate the production server's refresh token). Every
  test uses fakes or `MockIonProvider`.

## Shared Capabilities
| Capability (what it does) | Owner (path + symbol) | Consumed by |
|---|---|---|
| The app version, one home | `backend/app/version.py`: `APP_VERSION` — NEW (block 01) | `app/main.py` (FastAPI metadata, health, startup log), the version test |
| Call the backend with bearer + errors | `frontend/src/api/client.ts`: `apiFetch` — EXISTS (inventory) | `src/api/health.ts` |
| Translate a key with `{n}` interpolation | `frontend/src/i18n/LanguageContext.tsx`: `useLanguage().t` — EXISTS | `billingLabels` callers, `AppVersion` |
| Label of a billing term / cycle | `frontend/src/billing/billingLabels.ts`: `formatBillingTerm`, `formatBillingCycle` — NEW (block 05) | `CustomerDetailPage` (block 06) |
| Line field copied ION → row → API | `billing_term` on `IonLicenseLineDTO` (02), `LicenseLine` (03), `LicenseLineOut` (04), TS `LicenseLine` (06) | sync, customer API, table |

## Design principles
- KISS: the term travels as a plain nullable string end to end; the only logic is one small reader in the view.
- DRY: one label module for both columns; one version constant; one CSS variable for the 1400px width.
- SRP: `billingLabels.ts` only turns values into labels; `version.py` only holds the version; routers stay thin.
- OCP: a new cycle value is one more row of the cycle table; a new term length needs no code (the month rule covers it).
- LSP: `LiveIonProvider` and `MockIonProvider` keep satisfying `IonProvider` with the same DTO.
- ISP: no new interface; `IonProvider` unchanged.
- DIP: the label functions receive `t` from the caller instead of calling the hook — pure and testable.
- principles 2.1 / 3.2: capabilities in the table above are reused, never rewritten.

## Code rules
- A RED test fails: it does not compile, because what it uses does not exist yet, or it runs and fails. Run it and read the result — do not work it out. A test that passes is not a RED: change its data (a date, an id, an input), never its assertions, run it again, and name it in the answer. Nothing is written to make a RED compile: no stand-in type, no local interface, no cast, no edit of generated code — testing-principles.md 1.1, 2.1
- The plan ends with 0 errors and 0 warnings. Nothing is pre-existing: what is problematic is declared in this mission; any other failure met during the execution — a test, a warning, the environment — is fixed in FIX with Protocol D — principles.md 6.1
- GREEN, EXECUTE and FIX: write the code, build it, run the focused tests, and fix what the compiler, the analyzers and the tests report. Do not simulate them in the reasoning: a red build costs seconds, a long reasoning costs minutes — principles.md 7.1
- Every value has one home: the version is `APP_VERSION`; the 1400px width is one CSS variable; labels live in `translations.ts` — code-principles.md 3.6
- Rules as data: billing cycle → translation key is a table, not a chain of ifs — code-principles.md 2.5
- Data travels as it is; a value is converted only where it is shown: `billing_term` stays the ISO string in DB and API — branches/frontend.md 2, code-principles.md 3.2
- A published contract changes by addition: new fields `billing_term`, `version`; nothing renamed or removed — branches/api.md 7
- Schema changes are ADD only, idempotent, compatible with the running version (nullable column) — branches/data.md 12-13
- The running program reports its version — branches/operations.md 2
- Python: every function typed (mypy strict), no `typing.cast`, no `print`; a log message is a constant with values in `extra` (ruff G004 refuses f-strings in log calls) — overlays/python/language.md §1, §4
- TypeScript: no `as` assertions, no `!`, no `any`; `unknown` narrowed by checks — overlays/typescript/language.md §3
- Tests: a name states the behaviour (`test_<subject>_<scenario>_<expected>` in Python); one action per test, parametrized cases for the same behaviour; tests go through the public surface; test objects from the shared fixtures (`client`, `db_session`, `auth_headers`) — testing-principles.md 1.3-1.5, 5.1; overlays/python/testing.md §2
- New backend tests go in `backend/tests/` beside the existing ones (the project kept its layout) — overlays/python/testing.md §1
- Frontend tests sit beside their code (`*.test.ts`), Vitest; types proved with `expectTypeOf` — overlays/typescript/testing.md
- Microsoft auth behaviour untouched — productContext constraint

## Commands
Every command runs from the repository root; one that needs another folder runs in a subshell — `(cd web && npm test)` — so the next one still starts from the root.
- Backend gate: `(cd backend && uv run ruff check . && uv run mypy .)`
- Frontend gate: `(cd frontend && npm run check)`
- ast-grep: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'`
- Fast tests: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` (the frontend part exists from block 05 on)
- No criterion needs a running service.
</mission>

<block id="01-app-version">
## TDDAB-1: Report app version 1.0.0 from the backend

<intro>
Gives the app its version, one home in the backend, reported by `GET /api/health` and logged at startup;
records 1.0.0 in `frontend/package.json`, `CHANGELOG.md` and the README release procedure.
Inventory: no version exists anywhere (grep `version|__version__` in `backend/app` → only comments);
FastAPI's own `FastAPI(version=...)` is reused for the metadata.
Current state: `backend/app/main.py` has `app = FastAPI(title="BillingReport API", lifespan=lifespan)` and
`health()` returning `{"status": "ok", "ion_mode": settings.ion_mode}`; `lifespan` only runs `create_all`.
`frontend/package.json` has `"version": "0.1.0"`. No `CHANGELOG.md`.
Files: create `backend/app/version.py`, `backend/tests/test_health.py`, `CHANGELOG.md`; modify
`backend/app/main.py`, `frontend/package.json`, `README.md`.
Focused run: `(cd backend && uv run pytest -x tests/test_health.py::{test})`.
</intro>

<red>
- test: `test_health_reports_app_version` — `GET /api/health` (no auth headers) answers 200 with `"version"` equal to `APP_VERSION` and still `"status": "ok"` and `"ion_mode"` — fails now: `app.version` module does not exist
- test: `test_app_version_is_semver_1_0_0` — `APP_VERSION == "1.0.0"` — fails now: `app.version` does not exist
- test: `test_app_version_matches_frontend_package_json` — `frontend/package.json` (path `Path(__file__).resolve().parents[2] / "frontend" / "package.json"`) read into a small Pydantic model in the test module (`class _PackageJson(BaseModel): version: str`, `model_validate_json`, extra fields ignored) has `version == APP_VERSION` — fails now: `app.version` does not exist
- test: `test_openapi_info_carries_app_version` — `app.version == APP_VERSION` (FastAPI metadata) — fails now: `app.version` module does not exist
- test: `test_startup_logs_app_version` — entering `TestClient(app)` with `caplog` at INFO on logger `app.main` records one message "BillingReport API starting" whose record has attribute `version == APP_VERSION` — fails now: `lifespan` logs nothing
</red>

### Implementation
```python
# backend/app/version.py
APP_VERSION = "1.0.0"  # bumped with frontend/package.json at every release (README "Release")

# backend/app/main.py
logger = logging.getLogger(__name__)
# lifespan: logger.info("BillingReport API starting", extra={"version": APP_VERSION}) before create_all
app = FastAPI(title="BillingReport API", version=APP_VERSION, lifespan=lifespan)
@app.get("/api/health")
def health() -> dict[str, str]:  # {"status": "ok", "ion_mode": settings.ion_mode, "version": app.version}
```
- `frontend/package.json`: `"version": "1.0.0"`.
- `CHANGELOG.md` (root), Keep-a-Changelog style: `## [1.0.0] - 2026-12-18` with Added: subscription term
  column, Fatturazione translated, wider customer page, app version in health and sidebar; first versioned release.
- `README.md`: a `## Release` section — every push of `main` is a release: SemVer (MINOR feature, PATCH fix);
  bump `backend/app/version.py` `APP_VERSION` and `frontend/package.json` `version` together (a test fails
  if they differ); add the `CHANGELOG.md` entry; commit; `git tag -a vX.Y.Z -m "vX.Y.Z"`;
  `git push company main --follow-tags` (the server pulls from `company`); after deploy, run any new
  `app/scripts/migrate_*.py` listed in the changelog.
- The startup-log test does not use the `client` fixture (it enters the lifespan before `caplog` is set):
  `caplog.set_level(logging.INFO, logger="app.main")`, then `with TestClient(app): pass`, then read
  `caplog.records`. The lifespan's `create_all` runs on the configured engine, exactly as the `client`
  fixture already makes it run in every existing API test.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `GET /api/health` returns `{"status": "ok", "ion_mode": ..., "version": "1.0.0"}`
- [ ] `APP_VERSION` is defined only in `backend/app/version.py`; `frontend/package.json` version is `1.0.0`
- [ ] `CHANGELOG.md` has the 1.0.0 entry; README has the `## Release` section
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_health.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="02-ion-billing-term">
## TDDAB-2: Read the subscription billing term from ION

<intro>
Adds `billing_term` to the ION line DTO and fills it in both providers. Inventory: extends
`LiveIonProvider._map_line` (reads every other subscription field) — no new reader.
Current state: `backend/app/services/ion/base.py` `IonLicenseLineDTO` has `term_start`, `term_end`,
`billing_period: Optional[str] = None`. `backend/app/services/ion/live_provider.py` `_map_line(raw)` builds the
DTO with `billing_period=raw.get("subscriptionBillingCycle")`; `get_license_lines()` pages through
`self._get(path, params)` (returns the page dict `{"items": [...], "paginationResponse": {"totalSize": n}}`)
and keeps only items with `"subscriptionStatus": "active"`. `backend/app/services/ion/mock_provider.py`
`_LICENSE_LINES` has 8 lines (mock-line-001..008; 001-003 and 005-006 `billing_period="annual"`, the others `"monthly"`).
ION field (API Reference Guide v3, "List Customer Subscriptions"): `subscriptionBillingTerm`, string, e.g. `"P12M"`.
Files: modify `base.py`, `live_provider.py`, `mock_provider.py`; create `backend/tests/test_ion_providers.py`.
Focused run: `(cd backend && uv run pytest -x tests/test_ion_providers.py::{test})`.
</intro>

<red>
- test: `test_live_provider_maps_subscription_billing_term` — a `LiveIonProvider(settings)` whose `_get` is replaced (monkeypatch on the instance) by a fake returning one page with one active item carrying the fields `_map_line` reads plus `"subscriptionBillingTerm": "P12M"` → `get_license_lines()[0].billing_term == "P12M"` — fails now: `IonLicenseLineDTO` has no `billing_term`
- test: `test_live_provider_missing_billing_term_is_none` — same fake item without `subscriptionBillingTerm` → `billing_term is None` — fails now: no `billing_term` attribute
- test: `test_mock_provider_lines_carry_billing_terms` — `MockIonProvider().get_license_lines()`: every line has a non-null `billing_term`; the set of terms is exactly `{"P1M", "P12M", "P36M"}` — fails now: no `billing_term` attribute
</red>

### Implementation
```python
# backend/app/services/ion/base.py — IonLicenseLineDTO
billing_term: Optional[str] = None   # ISO-8601 commitment duration as ION gives it ("P1M", "P12M", ...)

# backend/app/services/ion/live_provider.py — _map_line
billing_term=raw.get("subscriptionBillingTerm"),   # same style as billing_period; typed JSON models are BACKLOG
```
- `mock_provider.py`: annual lines → `billing_term="P12M"`, monthly lines → `"P1M"`, and mock-line-002 →
  `"P36M"` (a 3-year commitment, to exercise the "n anni" label).
- The fake `_get` in the test is a plain function with the signature of `_get` returning the page dict; the
  test builds the raw item once in a module-level helper (`_raw_subscription(**overrides)`), so both live tests
  share it. `_fetch_token` is never reached because `_get` is replaced.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] Both providers return `billing_term` on every line; the live one reads `subscriptionBillingTerm`
- [ ] No HTTP call happens in the tests
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_ion_providers.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="03-store-billing-term">
## TDDAB-3: Store the billing term on license lines at sync

<intro>
Persists `billing_term` (from block 02's DTO) on `LicenseLine`, through consolidation and the upsert, and
adds the migration for existing databases. Inventory: extends `_consolidate_lines` / `sync_all` (the
`billing_period` path); migration written in the pattern of `app/scripts/migrate_ninjaone_mobile_column.py`
(no shared helper exists).
Current state: `backend/app/models.py` `LicenseLine` has `billing_period: Mapped[str | None] = mapped_column(String, nullable=True)`.
`backend/app/services/sync_service.py` `_consolidate_lines(lines, no_consolidate_ion_ids)` groups by
(ion_customer_id, sku) and builds one DTO with `billing_period=first.billing_period` (first = `group[0]`);
`sync_all(db, provider)` copies each DTO field to the row (`line.billing_period = line_dto.billing_period`).
Mock data (block 02): Acme Corp (mock-cust-001) line `MS365-E3` has `billing_term="P12M"`.
Files: modify `models.py`, `sync_service.py`; create `backend/app/scripts/migrate_billing_term_column.py`;
add tests to `backend/tests/test_sync.py`; create `backend/tests/test_migrations.py`.
Focused run: `(cd backend && uv run pytest -x tests/test_sync.py::{test})` and `(cd backend && uv run pytest -x tests/test_migrations.py::{test})`.
</intro>

<red>
- test: `test_sync_stores_billing_term` (test_sync.py) — `sync_all(db_session, MockIonProvider())` → the `LicenseLine` of sku `MS365-E3` has `billing_term == "P12M"` — fails now: `LicenseLine` has no `billing_term`
- test: `test_consolidated_line_takes_first_billing_term` (test_sync.py) — through the public `sync_all(db_session, provider)` with the fake provider returning two lines of `mock-cust-001` with the same sku, `billing_term` `"P12M"` then `"P1M"` (consolidation on by default) → one stored `LicenseLine` for that sku with `billing_term == "P12M"` — fails now: `LicenseLine` has no `billing_term`
- test: `test_resync_updates_billing_term` (test_sync.py) — sync with a provider (a small fake implementing `IonProvider`, returning the mock customers and one line) whose line has `"P1M"`, then again with `"P12M"` → the stored row has `"P12M"` — fails now: `LicenseLine` has no `billing_term`
- test: `test_migrate_billing_term_adds_column_once` (test_migrations.py) — a temp SQLite file with a `license_lines` table lacking the column, `settings.database_url` monkeypatched to it, `main()` run twice → `PRAGMA table_info(license_lines)` lists `billing_term` exactly once and the second run raises nothing — fails now: module `app.scripts.migrate_billing_term_column` does not exist
</red>

### Implementation
```python
# backend/app/models.py — LicenseLine, after billing_period
billing_term: Mapped[str | None] = mapped_column(String, nullable=True)

# backend/app/services/sync_service.py
# _consolidate_lines: billing_term=first.billing_term   (same rule as billing_period)
# sync_all: line.billing_term = line_dto.billing_term

# backend/app/scripts/migrate_billing_term_column.py
def main() -> None: ...
# db_path = settings.database_url.removeprefix("sqlite:///"); PRAGMA table_info(license_lines);
# if "billing_term" missing → ALTER TABLE license_lines ADD COLUMN billing_term VARCHAR; commit; close in finally;
# logger.info("Added column", extra={"column": "license_lines.billing_term"}) or "No column to add - already up to date."
# module docstring: why (create_all never adds columns), safe to re-run, usage: python -m app.scripts.migrate_billing_term_column
```
- The fake provider for the resync test is a small class in `test_sync.py` satisfying `IonProvider`
  (`get_customers`, `get_license_lines`), built from a list of `(sku, billing_term)` pairs, shared by the resync and the
  consolidation tests; it reuses the mock customers list via
  `MockIonProvider().get_customers()` and returns one line for `mock-cust-001` with `quantity > 0`,
  `unit_cost != 0` and `billing_period="monthly"` (`sync_all` drops zero-cost, zero-quantity and `one_time` lines).

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] After a sync every `LicenseLine` carries the DTO's `billing_term`; consolidated lines take the first line's term
- [ ] The migration adds `license_lines.billing_term` on an existing DB and is a no-op on the second run
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync.py)` && `(cd backend && uv run pytest -x tests/test_migrations.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="04-api-billing-term">
## TDDAB-4: Serve the billing term on the customer detail API

<intro>
Exposes the stored `billing_term` (block 03) on `GET /api/customers/{id}` license lines, by addition.
Current state: `backend/app/schemas.py` `LicenseLineOut` has `billing_period: Optional[str] = None`;
`backend/app/routers/customers.py` `_customer_detail(db, customer_id)` builds each `LicenseLineOut` from
`lm.line` (`billing_period=lm.line.billing_period`). Route: `GET /api/customers/{customer_id}`, auth via
`auth_headers` fixture.
Files: modify `schemas.py`, `routers/customers.py`; add a test to `backend/tests/test_customers_report.py`.
Focused run: `(cd backend && uv run pytest -x tests/test_customers_report.py::{test})`.
</intro>

<red>
- test: `test_customer_detail_lines_carry_billing_term` — with `get_ion_provider` overridden by `MockIonProvider` (as in `tests/test_sync.py`), `POST /api/sync`, then `GET /api/customers/{id}` of "Acme Corp" → the line with sku `MS365-E3` has `"billing_term": "P12M"` — fails now: `LicenseLineOut` has no `billing_term` field
</red>

### Implementation
```python
# backend/app/schemas.py — LicenseLineOut, after billing_period
billing_term: Optional[str] = None
# backend/app/routers/customers.py — _customer_detail, LicenseLineOut(...)
billing_term=lm.line.billing_term,
```

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `GET /api/customers/{id}` returns `billing_term` on every license line (ISO string or null)
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_customers_report.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="05-billing-labels">
## TDDAB-5: Label billing terms and cycles as Mensile, Annuale, years, months

<intro>
Creates the label module both columns use, the translation keys, and the frontend's test runner.
Inventory: nothing in the project parses a duration (lsai: `formatBytes`, `formatMoney`, `tooltipForMatch`
only); no date library; `Intl.DurationFormat` is not in TypeScript 5.9's lib → a small reader is written here.
Current state: `frontend/package.json` scripts `dev`, `build`, `preview`, `check`; no test runner;
`frontend/vite.config.ts` imports `defineConfig` from `"vite"`, plugins `[react()]`, `server.port 5173`.
`src/i18n/translations.ts` exports `translations` (`en`, `it` maps) and `TranslationKey`.
`j-settings.md` says: the first frontend block that writes a test adds Vitest and its `"test": "vitest run --bail=1"`
script, and joins `@test-fast` and `@test-slow`.
Files: create `frontend/src/billing/billingLabels.ts`, `frontend/src/billing/billingLabels.test.ts`; modify
`frontend/package.json` (devDependency `vitest`, script `test`), `frontend/vite.config.ts`,
`frontend/src/i18n/translations.ts`, `j-settings.md`.
Focused run: `(cd frontend && npx vitest run --bail=1 src/billing/billingLabels.test.ts -t "{test}")`.
</intro>

<red>
- test: "formatBillingTerm turns P1M into the monthly label" — `formatBillingTerm("P1M", t)` → `t("billing.monthly")` — fails now: module `src/billing/billingLabels` does not exist
- test: "formatBillingTerm turns twelve months into the annual label" — cases `"P12M"`, `"P1Y"` → `t("billing.annual")` — fails now: module does not exist
- test: "formatBillingTerm shows other multiples of twelve as years" — cases `"P24M"` → years n=2, `"P36M"` → n=3, `"P48M"` → n=4, `"P3Y"` → n=3 (`t("billing.years", { n })`) — fails now: module does not exist
- test: "formatBillingTerm shows other counts as months" — cases `"P3M"` → n=3, `"P18M"` → n=18 (`t("billing.months", { n })`) — fails now: module does not exist
- test: "formatBillingTerm shows a dash for a missing or unreadable term" — cases `null`, `""`, `"P0M"`, `"12 months"`, `"P1D"`, `"P1Y6M"` → `"-"` — fails now: module does not exist
- test: "formatBillingCycle labels monthly and annual" — `"monthly"` → `t("billing.monthly")`, `"annual"` → `t("billing.annual")` — fails now: module does not exist
- test: "formatBillingCycle shows a dash for null and other values as given" — `null` → `"-"`, `"none"` → `"none"` — fails now: module does not exist
- test: "the billing labels exist in Italian and English" — `translations.it["billing.monthly"] === "Mensile"`, `["billing.annual"] === "Annuale"`, `["billing.years"] === "{n} anni"`, `["billing.months"] === "{n} mesi"`, `["customerDetail.table.billingTerm"] === "Termine Sottoscrizione"`; en: `"Monthly"`, `"Annual"`, `"{n} years"`, `"{n} months"`, `"Subscription term"`; `translations.en["nav.version"] === "v{version}"` and the same in it — fails now: the keys do not exist
</red>

### Implementation
```ts
// frontend/src/billing/billingLabels.ts
export type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;
export const NO_VALUE = "-";
// a ReadonlyMap, not a Record: the lookup of an arbitrary ION string must not hit Object.prototype keys
// ("constructor"), and Object.hasOwn is ES2022 while tsconfig "lib" is ES2020
const CYCLE_LABELS: ReadonlyMap<string, TranslationKey> = new Map([["monthly", "billing.monthly"], ["annual", "billing.annual"]]);
const MONTHS_PER_YEAR = 12;
export function parseTermMonths(term: string): number | null;
// /^P(?:(\d+)Y|(\d+)M)$/ → years*12 or months; 0 or no match → null
export function formatBillingTerm(term: string | null, t: Translate): string;
// null/unreadable → NO_VALUE; 1 → billing.monthly; 12 → billing.annual; n % 12 === 0 → billing.years {n: n/12}; else billing.months {n}
export function formatBillingCycle(cycle: string | null, t: Translate): string;
// null → NO_VALUE; CYCLE_LABELS.get(cycle) → t(key); otherwise cycle as is
```
- The test's `t` is a fake of `Translate`: returns `key` without vars, `` `${key}:${String(vars.n)}` `` with vars,
  defined once at the top of the test file; parametrized cases use `test.each`.
- `translations.ts`: keys `billing.monthly`, `billing.annual`, `billing.years`, `billing.months`,
  `customerDetail.table.billingTerm`, `nav.version` in both `en` and `it` (values as in the last test).
- `package.json`: `"test": "vitest run --bail=1"`; `npm install -D vitest@^3` (MIT; the 3.x line supports Vite 5).
- `vite.config.ts`: `import { defineConfig } from "vitest/config"`; add `test: { environment: "node", include: ["src/**/*.test.{ts,tsx}"] }`.
- `j-settings.md` `## Tests — by level`: `@test-fast` and `@test-slow` become
  `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)`; `@gate-final` gets `&& (cd frontend && npm test)`
  after the backend pytest; remove the comment lines saying the frontend has no test runner yet.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `npm test` runs Vitest and passes; `formatBillingTerm` / `formatBillingCycle` exported from `src/billing/billingLabels.ts`
- [ ] Translation keys present in both languages; `j-settings.md` `@test-fast` includes the frontend tests
- [ ] Gate: `(cd frontend && npm run check)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="06-ui-term-version-width">
## TDDAB-6: Show the term column, the version and the wider customer page

<intro>
Wires blocks 01-05 into the UI: the types, the health client, the version in the sidebar footer, the new
column and the translated Fatturazione, the wider page. Reuses `apiFetch` (client.ts), `useLanguage().t`,
`formatBillingTerm` / `formatBillingCycle` (block 05) — nothing re-implemented.
Current state: `frontend/src/api/types.ts` `LicenseLine` has `billing_period: string | null` and no
`billing_term`; no `Health` type; no `src/api/health.ts`. `src/components/AppShell.tsx` `.sidebar-footer`
holds three buttons (language, theme, sign out). `src/pages/CustomerDetailPage.tsx`: wrapper
`<div className="page">` (≈line 261); table header has `<th>{t("customerDetail.table.billing")}</th>` then
`<th>{t("customerDetail.table.po")}</th>` (≈439-440); row cell
`<td data-label={t("customerDetail.table.billing")}>{line.billing_period ?? "—"}</td>` (≈457); empty row
`<td colSpan={9} className="empty-row">`. `src/styles.css`: `.page { max-width: 1120px; ... }` (≈294),
`.dash-band-inner` and `.dash-body-inner` each `max-width: 1400px`, `.sidebar-footer` (≈163).
Translation keys `customerDetail.table.billingTerm`, `nav.version` exist (block 05).
Files: create `frontend/src/api/health.ts`, `frontend/src/components/AppVersion.tsx`,
`frontend/src/api/types.test.ts`; modify `types.ts`, `AppShell.tsx`, `CustomerDetailPage.tsx`, `styles.css`.
Focused run: `(cd frontend && npm run check)` (type expectations fail in the compiler) then `(cd frontend && npx vitest run --bail=1 src/api/types.test.ts -t "{test}")`.
</intro>

<red>
- test: "a license line carries its billing term as an optional string" — `expectTypeOf<LicenseLine["billing_term"]>().toEqualTypeOf<string | null>()` — fails now: `LicenseLine` has no `billing_term` (compile error in `npm run check`)
- test: "the health answer carries status, ion mode and version" — `expectTypeOf<Health>().toEqualTypeOf<{ status: string; ion_mode: string; version: string }>()` — fails now: `Health` is not exported from `types.ts`
- test: "getHealth returns the health answer" — `expectTypeOf<ReturnType<typeof getHealth>>().toEqualTypeOf<Promise<Health>>()` — fails now: `src/api/health.ts` does not exist
</red>

**Trap (checked):** `src/api/client.ts` imports `src/auth/msal.ts`, which builds `PublicClientApplication` with
`window.location.origin` at import time — loading it under Vitest's `node` environment throws. So
`types.test.ts` imports everything **as types only** (`import type { Health, LicenseLine } from "./types"`,
`import type { getHealth } from "./health"`), and the expectations use only types: no API module is loaded at
run time. Its RED shows in `npm run check`.

### Implementation
```ts
// frontend/src/api/types.ts
// LicenseLine: billing_term: string | null;   (after billing_period)
export interface Health { status: string; ion_mode: string; version: string; }

// frontend/src/api/health.ts
export function getHealth(): Promise<Health>;   // apiFetch<Health>("/api/health")

// frontend/src/components/AppVersion.tsx
export function AppVersion(): ReactElement | null;   // ReactElement imported as a type from "react"
// useState<string | null>; useEffect: getHealth().then(h => setVersion(h.version)).catch(() => setVersion(null)) with an
// `ignore` flag in the cleanup; null → render nothing; else <span className="sidebar-version">{t("nav.version", { version })}</span>
```
- `AppShell.tsx`: `<AppVersion />` as the last child of `.sidebar-footer`.
- `CustomerDetailPage.tsx`: header `<th>{t("customerDetail.table.billingTerm")}</th>` between billing and po;
  billing cell → `{formatBillingCycle(line.billing_period, t)}`; new cell
  `<td data-label={t("customerDetail.table.billingTerm")}>{formatBillingTerm(line.billing_term, t)}</td>` after it;
  empty row `colSpan={10}`; wrapper `<div className="page page-wide">` (only the main wrapper, not the error one).
- `styles.css`: `:root { --page-wide-max: 1400px; }` (add to the existing `:root` block if present);
  `.dash-band-inner`, `.dash-body-inner` use `max-width: var(--page-wide-max)`; new `.page.page-wide { max-width: var(--page-wide-max); }`;
  `.sidebar-version { padding: 6px 12px 0; font-size: 12px; color: var(--text-muted); }` (use the muted text
  variable the stylesheet already defines; check its name in `:root`).

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] The customer table has 10 columns: "Termine Sottoscrizione" right after "Fatturazione"; both render through `billingLabels`
- [ ] The customer detail page container is 1400px max; mapping pages still 1120px; the dashboard reads the same variable
- [ ] The sidebar footer shows `v{version}` from `/api/health`
- [ ] `(cd frontend && npm run build)` → exit 0
- [ ] Gate: `(cd frontend && npm run check)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

## Execution Order
01-app-version          → no dependencies
02-ion-billing-term     → no dependencies
03-store-billing-term   → depends on 02
04-api-billing-term     → depends on 03
05-billing-labels       → no dependencies
06-ui-term-version-width → depends on 01, 04, 05
