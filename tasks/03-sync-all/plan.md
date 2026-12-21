# TDDAB Plan: 03-sync-all — "Sincronizza tutto" in the dashboard header
**Date:** 2026-12-21

<mission>
## Goal
BillingReport is an internal web app: a FastAPI backend (Python 3.12, SQLAlchemy 2.x typed, SQLite)
and a React 18 + TypeScript 5.9 + Vite SPA. It syncs licenses and usage from four services — ION,
NinjaOne, Acronis, SentinelOne — and reports cost, price and margin per customer.

This plan adds (ui-ticket #4):
1. A "Sincronizza tutto" button in the dashboard header (`header.dash-band` in
   `frontend/src/pages/DashboardPage.tsx`). It runs the four syncs **one after another**, in the order
   ION → NinjaOne → Acronis → SentinelOne, and **does not stop** when one fails.
2. Below the button: the date/time of the **latest successful** sync across all four services, or
   "mai" / "never". It is reread after every sync.
3. When the run ends: if every service succeeded, a **green** pop-up near the button that closes by
   itself after 5 s. If at least one failed, a **red** pop-up near the button listing each failed
   service with its error message, which stays until the user closes it with an X. No green pop-up
   in that case.
4. In the left sidebar, a failed service's item (icon, name and dot) is **red** until its next
   successful sync. This holds for every sync, also the single ones started from the sidebar, and it
   shows **right after** the failure, not only after a reload.
5. The pop-ups appear only for "Sincronizza tutto". The single sidebar syncs keep today's behaviour
   (dot + `error-text` below the sidebar section).
6. All texts in English and Italian.

## Architecture (stays true for the whole execution)
- Backend: `backend/app/main.py` composes the routers. `backend/app/routers/*` is the thin HTTP layer:
  `APIRouter(prefix="/api/<area>")`, `Depends(get_db)` and `Depends(get_current_user)` (from
  `app.security`, **untouchable**). `backend/app/services/*` holds the domain logic.
  `backend/app/schemas.py` holds the Pydantic DTOs (`model_config = ConfigDict(from_attributes=True)`
  where they read ORM rows).
- Sync log models in `backend/app/models.py`: `SyncLog` (ION), `NinjaSyncLog`, `AcronisSyncLog`,
  `SentinelOneSyncLog`. Each has `started_at`, `finished_at` (`Mapped[datetime | None]`) and `status`
  (`Mapped[str | None]`, values `"running" | "success" | "failed"`, plain strings written by the
  `*_sync_service.py` files — pre-existing, out of scope for this plan). Timestamps are **naive UTC**
  (`app/timeutil.py: utc_now()` = `datetime.now(UTC).replace(tzinfo=None)`).
- Vendor sync endpoints, unchanged by this plan: `POST /api/sync` + `GET /api/sync/status` (ION,
  `app/routers/sync.py`), `POST /api/ninjaone/sync` + `GET /api/ninjaone/sync/status`, the same for
  `/api/acronis` and `/api/sentinelone`. A failed sync answers **502** with `detail` = the error and
  writes a log with `status="failed"`. `/status` returns the latest log by `started_at` whatever its
  status, or 404 when there is none.
- SQLite with no busy `timeout`, and the ION sync keeps its write transaction open during the vendor
  calls: syncs must NOT run in parallel (risk of `database is locked`). That is why they run one after
  another.
- Backend tests: `backend/tests/test_*.py` (flat folder, no `unit/` or `integration/`). Fixtures in
  `backend/tests/conftest.py`: `db_session` (in-memory SQLite with `create_all`, `StaticPool`),
  `client` (`TestClient` with `get_db` overridden onto `db_session`), and `auth_headers` (overrides
  `get_current_user`). The real database engine is used — no storage double.
- Frontend: `frontend/src/api/*` holds hand-written fetch clients (NOT generated — project decision)
  over `apiFetch<T>(path, init)` from `frontend/src/api/client.ts`. On a non-2xx it throws
  `ApiError(detail)` (`class ApiError extends Error`). `client.ts` imports MSAL, which touches `window`
  at import time: **no test may import `api/client.ts`, or any module that imports it, at runtime.**
  `import type` is allowed. Types live in `frontend/src/api/types.ts` (`SyncLog`, `NinjaSyncLog`,
  `AcronisSyncLog`, `SentinelOneSyncLog`: `{ started_at: string; finished_at: string | null; status:
  "running" | "success" | "failed"; error_message: string | null; … }`).
- `frontend/src/sync/SyncContext.tsx`: `SyncProvider` and `useSync()`. Each service is a
  `SyncSlice<T> { lastSync: T | null; syncing: boolean; error: string | null; sync: () => void }`
  built by `useSyncSlice(getStatus, trigger, onSynced)`. `version: number` is bumped after every
  successful sync, and pages refetch on it. `SyncProvider` wraps the authenticated app.
- i18n: `frontend/src/i18n/translations.ts` exports `translations = { en: {...}, it: {...} }` and
  `TranslationKey`. `useLanguage()` (`frontend/src/i18n/LanguageContext.tsx`) gives `{ t, lang }`,
  with placeholders `{name}`. The translator type for pure functions is `Translate`, exported by
  `frontend/src/billing/billingLabels.ts`.
- Styles: one file, `frontend/src/styles.css`. Colours `--positive` / `--negative` are defined for the
  light and dark themes. Classes in use: `.dash-band`, `.dash-band-top`, `.sidebar-sync-link`,
  `.sync-dot`, `.sync-dot-{none|success|failed|running}`, `.spin`, `.error-text`.
- Icons: `frontend/src/components/icons.tsx` (`RefreshIcon`, used with class `spin` while running).
- Frontend tests: Vitest 3, **node environment** (no jsdom), `src/**/*.test.{ts,tsx}`, beside their
  code. Logic that must be tested lives in pure `.ts` modules; components are not rendered in tests.
  Fakes are plain functions written in the test file (see `frontend/src/billing/billingLabels.test.ts`
  for the style: `describe`/`test`/`test.each`, a fake `Translate`). tsconfig `lib` is ES2020
  (no `Object.hasOwn`, no `Array.prototype.at`).
- Untouchable: Microsoft/Entra sign-in — `backend/app/security.py`, `frontend/src/auth/*`, MSAL
  config. Not edited by any block.

## Shared Capabilities
| Capability (what it does) | Owner (path + symbol) | Consumed by |
|---|---|---|
| Latest successful sync instant across the 4 log tables | `backend/app/services/sync_status_service.py: latest_successful_sync_at` — NEW (block 01) | block 02 endpoint |
| Insert a sync log row in a backend test | `backend/tests/db_helpers.py: add_sync_log` — NEW (block 01) | blocks 01, 02 tests |
| The services in run order with their display label | `frontend/src/sync/syncAll.ts: SYNC_SERVICES`, `SyncService`, `labelOf` — NEW (block 03) | blocks 04, 05 |
| Outcome of one sync, and of the whole run (closed types) | `frontend/src/sync/syncAll.ts: SyncOutcome`, `SyncAllResult`, `summarizeSyncAll` — NEW (block 03) | blocks 04, 05 |
| Run one sync, rereading the status after a failure | `frontend/src/sync/syncAll.ts: runServiceSync` — NEW (block 03) | block 04 (`useSyncSlice`) |
| Run the services in sequence, collecting every outcome | `frontend/src/sync/syncAll.ts: runInSequence` — NEW (block 03) | block 05 (`syncAll` in `SyncProvider`) |
| Per-service sync state (lastSync / syncing / error) | `frontend/src/sync/SyncContext.tsx: useSyncSlice` — EXISTS (inventory), extended in block 04 | sidebar, block 05 |
| Sidebar dot state from a log | `frontend/src/components/SyncSidebarSection.tsx: statusDot` — EXISTS (inventory), moved and extended in block 04 | sidebar |
| Translator type for pure functions | `frontend/src/billing/billingLabels.ts: Translate` — EXISTS | block 05 |
| Refetch trigger after a successful sync | `SyncContext` `version` — EXISTS | block 05 |
| Date/time in the user's language | platform `new Date(iso).toLocaleString(lang)` — EXISTS (used inline in `SyncSidebarSection`) | block 05 |

## Design principles
- KISS: no notification library and no generic toast system — one control with its own pop-up, a
  few pure functions.
- DRY: the service list and labels live once in `SYNC_SERVICES`; the "run + reread on failure" logic
  lives once in `runServiceSync`, used by every single sync and by "sync all".
- SRP: `syncAll.ts` decides (order, outcomes, summary); `SyncContext` holds state; components only
  render. The backend service queries; the router only translates to HTTP.
- OCP: a fifth service is one more entry in `SYNC_SERVICES` + its slice; `runInSequence` and
  `summarizeSyncAll` are not edited.
- LSP: no subtypes in this plan — not applicable.
- ISP: `runServiceSync` takes only the two functions it calls (trigger, getStatus), not a whole
  client.
- DIP: the logic in `syncAll.ts` depends on function parameters (the API calls are injected), never
  on `api/*` modules, which is also what makes it testable without MSAL.
- principles 2.1 / 3.2: the existing `useSyncSlice`, `statusDot`, `Translate`, `RefreshIcon`,
  `version` are reused, never rewritten.

## Code rules
- A RED test fails: it does not compile, because what it uses does not exist yet, or it runs and fails. Run it and read the result — do not work it out. A test that passes is not a RED: change its data (a date, an id, an input), never its assertions, run it again, and name it in the answer. Nothing is written to make a RED compile: no stand-in type, no local interface, no cast, no edit of generated code — testing-principles.md 1.1, 2.1
- The plan ends with 0 errors and 0 warnings. Nothing is pre-existing: what is problematic is declared in this mission; any other failure met during the execution — a test, a warning, the environment — is fixed in FIX with Protocol D — principles.md 6.1
- GREEN, EXECUTE and FIX: write the code, build it, run the focused tests, and fix what the compiler, the analyzers and the tests report. Do not simulate them in the reasoning: a red build costs seconds, a long reasoning costs minutes — principles.md 7.1
- Declared pre-existing, NOT to be fixed here: the `status` column is a plain string with literals spread across the `*_sync_service.py` files; the sidebar tooltips format naive-UTC `started_at` as if it were local time.
- A closed set of values is a closed type: TypeScript discriminated unions / string-literal unions, never loose strings or boolean flags — code-principles.md 3.3, 2.1
- No type assertion that silences absence: no `!`, no `as T` to hide `null`/`undefined`; absence is handled — code-principles.md 3.3
- No error is swallowed: every failed sync reaches the user with its message (red pop-up for "sync all", `error-text` for single syncs) — principles.md 4.2, branches/frontend.md 5
- Data travels as it is: the API field is `last_success_at`, the same name in Python and TypeScript; the instant is formatted only in the view — code-principles.md 3.5, branches/frontend.md 2, branches/data.md 10
- Time is an instant in UTC: the new endpoint returns `last_success_at` **with its UTC offset** (an aware datetime), so the browser converts it correctly — branches/data.md 10
- The new endpoint requires an authenticated caller (`Depends(get_current_user)`) — branches/security.md 1
- A published contract changes by addition: the four existing sync endpoints and their responses do not change — branches/api.md 7
- Routers stay thin, logic in services; errors → `HTTPException` — project systemPatterns
- Python: every function typed (mypy strict-clean), SQLAlchemy 2.x `select()` style, `ruff` clean — overlays/python/language.md
- Async stays async: a function that awaits returns a `Promise`; every promise is awaited or explicitly `void`ed exactly once — code-principles.md 4.6
- Every `setTimeout` in a component has its `clearTimeout` in the effect's cleanup — overlays/typescript/react.md (`@eslint-react/web-api-no-leaked-timeout`)
- API data lives in the data layer (`SyncContext`); interface state (the pop-up open/closed) lives in the component that owns it — branches/frontend.md 4
- A value with a meaning is a named constant (`SUCCESS_NOTICE_MS = 5000`) — code-principles.md 3.6, testing-principles.md 5.2
- A test proves one behaviour, its name states it, its fakes are plain functions defined once per test file; no test imports `api/client.ts` at runtime — testing-principles.md 1.3, 1.4, 4.2, 5.1
- Python test names: `test_<subject>_<scenario>_<expected>`; tests beside the existing ones in `backend/tests/` — overlays/python/testing.md §1-2
- Each layer's tests run at its level: the backend query on the real SQLite engine (`db_session`), the endpoint through `TestClient` on the real engine, the frontend logic as unit tests with fake functions — testing-principles.md §3

## Commands
Every command runs from the repository root; one that needs another folder runs in a subshell — `(cd web && npm test)` — so the next one still starts from the root.
- Backend gate: `(cd backend && uv run ruff check . && uv run mypy .)`
- Frontend gate: `(cd frontend && npm run check)`
- ast-grep gate: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'`
- Fast tests: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)`
- No criterion of this plan needs a running service: the visual check of the header, the pop-ups and the sidebar is done by the user in the browser before `/dev:j-close` (sign-in is Microsoft Entra, which an agent cannot complete).
</mission>

<block id="01-latest-successful-sync-query">
## TDDAB-1: Add the latest successful sync query across all services

<intro>
Delivers the capability "latest successful sync instant across the 4 log tables". The inventory found
nothing that does it: the four `*_status` endpoints read only the latest log by `started_at`, with no
status filter. So it is written here, once.

New file `backend/app/services/sync_status_service.py`. New test file
`backend/tests/test_sync_status_service.py`, which uses the `db_session` fixture of
`backend/tests/conftest.py` (real in-memory SQLite).
Rows are created directly with the models from `app.models` (`SyncLog`, `NinjaSyncLog`,
`AcronisSyncLog`, `SentinelOneSyncLog`). Only `started_at`, `finished_at` and `status` matter; the
other columns have defaults. Add one shared helper to the existing `backend/tests/db_helpers.py`
(today it holds only `reloaded`): `add_sync_log(db_session, model, status, finished_at) -> None`, which
adds and commits one log row. Every test of this block and of block 02 uses it (testing-principles 5.1). Use
fixed naive datetimes as named constants (`EARLIER`, `LATER`, `LATEST`), never `utc_now()`.
No dependency on other blocks.
Focused run: `(cd backend && uv run pytest -x tests/test_sync_status_service.py::<test>)`.
</intro>

<red>
- test: test_latest_successful_sync_at_no_logs_returns_none — with empty tables the function returns `None` — fails now: `app.services.sync_status_service` does not exist
- test: test_latest_successful_sync_at_only_failed_or_running_returns_none — logs with status "failed" and "running" (with `finished_at` set on the failed one) → `None` — fails now: the module does not exist
- test: test_latest_successful_sync_at_one_success_returns_its_finished_at_as_utc — one `NinjaSyncLog` "success" finished at `EARLIER` → returns `EARLIER` with `tzinfo=UTC` (aware, equal to `EARLIER.replace(tzinfo=UTC)`) — fails now: the module does not exist
- test: test_latest_successful_sync_at_picks_most_recent_success_across_tables — successes in `SyncLog` (`EARLIER`), `AcronisSyncLog` (`LATEST`), `SentinelOneSyncLog` (`LATER`) → returns `LATEST` (UTC) — fails now: the module does not exist
- test: test_latest_successful_sync_at_ignores_newer_failure — `SyncLog` "success" at `EARLIER` and a `NinjaSyncLog` "failed" with `finished_at=LATEST` → returns `EARLIER` (UTC) — fails now: the module does not exist
- test: test_latest_successful_sync_at_newer_failure_in_same_table_keeps_older_success — `AcronisSyncLog` "success" at `EARLIER`, then an `AcronisSyncLog` "failed" at `LATER` → returns `EARLIER` (UTC) — fails now: the module does not exist
</red>

### Implementation
```python
# backend/app/services/sync_status_service.py
from datetime import UTC, datetime
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.models import AcronisSyncLog, NinjaSyncLog, SentinelOneSyncLog, SyncLog

_SYNC_LOG_MODELS = (SyncLog, NinjaSyncLog, AcronisSyncLog, SentinelOneSyncLog)
_SUCCESS = "success"

def latest_successful_sync_at(db: Session) -> datetime | None: ...
# for each model: db.scalar(select(func.max(model.finished_at)).where(model.status == _SUCCESS));
# keep the non-None values; none → None; else max(...).replace(tzinfo=UTC)
# (the stored value is naive UTC — app/timeutil.py — so attaching UTC is exact, not a conversion).
```
Docstring of the function: one line saying it returns an aware UTC instant, or None when no service
has ever synced successfully.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `latest_successful_sync_at` returns the most recent successful `finished_at` across the four log tables as an aware UTC datetime, or `None`
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync_status_service.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="02-last-success-endpoint">
## TDDAB-2: Expose the latest successful sync at GET /api/sync/last-success

<intro>
Exposes `latest_successful_sync_at` (block 01, `backend/app/services/sync_status_service.py`) over
HTTP. Depends on 01.
Files:
- `backend/app/schemas.py`: add `LastSuccessfulSyncResponse(BaseModel)` with
  `last_success_at: datetime | None`.
- `backend/app/routers/sync.py` (today: `router = APIRouter(prefix="/api/sync", tags=["sync"])` with
  `POST ""` → `trigger_sync` and `GET "/status"` → `sync_status`): add `GET "/last-success"`. The
  router is already included in `app/main.py`; nothing to wire.
- Tests in a new file `backend/tests/test_sync_last_success_api.py`, using the `client`,
  `auth_headers` and `db_session` fixtures. Rows are inserted with `add_sync_log` from
  `backend/tests/db_helpers.py` (added by block 01).
Focused run: `(cd backend && uv run pytest -x tests/test_sync_last_success_api.py::<test>)`.
</intro>

<red>
- test: test_last_success_without_auth_is_rejected — `GET /api/sync/last-success` with no Authorization header → status 401 or 403 — fails now: the route does not exist (404)
- test: test_last_success_no_successful_sync_returns_null — authenticated, only a failed `SyncLog` → 200 and body `{"last_success_at": null}` — fails now: the route does not exist (404)
- test: test_last_success_returns_latest_success_with_utc_offset — authenticated, `SyncLog` success at `EARLIER` and `SentinelOneSyncLog` success at `LATER` → 200. `datetime.fromisoformat(body["last_success_at"])` equals `LATER.replace(tzinfo=UTC)`, and its `utcoffset()` is `timedelta(0)` (the string carries the offset) — fails now: the route does not exist (404)
</red>

### Implementation
```python
# backend/app/schemas.py
class LastSuccessfulSyncResponse(BaseModel):
    last_success_at: datetime | None

# backend/app/routers/sync.py
@router.get("/last-success", response_model=LastSuccessfulSyncResponse)
def last_successful_sync(
    db: Session = Depends(get_db),
    _user: dict[str, str] = Depends(get_current_user),
) -> LastSuccessfulSyncResponse: ...
# return LastSuccessfulSyncResponse(last_success_at=latest_successful_sync_at(db))
```
Trap: Pydantic serializes an aware datetime with its offset (`+00:00` or `Z`); a naive one would carry
none. Block 01 already returns it aware, so do not strip `tzinfo`.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `GET /api/sync/last-success` requires authentication and answers `{"last_success_at": <ISO with UTC offset> | null}`
- [ ] The existing `POST /api/sync` and `GET /api/sync/status` are unchanged (their tests in `backend/tests/test_sync.py` still pass)
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync_last_success_api.py)` && `(cd backend && uv run pytest -x tests/test_sync_status_service.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="03-sync-outcome-logic">
## TDDAB-3: Add the sync outcome logic — run one, run all in sequence, summarize

<intro>
Delivers, in the new pure module `frontend/src/sync/syncAll.ts`, the frontend capabilities the
inventory found missing (lsai `search "syncAll"` → 0 symbols; `search "Toast"` → 0 symbols): the
closed outcome types, the service list, running one sync with a reread of the status on failure,
running all in sequence without stopping, and the summary of a run.
The module imports NO runtime code from `src/api/*` (MSAL, see mission). It receives the API calls as
function parameters. `import type` from `../api/types` is not needed either: everything is generic.
Test file: `frontend/src/sync/syncAll.test.ts`, with fakes as plain async functions defined once at
the top of the file. A fake trigger that resolves a log; a fake trigger that rejects with
`new Error("boom")`; a fake getStatus that resolves a log or rejects. A recorder array to observe the
call order. Logs in tests are minimal objects like `{ status: "failed" as const }`.
No dependency on other blocks (backend blocks are independent of this one).
Focused run: `(cd frontend && npx vitest run --bail=1 src/sync/syncAll.test.ts -t "<test>")`.
</intro>

<red>
- test: SYNC_SERVICES lists ion, ninjaone, acronis, sentinelone in this order with labels "ION", "NinjaOne", "Acronis", "SentinelOne" — fails now: `src/sync/syncAll.ts` does not exist
- test: labelOf returns the SYNC_SERVICES label of each service — fails now: the module does not exist
- test: runServiceSync on success resolves `{ outcome: { ok: true }, log: <the trigger's log> }` and does not call getStatus — fails now: the module does not exist
- test: runServiceSync when the trigger rejects with an Error resolves `{ outcome: { ok: false, error: "boom" }, log: <the log getStatus returns> }` — the failed log reread from the status — fails now: the module does not exist
- test: runServiceSync when the trigger rejects with a non-Error value uses the fallback message as the error — fails now: the module does not exist
- test: runServiceSync when both the trigger and getStatus reject resolves `{ outcome: { ok: false, error: "boom" }, log: null }` and does not reject — fails now: the module does not exist
- test: runInSequence calls the runners in SYNC_SERVICES order, each one only after the previous has resolved (a recorder logs "start:x"/"end:x" and the record is strictly start/end paired in order) — fails now: the module does not exist
- test: runInSequence keeps going after a failed outcome and returns every service's outcome — fails now: the module does not exist
- test: summarizeSyncAll with every outcome ok returns `{ kind: "success" }` — fails now: the module does not exist
- test: summarizeSyncAll with failures returns `{ kind: "failed", failures }` listing only the failed services, in SYNC_SERVICES order, each `{ service, label, error }` — fails now: the module does not exist
</red>

### Implementation
```ts
// frontend/src/sync/syncAll.ts
export type SyncService = "ion" | "ninjaone" | "acronis" | "sentinelone";
export const SYNC_SERVICES: readonly { readonly key: SyncService; readonly label: string }[];
// order: ion "ION", ninjaone "NinjaOne", acronis "Acronis", sentinelone "SentinelOne"
export function labelOf(service: SyncService): string;
// the label of the SYNC_SERVICES entry with that key; the list is complete over SyncService, so absence is a programming error → throw with the key

export type SyncOutcome = { readonly ok: true } | { readonly ok: false; readonly error: string };
export type SyncOutcomes = Readonly<Record<SyncService, SyncOutcome>>;

export interface SyncFailure { readonly service: SyncService; readonly label: string; readonly error: string }
export type SyncAllResult = { readonly kind: "success" } | { readonly kind: "failed"; readonly failures: readonly SyncFailure[] };

export interface ServiceSyncResult<T> { readonly outcome: SyncOutcome; readonly log: T | null }

export async function runServiceSync<T>(
  trigger: () => Promise<T>,
  getStatus: () => Promise<T>,
  fallbackError: string,
): Promise<ServiceSyncResult<T>>;
// try trigger → { ok: true }, log. catch err → error = err instanceof Error ? err.message : fallbackError;
// log = await getStatus() inside its own try, null on rejection. Never rejects.
// log null means "nothing new to show": the caller keeps its current lastSync.

export async function runInSequence(
  runners: Readonly<Record<SyncService, () => Promise<SyncOutcome>>>,
): Promise<SyncOutcomes>;
// for (const { key } of SYNC_SERVICES) outcomes[key] = await runners[key](); — sequential on purpose (SQLite, see mission)

export function summarizeSyncAll(outcomes: SyncOutcomes): SyncAllResult;
// failures = SYNC_SERVICES filtered by !outcomes[key].ok, mapped to { service, label, error }; empty → success
```
Build `outcomes` in `runInSequence` without a cast: e.g. collect into a `Partial<Record<…>>` and
check completeness, or build the object field by field. No `as SyncOutcomes`.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `src/sync/syncAll.ts` exports `SyncService`, `SYNC_SERVICES`, `labelOf`, `SyncOutcome`, `SyncOutcomes`, `SyncFailure`, `SyncAllResult`, `ServiceSyncResult`, `runServiceSync`, `runInSequence`, `summarizeSyncAll`, and imports nothing from `src/api/*`
- [ ] Gate: `(cd frontend && npm run check)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="04-sidebar-failed-red">
## TDDAB-4: Show a failed service in red in the sidebar right after the failure

<intro>
Requirement 4 of the mission. Two existing pieces (inventory: reuse) are extended. They are not
rewritten.

1. `frontend/src/sync/SyncContext.tsx`, `useSyncSlice` (today: `runSync` calls `trigger()`, sets
   `lastSync` on success and calls `onSynced()`; on error it only sets `error`, so `lastSync` keeps
   the previous log and the dot keeps its old colour). It now uses `runServiceSync` from
   `frontend/src/sync/syncAll.ts` (block 03). On a failure the slice therefore receives the failed log
   reread from `/status` and `lastSync.status` becomes `"failed"` at once. The slice also exposes
   `run(): Promise<SyncOutcome>` (used by block 05); `sync()` stays and calls `run()` with `void`.
2. `frontend/src/components/SyncSidebarSection.tsx` (today: a private `statusDot(lastSync)` returning
   `"none" | "success" | "failed" | "running"`, and `SyncItem` rendering the dot class
   `sync-dot-${syncing ? "running" : statusDot(lastSync)}`; labels hardcoded "ION", "NinjaOne",
   "Acronis", "SentinelOne"). `statusDot` moves to a new pure module
   `frontend/src/components/syncItemStatus.ts` as `syncItemStatus(lastSync, syncing)`, folding in
   the `syncing` override. `SyncItem` uses it for the dot AND adds the class
   `sidebar-sync-link-failed` on the button when the status is `"failed"`. Labels come from
   `labelOf(key)` (block 03, `frontend/src/sync/syncAll.ts`).
3. `frontend/src/styles.css`: `.sidebar-sync-link-failed` colours the item's text and icon with
   `var(--negative)` (both themes already define it). The dot already turns red through
   `.sync-dot-failed`.
Test file: `frontend/src/components/syncItemStatus.test.ts`.
Depends on 03.
Focused run: `(cd frontend && npx vitest run --bail=1 src/components/syncItemStatus.test.ts -t "<test>")`.
</intro>

<red>
- test: syncItemStatus while syncing is "running" whatever the last log (null, success, failed) — fails now: `src/components/syncItemStatus.ts` does not exist
- test: syncItemStatus with no log and not syncing is "none" — fails now: the module does not exist
- test: syncItemStatus maps a log's status success → "success", failed → "failed", running → "running" when not syncing — fails now: the module does not exist
</red>

### Implementation
```ts
// frontend/src/components/syncItemStatus.ts
export type SyncItemStatus = "none" | "success" | "failed" | "running";
export function syncItemStatus(lastSync: { readonly status: string } | null, syncing: boolean): SyncItemStatus;
// the body of today's statusDot, with `if (syncing) return "running"` first

// frontend/src/sync/SyncContext.tsx — SyncSlice<T> gains:
//   run: () => Promise<SyncOutcome>;
// useSyncSlice: run = useCallback(async () => {
//   setSyncing(true); setError(null);
//   const { outcome, log } = await runServiceSync(trigger, getStatus, t("sync.failed"));
//   if (log !== null) setLastSync(log);
//   if (outcome.ok) onSynced(); else setError(outcome.error);
//   setSyncing(false); return outcome;
// }, [t]);   sync = () => { void run(); }
// (runServiceSync never rejects, so no try/finally is needed; the existing `react-hooks/exhaustive-deps` disable comment stays on the same useCallback)

// frontend/src/components/SyncSidebarSection.tsx
// SyncItem: const status = syncItemStatus(lastSync, syncing);
//   className={`sidebar-sync-link sidebar-sync-link-${...}`} → base classes + (status === "failed" ? " sidebar-sync-link-failed" : "")
//   dot: `sync-dot sync-dot-${status}`; delete the local statusDot
// labels: labelOf("ion"), labelOf("ninjaone"), … from frontend/src/sync/syncAll.ts (block 03) replace the hardcoded strings
```

The sidebar's `error-text` line below the section stays as it is (requirement 5: single syncs behave
as today).

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `useSyncSlice` in `frontend/src/sync/SyncContext.tsx` runs every sync through `runServiceSync` (block 03, whose tests prove the reread of the failed log), sets `lastSync` from its `log` when not null, and `SyncItem` adds `sidebar-sync-link-failed` when `syncItemStatus` is "failed" — checked by reading the code (components are not rendered under Vitest's node environment)
- [ ] `statusDot` no longer exists in `SyncSidebarSection.tsx`; `syncItemStatus` is the only implementation
- [ ] Gate: `(cd frontend && npm run check)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="05-sync-all-control">
## TDDAB-5: Add the Sync-all button with latest sync time and result pop-ups to the dashboard header

<intro>
Requirements 1, 2, 3 and 6 of the mission. Depends on 02 (endpoint), 03 (`runInSequence`,
`summarizeSyncAll`, `SyncAllResult`, `labelOf`), 04 (`SyncSlice.run`).

State of the files this block starts from:
- `SyncContext.tsx` after block 04: four slices (`ion`, `ninjaone`, `acronis`, `sentinelone`), each
  with `run(): Promise<SyncOutcome>`; `version` bumped on every success.
- `DashboardPage.tsx`: `header.dash-band` > `div.dash-band-inner` > `div.dash-band-top` holds
  `span.dash-mark` "BillingReport" and the search `label.dash-search-label`.

Files:
1. `frontend/src/api/types.ts`: `export interface LastSuccessfulSync { last_success_at: string | null }`.
   `frontend/src/api/sync.ts`: `export function getLastSuccessfulSync(): Promise<LastSuccessfulSync>`
   → `apiFetch("/api/sync/last-success")`.
2. `frontend/src/sync/SyncContext.tsx`: `SyncContextValue` gains `syncAll(): Promise<SyncAllResult>`,
   `syncingAll: boolean`, `lastSuccess: LastSuccessState` (the type from `syncAllView.ts`, below).
   - `lastSuccess`: starts `{ kind: "loading" }`; fetched with `getLastSuccessfulSync()` on mount and
     every time `version` changes → `{ kind: "loaded", at: body.last_success_at }`; a rejected fetch →
     `{ kind: "unavailable" }` (the failure is shown on the line, never swallowed — principles 4.2).
     `version` already bumps on every success; a run where everything failed does not change it, which
     is correct because the latest success did not change either.
   - `syncAll`: `setSyncingAll(true)` → `runInSequence({ ion: ion.run, ninjaone: ninjaone.run, … })`
     → `summarizeSyncAll` → `setSyncingAll(false)` → return the result. Each `run` already updates its
     slice, so the sidebar shows progress per service.
3. New pure module `frontend/src/sync/syncAllView.ts` (tested): it turns a `SyncAllResult` into what
   the pop-up shows, and a `LastSuccessState` into the text of the line below the button, using the
   `Translate` type from `frontend/src/billing/billingLabels.ts` (reuse).
4. New component `frontend/src/components/SyncAllControl.tsx`, mounted in `DashboardPage.tsx` inside
   `div.dash-band-top` after the search label. It holds:
   - a button with `RefreshIcon` (class `spin` while `syncingAll`), text `t("syncAll.button")`,
     `disabled={syncingAll}`, `aria-busy={syncingAll}`;
   - below it, a small line: `lastSuccessText(lastSuccess, lang, t)`;
   - the pop-up: state `notice: SyncAllNotice | null` in the component. Set from `syncAll()`'s result
     with `noticeOf(result, t)`. Rendered absolutely positioned under the button (`role="status"` for
     green, `role="alert"` for red), with a close button "×" (`aria-label={t("syncAll.close")}`) on the
     red one. A `useEffect` on `notice` starts `setTimeout(() => setNotice(null), notice.autoCloseMs)`
     when `autoCloseMs !== null`, with `clearTimeout` in the cleanup. Starting a new run clears the
     previous notice.
5. `frontend/src/styles.css`: `.sync-all` (wrapper, `position: relative`), `.sync-all-button`,
   `.sync-all-last`, `.sync-all-notice`, `.sync-all-notice-success` (border/background from
   `var(--positive)`), `.sync-all-notice-error` (from `var(--negative)`), and `.sync-all-notice-close`.
   Follow the existing `.dash-band-*` look (read the neighbouring rules first). In the responsive
   block of `.dash-band-top` (around line 1127), keep the control usable on a narrow screen.
6. `frontend/src/i18n/translations.ts`, in BOTH `en` and `it`:
   - `syncAll.button`: "Sync all" / "Sincronizza tutto"
   - `syncAll.syncing`: "Syncing…" / "Sincronizzazione…" (button text while running)
   - `syncAll.lastSuccess`: "Last successful sync: {date}" / "Ultima sincronizzazione riuscita: {date}"
   - `syncAll.never`: "No successful sync yet" / "Nessuna sincronizzazione riuscita"
   - `syncAll.lastSuccessUnavailable`: "Last sync time unavailable" / "Ora dell'ultima sincronizzazione non disponibile"
   - `syncAll.success`: "All services synced successfully" / "Tutti i servizi sincronizzati correttamente"
   - `syncAll.failed`: "Some services failed to sync" / "Alcuni servizi non si sono sincronizzati"
   - `syncAll.failureLine`: "{service}: {error}" / "{service}: {error}"
   - `syncAll.close`: "Close" / "Chiudi"
Test file: `frontend/src/sync/syncAllView.test.ts`, with a fake `Translate` like the one in
`frontend/src/billing/billingLabels.test.ts` (it returns the key, plus its vars joined).
Focused run: `(cd frontend && npx vitest run --bail=1 src/sync/syncAllView.test.ts -t "<test>")`.
</intro>

<red>
- test: noticeOf a success result is tone "success", title t("syncAll.success"), no lines, autoCloseMs SUCCESS_NOTICE_MS (5000) — fails now: `src/sync/syncAllView.ts` does not exist
- test: noticeOf a failed result is tone "error", title t("syncAll.failed"), autoCloseMs null (stays until closed) — fails now: the module does not exist
- test: noticeOf a failed result has one line per failure, in the failures' order, each t("syncAll.failureLine", { service: label, error }) — fails now: the module does not exist
- test: LastSuccessfulSync carries last_success_at as string | null, and getLastSuccessfulSync returns Promise<LastSuccessfulSync> — type expectations in `frontend/src/api/types.test.ts` (type-only imports, as that file already does) — fails now: neither `LastSuccessfulSync` nor `getLastSuccessfulSync` exists (red in `npm run check`)
- test: lastSuccessText of { kind: "loaded", at: null } is t("syncAll.never") — fails now: the module does not exist
- test: lastSuccessText of { kind: "loaded", at: "2026-12-21T09:30:00+00:00" } is t("syncAll.lastSuccess", { date }) with date = new Date(at).toLocaleString(lang) computed in the test with the same lang ("it") — fails now: the module does not exist
- test: lastSuccessText of { kind: "unavailable" } is t("syncAll.lastSuccessUnavailable"), and of { kind: "loading" } is the empty string — fails now: the module does not exist
- test: every syncAll.* key exists in both the en and it translations with a non-empty text — in `frontend/src/sync/syncAllView.test.ts`, over the list of the nine keys — fails now: the keys do not exist
</red>

### Implementation
```ts
// frontend/src/sync/syncAllView.ts
import type { Translate } from "../billing/billingLabels";
import type { Lang } from "../i18n/translations";
export type LastSuccessState =
  | { readonly kind: "loading" }
  | { readonly kind: "loaded"; readonly at: string | null }
  | { readonly kind: "unavailable" };
export function lastSuccessText(state: LastSuccessState, lang: Lang, t: Translate): string;
// exhaustive switch on kind: loading → ""; loaded null → t("syncAll.never"); loaded at → t("syncAll.lastSuccess", { date: new Date(at).toLocaleString(lang) }); unavailable → t("syncAll.lastSuccessUnavailable")
import type { SyncAllResult } from "./syncAll";
export const SUCCESS_NOTICE_MS = 5000;
export type SyncAllNoticeTone = "success" | "error";
export interface SyncAllNotice {
  readonly tone: SyncAllNoticeTone;
  readonly title: string;
  readonly lines: readonly string[];
  readonly autoCloseMs: number | null;
}
export function noticeOf(result: SyncAllResult, t: Translate): SyncAllNotice;
// switch on result.kind (exhaustive): success → { "success", t("syncAll.success"), [], SUCCESS_NOTICE_MS }
// failed → { "error", t("syncAll.failed"), failures.map(f => t("syncAll.failureLine", { service: f.label, error: f.error })), null }

// frontend/src/components/SyncAllControl.tsx
export function SyncAllControl(): ReactElement;   // ReactElement from "react", as frontend/src/components/AppVersion.tsx does
// const { syncAll, syncingAll, lastSuccess } = useSync(); const { t, lang } = useLanguage();
// const [notice, setNotice] = useState<SyncAllNotice | null>(null);
// onClick: setNotice(null); void syncAll().then(r => setNotice(noticeOf(r, t)));
// useEffect([notice]): if (notice?.autoCloseMs == null) return; const id = setTimeout(() => setNotice(null), notice.autoCloseMs); return () => clearTimeout(id);
```
Trap: `useLanguage().t` has a wider signature than `Translate` (it accepts any string). It is
assignable to `Translate`, so pass it directly, with no cast.
Trap: `syncAll` comes from the context value, recreated when its slices change. Wrap it in
`useCallback` over the four `run`s so the memoized context value stays stable.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] The dashboard header shows the "Sincronizza tutto" button, with the latest successful sync time (or "never") below it
- [ ] `syncAll` runs the four services in sequence, never stops at a failure, and resolves a `SyncAllResult`; the green notice closes after `SUCCESS_NOTICE_MS`, the red one only with its × button
- [ ] No `setTimeout` without its `clearTimeout`; no type assertion added
- [ ] Gate: `(cd frontend && npm run check)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

## Execution Order
01-latest-successful-sync-query → no dependencies
02-last-success-endpoint        → depends on 01
03-sync-outcome-logic           → no dependencies
04-sidebar-failed-red           → depends on 03
05-sync-all-control             → depends on 02, 03, 04
