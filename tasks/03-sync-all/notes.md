# Feature: 03-sync-all

## Requirements
<!-- LISTEN: what the user says -->
Origine: ui-ticket #4 (home, `header.dash-band`, Giacomo):
"In questa parte mi piacerebbe avere un pulsante per sincronizzare automaticamente tutti i servizi,
magari con sotto anche la data dell'ultima syn effettuata"

Dall'utente (2026-12-21):
- È una feature nuova.
- Nell'header della dashboard, un pulsante che sincronizza tutti i servizi (ION, Acronis, NinjaOne, SentinelOne).
- Sotto il pulsante: la data/ora dell'ultima sync, la più recente tra i servizi.
- Se un servizio fallisce, gli altri proseguono.
- Il servizio fallito va mostrato in rosso nella sidebar a sinistra, dove sono elencati i servizi.
- All'utente finale va mostrata una notifica.
- La notifica di errore è un pop-up rosso vicino al pulsante di sync.
- Se la sync va a buon fine, una notifica verde informa l'utente che la sync è riuscita.

### Requisiti confermati (BRAINSTORM 2026-12-21)
1. Nell'header della dashboard (`header.dash-band`) c'è un pulsante "Sincronizza tutto" che lancia le sync di ION, NinjaOne, Acronis e SentinelOne.
2. Le sync sono indipendenti: se un servizio fallisce, gli altri vanno comunque fino in fondo.
3. Durante la sync il pulsante è disabilitato e mostra lo spinner. Nella sidebar ogni servizio mostra il suo stato "in corso", come già succede oggi.
4. Sotto il pulsante compare la data/ora della sync riuscita più recente tra i 4 servizi, oppure "mai" se non ce n'è nessuna. Si aggiorna al termine di ogni sync.
5. Se almeno un servizio fallisce, compare un pop-up rosso vicino al pulsante. Elenca i servizi falliti con il loro messaggio d'errore e resta finché l'utente non lo chiude con una X. Il pop-up verde in questo caso non compare.
6. Se tutti i servizi riescono, compare un pop-up verde vicino al pulsante che conferma la sync riuscita, e sparisce da solo dopo qualche secondo.
7. Nella sidebar, la voce del servizio fallito (nome e icona, oltre al pallino che c'è già) diventa rossa. Resta rossa finché la sync successiva di quel servizio non va a buon fine. Vale per tutte le sync, sia "Sincronizza tutto" sia la sync singola.
8. I pop-up compaiono solo con "Sincronizza tutto". Le sync singole lanciate dalla sidebar restano come oggi.
9. I testi sono tradotti in italiano e in inglese (i18n già presente).

## Analysis
<!-- ANALYZE -->
Code navigation: lsai is Ready for TypeScript (verified by a search for `useSyncSlice`, which found
`frontend/src/sync/SyncContext.tsx:27`). The Python plugin is NOT INSTALLED (`lsai_server`), so the
backend was searched with grep. That fallback is declared and the backend results are LOW-CONFIDENCE.

**What it touches**
- `frontend/src/sync/SyncContext.tsx`: `useSyncSlice<T>(getStatus, trigger, onSynced)` holds, for each
  service, `lastSync`, `syncing` and `error`, with `sync(): void` fire-and-forget. `runSync` catches the
  error and sets `error`, but it does NOT update `lastSync`, because on failure the backend answers 502
  and returns no log. `SyncProvider` composes the 4 slices plus `version` (bumped on every success).
- `frontend/src/components/SyncSidebarSection.tsx`: `statusDot(lastSync)` turns into the dot
  `none|success|failed|running`. The dot is red only when `lastSync.status === "failed"`, which
  happens only after a reload. Right after a failure in the current session, the dot keeps the
  previous status and only the text `error-text` appears below. **Today that is a defect against
  requirement 7.**
- `frontend/src/pages/DashboardPage.tsx`: `header.dash-band` > `.dash-band-inner` > `.dash-band-top`
  (mark + search) and `.dash-band-heading`. The button goes there. The page refetches its data when
  `version` changes.
- `frontend/src/styles.css`: `.dash-band*`, `.sidebar-sync-link`, `.sync-dot-failed`
  (`var(--negative)`), `--positive` and `--negative` in both themes.
- `frontend/src/i18n/translations.ts`: `sync.*` keys in en and it.
- Backend (grep): `GET /api/<vendor>/sync/status` and `GET /api/sync/status` return ONLY the latest
  log by `started_at`, whatever its status. No endpoint returns the latest SUCCESSFUL sync. The
  frontend cannot derive it: if a service's latest attempt failed, its earlier success is not visible.
  **Requirement 4 needs the backend.**
  Tables: `SyncLog`, `NinjaSyncLog`, `AcronisSyncLog`, `SentinelOneSyncLog`, each with
  `started_at`, `finished_at` and `status`.
- Concurrency: SQLite without `timeout` in `connect_args` (`app/database.py`). `sync_all` (ION) keeps
  its write transaction open while it calls the provider (`get_license_lines` after a `flush`). Four
  syncs in parallel risk `database is locked` → **sequential execution**.
- Frontend tests: Vitest in a `node` environment, `src/**/*.test.{ts,tsx}`, no jsdom → testable logic
  goes in pure functions (`.ts`); components are verified in the browser.
- Backend tests: `backend/tests/test_*.py` flat, `client`, `auth_headers` and `db_session` from
  `conftest.py`.

**Mindsets that apply**
- principles 2.1-2.3 (reuse `useSyncSlice`), 4.2 (no error swallowed: the red pop-up lists each
  error), 3.7 (a field only if it has a real use).
- code-principles 1.1 KISS (no notification library: a single component), 4.2 (a function does one
  thing), 4.6 (async all the way up: `runSync` returns its outcome), 3.3 (closed types for the outcome).
- testing-principles 3.1/7.4 (outcome logic → unit test on a pure function; endpoint → API test with
  a real DB, as `test_sync.py` does).
- branches/frontend 4 (API data lives in `SyncContext`; the pop-up's open/closed state lives in the
  component), 5 (every failure reaches the user).
- branches/api 7 (contract changed by addition: a new endpoint), security 1 (`get_current_user` on the
  new endpoint).
- branches/data 10 (UTC instant, formatted only in the view).
- overlay typescript/react: `setTimeout` with `clearTimeout` in the effect's cleanup (no leaked
  timeout).
- Project choice: hand-written API clients (`src/api/*`, not generated) — systemPatterns.

## Inventory — capabilities and where they already live
<!-- INVENTORY -->
| # | Capability (what it does) | In the project | Outside | Decision |
|---|---|---|---|---|
| 1 | Run one service's sync and keep its state (in progress / last log / error) | `useSyncSlice` in `frontend/src/sync/SyncContext.tsx` | — | **extend**: `runSync` returns the outcome (`ok` / error message) and, on failure, rereads `getStatus()` so that `lastSync` becomes the failed log |
| 2 | Run all the services one after another, collecting each outcome without stopping | lsai `search "syncAll"` → `0 symbols` (frontend). Backend `sync_all` (`app/services/sync_service.py:56`) is ONLY the ION sync, not all services | — | **write** `syncAll()` in `SyncProvider`, which uses the slices of 1 |
| 3 | Turn the 4 outcomes into the result to show (all OK / list of failed services with their errors) | nothing (lsai `search "Toast"` → `0 symbols`) | — | **write** a pure function in `frontend/src/sync/`, unit-tested |
| 4 | Latest successful sync time across all services | grep (LOW-CONFIDENCE): the 4 `*_status` endpoints `order_by(started_at.desc()).first()` with no status filter; no query on `status == "success"` in `backend/app` | — | **write** a backend service function plus the endpoint `GET /api/sync/last-success`, with its client in `frontend/src/api/sync.ts` |
| 5 | Reread that time after every sync | `version` in `SyncContext` (bumped on every success) | — | **reuse** `version` as the trigger for the refetch |
| 6 | Format a UTC date/time in the user's language | `new Date(x).toLocaleString(lang)` inline in `SyncSidebarSection` and `CustomerDetailPage`. lsai `search "formatDate"` → `0 symbols` | `Intl` (platform) | **reuse** the same platform call (no helper exists; it is a single call) |
| 7 | Decide whether a service is "failed" for the sidebar | `statusDot(lastSync)` in `SyncSidebarSection.tsx` | — | **reuse**: with 1 updating `lastSync` on failure, the `"failed"` state comes from there. Extend the CSS so it colours the whole item, not just the dot |
| 8 | Pop-up / notification near an element, which closes itself or with an X | nothing (lsai `search "Toast"` → `0 symbols`; grep `toast\|notif` in `src` → empty) | no library among the dependencies (`react`, `react-dom`, `react-router-dom`, `msal`) | **write** one small component; no new dependency for 2 pop-ups (KISS, 6.4) |
| 9 | Sync icon with spinner | `RefreshIcon` (`components/icons.tsx:140`) + class `spin` | — | **reuse** |
| 10 | it/en texts | `translations.ts` + `useLanguage().t` | — | **extend** with new keys |
| 11 | Colours for success and error | `--positive` / `--negative` in `styles.css` (light and dark) | — | **reuse** |

## Code Organization
<!-- PROPOSE -->
1. **What is shared**
   - The outcome of a single service's sync (`SyncOutcome`): produced by `useSyncSlice` and used by
     `syncAll` (and, through `lastSync`, by the sidebar).
   - The service names (`SYNC_SERVICES`: key → label "ION", "NinjaOne", "Acronis", "SentinelOne"),
     used by the red pop-up and by the sidebar, which today hardcodes them.
   - The latest successful sync time: one backend endpoint, read by `SyncContext`.
2. **Who owns what**
   - `backend/app/services/sync_status_service.py` (new): `latest_successful_sync_at(db) -> datetime | None`,
     the max of `finished_at` with `status == "success"` across `SyncLog`, `NinjaSyncLog`,
     `AcronisSyncLog` and `SentinelOneSyncLog`.
   - `backend/app/routers/sync.py`: `GET /api/sync/last-success` → `LastSuccessfulSyncResponse
     {last_success_at: datetime | None}` (`app/schemas.py`), with `get_current_user`.
   - `frontend/src/api/sync.ts` + `types.ts`: `getLastSuccessfulSync()` and `LastSuccessfulSync`.
   - `frontend/src/sync/syncAll.ts` (new): the types `SyncService`, `SyncOutcome` and `SyncAllResult`,
     `SYNC_SERVICES`, and the pure function `summarizeSyncAll(outcomes) -> SyncAllResult`, with
     `syncAll.test.ts`.
   - `frontend/src/sync/SyncContext.tsx`: the slice exposes `run(): Promise<SyncOutcome>` (`sync()`
     stays for the sidebar). The provider adds `syncAll(): Promise<SyncAllResult>` (sequential: ION →
     NinjaOne → Acronis → SentinelOne, without stopping), `syncingAll: boolean` and
     `lastSuccessAt: string | null` (reread when `version` changes and after `syncAll`).
   - `frontend/src/components/SyncAllControl.tsx` (new): the button with spinner, the date below it,
     and the green or red pop-up anchored to the button. Mounted in `DashboardPage` in
     `.dash-band-top`.
   - `frontend/src/components/SyncSidebarSection.tsx`: the class `sidebar-sync-link-failed` on the
     item when the dot is `failed`; labels taken from `SYNC_SERVICES`.
   - `styles.css`: the pop-ups (`--positive` / `--negative`) and the red item in the sidebar.
     `translations.ts`: new en and it keys.
3. **Contracts and injection**
   - `SyncContextValue` grows by addition (`syncAll`, `syncingAll`, `lastSuccessAt`; the slice adds
     `run`). Consumers depend on `useSync()`, and `SyncProvider` injects it as it does today.
   - HTTP: a new endpoint (api 7: a contract extended by addition). The 4 existing sync endpoints do
     not change.
   - `SyncAllControl` depends only on `useSync()` and `useLanguage()`. The pop-up's state (`null |
     SyncAllResult`) is the component's (frontend 4).
4. **What this feature does NOT own**: the vendor syncs (`app/services/*_sync_service.py` and
   `app/routers/*_sync.py`, untouched); the vendor providers; authentication (`security.py`,
   `src/auth/*`, untouchable); the dashboard data (`DashboardPage` keeps refetching on `version`).
5. **Mechanism**
   - The outcome as a **closed type** (code-principles 3.3): `SyncOutcome = {ok: true} | {ok: false;
     error: string}` and `SyncAllResult = {kind: "success"} | {kind: "failed"; failures: {service,
     label, error}[]}`. The view branches on `kind`: green or red. A third state (for example a
     partial success shown differently) is a new variant, not a flag.
   - `syncAll` is a **sequence of 4 independent steps that collects** every outcome without stopping
     at the first error (requirement 2). Sequential, NOT parallel: SQLite has no busy `timeout`, and
     the ION sync holds the write transaction open during the provider's calls → `database is locked`
     risk.
   - Green auto-close: `setTimeout` in a `useEffect` with `clearTimeout` in the cleanup, duration as a
     named constant (`SUCCESS_NOTICE_MS = 5000`). The red pop-up has no timer.

## Status
- [x] Requirements gathered
- [x] Code analyzed
- [x] Inventory done
- [x] Organization approved
- [x] Plan reviewed
- [x] Development done (/dev:j-cvm-exec-plan)
- [x] Closed (/dev:j-close)

## TDDAB Rules Applied
1. **Bottom-up by layer**: backend service (query on the real DB) → endpoint (API test through
   TestClient) → frontend pure logic (`syncAll.ts`, unit) → wiring in the context + sidebar → UI
   control. One responsibility per block, tests at that layer's level.
2. **RED is the contract**: each `- test:` names a behaviour and why it fails NOW on the code as the
   previous blocks left it (a symbol that does not exist, a value not yet returned). The reuses from
   the inventory (`useSyncSlice`, `statusDot`, `Translate`, `RefreshIcon`, `version`) are imported from
   their real paths by the blocks that use them.
3. **The plan decides, the executor writes**: the Implementation gives files, signatures, key logic in
   one line and the traps (MSAL not importable under Vitest in node, naive UTC timestamps, SQLite
   without timeout → sequential). No function bodies, no test code.
4. **Self-sufficient blocks**: the mission carries the context, the shared capabilities
   (`SyncOutcome`, `SYNC_SERVICES`, `Translate`), the design principles, the code rules and the
   commands; each intro describes the state of the files it touches.
5. **The mechanism approved in PROPOSE becomes a type**: `SyncOutcome` and `SyncAllResult` as closed
   discriminated unions; `runInSequence` collects without stopping. No boolean flags.
