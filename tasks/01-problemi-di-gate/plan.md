# Step Plan: 01-problemi-di-gate — the gate green, the secrets in `.00-secrets/`, the security findings fixed
**Date:** 2026-12-10

<mission>
## The project
BillingReport (`C:\Projects\BillingReport`) is an internal web app: it syncs licenses and subscriptions
from StreamOne ION, Acronis, NinjaOne and SentinelOne, and reports per customer the cost, the price
charged and the margin.
- Backend `backend/`: Python 3.12, FastAPI, SQLAlchemy 2.0.51, Pydantic 2, pydantic-settings, PyJWT, httpx;
  SQLite. `app/main.py` composes the routers. `app/config.py` holds `Settings` (pydantic-settings).
  `app/database.py` holds the engine, `SessionLocal`, `Base` and `get_db`. `app/models.py` holds the ORM models.
  `app/routers/*` are the thin HTTP layer. `app/services/*` hold the logic: the sync services, plus one
  provider package per vendor (`base.py` Protocol + DTOs, `live_provider.py`, `mock_provider.py`, `factory.py`).
  `app/scripts/migrate_*.py` are one-off schema migrations run by hand. `app/security.py` validates
  Microsoft Entra ID tokens. The tests are in `backend/tests/` (pytest, `conftest.py` with an in-memory
  SQLite `db_session`, `client` and `auth_headers`). The venv is `backend/.venv`; `uv run` uses it (there is no pyproject.toml).
- Frontend `frontend/`: React 18, TypeScript 5.9, Vite 5, react-router (6, moved to 7 by block 11), MSAL browser. `src/api/*` are
  the hand-written fetch clients (`client.ts` `apiFetch`). `src/auth/*` holds the MSAL sign-in.
  `src/pages/*`, `src/components/*`, and the contexts in `src/i18n/`, `src/theme/`, `src/sync/`.
  The frontend has no test runner and this plan adds none: its blocks are checked by `npm run check` (tsc + eslint) and `npm run build`.
- Deploy: `docker-compose.yml`. The backend service is uvicorn :8000; the frontend service is nginx :80,
  published as 8080, and proxies `/api/` to the backend. `scripts/backup_db.sh` snapshots the database.
- Secrets: `.00-secrets/` is encrypted in git by git-crypt (`.gitattributes`: `.00-secrets/** filter=git-crypt`)
  and is plaintext in the working tree. Every secret lives there.

## What this plan fixes (bugfix 01-problemi-di-gate, diagnosis in `tasks/01-problemi-di-gate/bug-notes.md`)
The gate was wired on 2026-12-10 onto code that no checker had verified. **At the start these are red:**
- `(cd backend && uv run ruff check .)`: 44 errors;
- `(cd backend && uv run mypy .)`: 357 errors in 32 files, about 180 of them caused by the untyped
  `Base = declarative_base()` and the `Column` models;
- `(cd frontend && npm run check)`: 35 eslint errors.

These are the declared pre-existing failures this plan removes. Each block makes its own scope clean
with the scoped commands its success writes out. The whole backend gate is green from block 08 on, and
the frontend gate from block 10 on. Any other failure met is fixed with Protocol D.

The same task fixes the security findings the user chose:
- a live NinjaOne credential in a tracked file;
- the backend `.env` outside `.00-secrets/`;
- react-router advisories;
- internal exception text returned to the UI;
- nginx/Docker hardening;
- unpinned backend dependencies.

## Decisions (approved by the user, 2026-12-10)
- **No source file is excluded from any check.** The Microsoft auth files (`backend/app/security.py`, `frontend/src/auth/*`)
  are cleaned like the others, but their **behavior must not change**: the same sign-in flow, the same token
  validation (RS256, audience, v1+v2 issuers, allowlist), the same 401/403. `backend/tests/test_auth.py` passes before and after.
- Models move to SQLAlchemy 2.0 typed declarative: `class Base(DeclarativeBase)`, `Mapped[...]`, `mapped_column(...)`.
  **The database schema must not change:** the DDL `create_all` emits is identical before and after.
- Timestamps stay naive UTC, as stored today: one helper, `utc_now()`, replaces `datetime.utcnow()` everywhere.
- The whole `backend/.env` moves to `.00-secrets/backend.env`. `frontend/.env` stays: it holds only public values (Entra client id, tenant id, scope), which end up in the bundle by design.
- The NinjaOne secret already published in git history is rotated by the user in the NinjaOne console. This plan does not rewrite history.

## Shared Capabilities
| Capability (what it does) | Owner (path + symbol) | Consumed by |
|---|---|---|
| Current time as naive UTC, the format stored in the database | `backend/app/timeutil.py`: `utc_now() -> datetime` — NEW in block 03 | models (block 03), sync services and merge service (block 04) |
| Settings loaded from the secret env file | `backend/app/config.py`: `Settings.model_config["env_file"]` — changed in block 02 | every module reading `settings` |
| The schema dump used to compare DDL | `tasks/01-problemi-di-gate/schema-before.sql` — NEW in block 03 | block 03 |

## Design principles (code-principles.md §1, principles.md 2.1, 3.2)
- KISS: each finding gets the smallest fix that removes its cause. There is no new abstraction except `utc_now()`.
- DRY: the naive-UTC "now" is written once, in `app/timeutil.py`. A secret value lives only in `.00-secrets/backend.env`.
- SRP: routers stay thin. A sync service owns its failure message; the router only maps a failed log to 502.
- OCP: not used by this plan; nothing gets a new extension point.
- LSP: the providers keep their Protocols. Mock and live DTOs carry the declared types (`Decimal`, not `str`).
- ISP: not used by this plan; no interface changes.
- DIP: the routers keep depending on the provider Protocols through `Depends(get_<vendor>_provider)`.

## Code rules
- The plan ends with 0 errors and 0 warnings. Nothing is pre-existing: what is problematic is declared in this mission; any other failure met during the execution — a test, a warning, the environment — is fixed in FIX with Protocol D — principles.md 6.1
- GREEN, EXECUTE and FIX: write the code, build it, run the focused tests, and fix what the compiler, the analyzers and the tests report. Do not simulate them in the reasoning: a red build costs seconds, a long reasoning costs minutes — principles.md 7.1
- A finding is fixed in the code, never silenced: no `# type: ignore`, no `# noqa`, no `typing.cast`, no `eslint-disable`, no new entry in `ruff.toml`/`mypy.ini`/eslint config ignores. The ruff pack bans `cast` (TID251) and bare ignores (PGH003/PGH004) — ruff.toml, code principles 3.3
- Every function is typed, including the test fixtures. Collections carry their type arguments (`dict[str, Any]` only at a JSON boundary, otherwise the real type) — overlays/python/language.md §1
- No `print` in the services: messages go through a module logger (`logging.getLogger(__name__)`); a log message is a constant, its values in `extra` — overlays/python/language.md §4, tddab.md §5, ruff G/T20
- The migration scripts in `app/scripts/` are command-line tools: their console output is their product (code-principles.md 4.9). The ruff pack refuses `print` (T20), and no rule is relaxed, so they write through `logging`. The entry point configures it once (`logging.basicConfig(level=logging.INFO, format="%(message)s")`). Their messages keep the values in the text through the logger's own arguments (`logger.info("Added column %s to %s", name, table)`), because `%(message)s` would not show `extra`; ruff G accepts this form — language.md §4, ruff.toml G
- Out of scope, kept as found: the live providers read vendor JSON by key (`data["x"]`) instead of through a typed model (code-principles.md 3.7). This plan only types it at that boundary (`dict[str, Any]`, converted at once into the DTO's types). Moving it to typed models is a separate task, recorded in `bug-notes.md`.
- No error is swallowed. An unexpected exception is logged with its traceback (`logger.exception`) and reported with a generic message. Internal details never reach the client — principles.md 4.1, 4.2; branches/security
- Promises in React are handled: a handler that catches its own errors is called as `void handler()` from a sync arrow function. A floating `.then()` gets `void` and keeps its behavior — overlays/typescript/react.md, language.md
- No non-null assertion (`!`) and no `any`: narrow with a check, or fail with an explicit error — overlays/typescript/language.md
- No secret in a tracked plaintext file; every secret lives in `.00-secrets/` — CLAUDE.md "Secrets", docs/SECURITY.md
- A database schema changes only by ADD, never recreated; this plan changes no schema — branches/data.md 12
- The Microsoft auth behavior is never changed (decision above); `backend/tests/test_auth.py` is the proof.

## Commands
Every command runs from the repository root; one that needs another folder runs in a subshell — `(cd web && npm test)` — so the next one still starts from the root.
- Backend gate: `(cd backend && uv run ruff check . && uv run mypy .)`
- Frontend gate: `(cd frontend && npm run check)`
- ast-grep: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'`
- Shell scripts: `git ls-files -z '*.sh' | LC_ALL=C.UTF-8 xargs -0 -r shellcheck --severity=warning`
- Fast tests: `(cd backend && uv run pytest -x tests)`
- mypy scoped to some files: `(cd backend && ! uv run mypy . 2>&1 | grep -E '^<regex of the paths>:')`, which exits 0 when mypy reports no error in those paths.
  mypy prints Windows paths with backslashes, e.g. `app\models.py`; in the ERE a backslash is written `\\`.
- No criterion needs a running service: the checks run the code through pytest, `python -c` and the builds.
</mission>

<block id="01-untrack-local-settings">
## Step 1: Remove the NinjaOne credential and untrack the per-developer Claude settings

<intro>
`.claude/settings.local.json` is a per-developer file, but it is tracked by git. Its lines 25 and 26
are two `permissions.allow` entries, `Bash(curl ... https://app.ninjarmm.com/oauth/token ... client_id=...&client_secret=...)`,
that hold the real NinjaOne client id and secret in clear. They were published on the public `origin`
by commit d7851b4. The user rotates the secret. This block makes sure the file is never published again.
The rest of the file (other permissions, hooks, `enabledMcpjsonServers`) stays on disk unchanged.
Files: `.claude/settings.local.json`, `.gitignore`. No preconditions.
</intro>

<actions>
- action: In `.claude/settings.local.json`, delete the two `permissions.allow` entries that contain `app.ninjarmm.com/oauth/token`. Keep the JSON valid (no trailing comma). Never print the secret values.
- action: Append the line `.claude/settings.local.json` to the root `.gitignore`, under a comment `# Per-developer Claude Code settings (may hold local credentials)`.
- action: Run `git rm --cached .claude/settings.local.json`; the file stays on disk.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `grep -c 'client_secret=' .claude/settings.local.json` prints `0`
- [ ] `node -e "JSON.parse(require('fs').readFileSync('.claude/settings.local.json','utf8'))"` exits 0
- [ ] `git ls-files .claude/settings.local.json` prints nothing, and `git check-ignore .claude/settings.local.json` prints the path
- [ ] `git grep -n 'client_secret=' -- . ':!tasks/'` prints nothing: no tracked file outside this task folder holds the credential pattern
</success>
</block>

<block id="02-env-into-secrets">
## Step 2: Move the backend configuration into `.00-secrets/backend.env`

<intro>
`backend/.env` is git-ignored and was never committed, but it sits outside `.00-secrets/`. It holds
ION_REFRESH_TOKEN, NINJAONE_CLIENT_SECRET, ACRONIS_CLIENT_SECRET, SENTINELONE_API_TOKEN, plus the
non-secret settings. Three files read it today:
- `backend/app/config.py`: `SettingsConfigDict(env_file=".env", ...)`, relative to the working directory `backend/`;
- `docker-compose.yml`: `env_file: - ./backend/.env`;
- `README.md` (lines 32-52): it describes an obsolete `backend/.env` with ADMIN_USERNAME/JWT_SECRET.
`.gitattributes` already encrypts `.00-secrets/**`, and the root `.gitignore` re-includes it (`!.00-secrets/**`).
Inside the backend container `config.py` sits at `/app/app/config.py`, and there the settings come from docker-compose's `env_file`.
A missing `env_file` is ignored by pydantic-settings.
Files: `backend/app/config.py`, `docker-compose.yml`, `README.md`, `backend/.env.example`, `.00-secrets/backend.env` (new, encrypted), `backend/.env` (removed from disk).
Precondition: git-crypt is unlocked (`git-crypt status .00-secrets` runs without "not unlocked").
</intro>

<actions>
- action: Move the file: `git mv` is not possible (it is untracked), so `mv backend/.env .00-secrets/backend.env`. Do not open or print its values.
- action: In `backend/app/config.py`, define `_SECRET_ENV_FILE = Path(__file__).resolve().parents[2] / ".00-secrets" / "backend.env"` (from `pathlib import Path`), and set `model_config = SettingsConfigDict(env_file=_SECRET_ENV_FILE, env_file_encoding="utf-8", extra="ignore")`. Add a comment: settings come from the git-crypt file in development, and from docker-compose's `env_file` in the container.
- action: In `docker-compose.yml`, change the backend's `env_file` entry from `./backend/.env` to `./.00-secrets/backend.env`.
- action: In `backend/.env.example`, replace the header comment with: copy to `.00-secrets/backend.env` (encrypted by git-crypt); never put real values in this example.
- action: In `README.md`, rewrite the backend configuration steps (lines 32-52). They say: `Copy-Item backend/.env.example .00-secrets/backend.env`, then set ENTRA_TENANT_ID, ENTRA_CLIENT_ID, ENTRA_AUDIENCE, ENTRA_ALLOWED_EMAILS and the vendor credentials there. Sign-in is Microsoft Entra ID. Remove every mention of ADMIN_USERNAME, ADMIN_PASSWORD and JWT_SECRET.
- action: `git add .00-secrets/backend.env backend/app/config.py docker-compose.yml backend/.env.example README.md`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `test ! -e backend/.env` exits 0, and `git-crypt status .00-secrets/backend.env` prints `encrypted: .00-secrets/backend.env`
- [ ] `git show :.00-secrets/backend.env | head -c 10 | od -c | head -1` shows the `\0GITCRYPT` header: the blob in the index is encrypted
- [ ] `(cd backend && uv run python -c "from app.config import settings; import sys; sys.exit(0 if settings.entra_tenant_id and settings.ninjaone_client_secret else 1)")` exits 0: settings still load from the new file, and no value is printed
- [ ] `grep -n 'backend/.env' docker-compose.yml README.md` prints nothing, and `grep -c 'ADMIN_PASSWORD\|JWT_SECRET' README.md` prints `0`
- [ ] Gate: `(cd backend && uv run ruff check app/config.py)` · `(cd backend && ! uv run mypy . 2>&1 | grep -E '^app\\config\.py:')` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_auth.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="03-typed-models">
## Step 3: Type the ORM: `DeclarativeBase`, `Mapped[]`, `mapped_column()` — schema unchanged

<intro>
`backend/app/database.py:10` is `Base = declarative_base()`, which mypy types as `Any`. As a result `app/models.py`
reports "Class cannot subclass "Base" (has type "Any")" ×12. Every model attribute is a `Column[...]`,
so ~180 mypy errors downstream ([assignment], [arg-type]) come from assigning to or reading from those attributes.
`app/models.py` holds 12 models: Customer, LicenseLine, SellPrice, PurchaseOrder, CustomerMergeLog, SyncLog,
NinjaSyncLog, NinjaOrgStat, AcronisSyncLog, AcronisOrgStat, SentinelOneSyncLog, SentinelOneOrgStat.
They use the `Column(...)` style and `relationship("Name", back_populates=...)`, and 14 defaults use `datetime.utcnow`.
`database.py:13` `get_db()` has no return type.
Files: `backend/app/timeutil.py` (new), `backend/app/database.py`, `backend/app/models.py`, `tasks/01-problemi-di-gate/schema-before.sql` (new).
No preconditions on earlier blocks.
</intro>

<actions>
- action: BEFORE touching any model, dump the current schema. Run `(cd backend && uv run python -c "from sqlalchemy import create_engine, text; from app.database import Base; import app.models; e=create_engine('sqlite://'); Base.metadata.create_all(e); c=e.connect(); print('\n'.join(r[0] for r in c.execute(text(\"select sql from sqlite_master where sql is not null order by name\"))))" > ../tasks/01-problemi-di-gate/schema-before.sql)`, and check the file is non-empty.
- action: Create `backend/app/timeutil.py` with `def utc_now() -> datetime:`, which returns `datetime.now(UTC).replace(tzinfo=None)`: the naive UTC value the database stores today. Add a docstring that says why it is naive (the SQLite `DateTime` columns are naive; aware and naive values cannot be compared).
- action: In `backend/app/database.py`, replace `declarative_base()` with `class Base(DeclarativeBase): pass` (from `sqlalchemy.orm`). Type `get_db() -> Iterator[Session]` (`collections.abc.Iterator`, `sqlalchemy.orm.Session`).
- action: Rewrite every model in `backend/app/models.py` with `Mapped[...] = mapped_column(...)`, keeping each column's SQL type, nullability, `unique`, `index`, `ForeignKey`, `primary_key`, `default` and `onupdate` exactly. The Python type follows the column: `Integer`→`int`, `String`/`Text`→`str`, `Numeric`→`Decimal`, `DateTime`→`datetime`, `Date`→`date`, `Boolean`→`bool`, and `| None` when `nullable=True`. Where a column has no explicit `nullable` and is not a primary key, write `nullable=True` explicitly and type it `X | None` (the legacy default was nullable). Keep the SQL type argument explicit (e.g. `mapped_column(String, ...)`) so the DDL does not change. Relationships become `Mapped["Other"]` / `Mapped[list["Other"]]` / `Mapped["Other | None"]` with `relationship(back_populates=..., ...)`, the same cascade and `uselist`. Replace every `datetime.utcnow` default/onupdate with `utc_now` from `app.timeutil`.
- action: Dump the schema again with the same command into `../tasks/01-problemi-di-gate/schema-after.sql`, then run `diff tasks/01-problemi-di-gate/schema-before.sql tasks/01-problemi-di-gate/schema-after.sql`. Any difference is fixed in the models, never by editing a dump.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `diff tasks/01-problemi-di-gate/schema-before.sql tasks/01-problemi-di-gate/schema-after.sql` exits 0, and `wc -l tasks/01-problemi-di-gate/schema-before.sql` is greater than 12 (the schema is really there)
- [ ] `grep -c 'Column(' backend/app/models.py` prints `0`, and `grep -c 'utcnow' backend/app/models.py` prints `0`
- [ ] Gate: `(cd backend && uv run ruff check app/models.py app/database.py app/timeutil.py)` · `(cd backend && ! uv run mypy . 2>&1 | grep -E '^app\\(models|database|timeutil)\.py:')` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_customer_merge.py)` · `(cd backend && uv run pytest -x tests/test_sync.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="04-services-ruff-clean">
## Step 4: Remove `utcnow` and `print` from the services and the scripts

<intro>
ruff reports these:
- DTZ003 `datetime.utcnow()` in `app/services/acronis_sync_service.py` (3), `customer_merge_service.py` (2),
  `ninjaone_sync_service.py` (6), `sentinelone_sync_service.py` (4) and `sync_service.py` (3);
- T201 `print` in the seven `app/scripts/migrate_*.py` (2-4 each) and in `app/scripts/purge_demo_data.py` (5).
The scripts are CLI tools run by hand in the container (`python -m app.scripts.<name>`), so their output must still reach the terminal.
`backend/app/timeutil.py: utc_now()` exists (block 03). It returns naive UTC, the same value `datetime.utcnow()` returned.
Files: the five services and the eight scripts above.
</intro>

<actions>
- action: In each of the five services, replace every `datetime.utcnow()` with `utc_now()` from `app.timeutil`, and drop the now-unused `datetime` import where nothing else uses it.
- action: In each of the eight scripts, add `logger = logging.getLogger(__name__)` at module level. Replace each `print(...)` with `logger.info(...)`, or `logger.warning(...)` for a message that reports a problem: a constant template with `%s` placeholders and the values as the logger's arguments, which is the mission's rule for the scripts. Each script already has an `if __name__ == "__main__":` entry; there, call `logging.basicConfig(level=logging.INFO, format="%(message)s")` before the main call, so the terminal output stays the same.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `(cd backend && uv run ruff check . --select DTZ,T20)` → exit 0
- [ ] `(cd backend && uv run python -c "import importlib; [importlib.import_module('app.scripts.'+m) for m in ['migrate_acronis_columns','migrate_acronis_machine_breakdown','migrate_consolidation_and_po_schema','migrate_customer_ion_nullable','migrate_dr_storage_columns','migrate_ninjaone_mobile_column','migrate_sentinelone_columns','purge_demo_data']]")` exits 0 (the scripts import without running)
- [ ] Gate: `(cd backend && uv run ruff check app/services app/scripts)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync.py)` · `(cd backend && uv run pytest -x tests/test_customer_merge.py)` · `(cd backend && uv run pytest -x tests/test_acronis_remapping.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="05-sync-generic-errors">
## Step 5: An unexpected sync failure is logged with its traceback and reported generically

<intro>
Each of the four sync services catches two kinds of exception and stores the message in the sync log:
- `app/services/sync_service.py:116-125`, `acronis_sync_service.py:~124-133`, `ninjaone_sync_service.py:~69-78`, `sentinelone_sync_service.py:~72-81`;
- first the vendor's own `<Vendor>ApiError`, then any `Exception` (`# noqa: BLE001`);
- both do `log.error_message = str(exc)`.
The routers (`app/routers/sync.py:23` and the three vendor routers) raise `HTTPException(502, detail=log.error_message)`,
and `GET /status` returns the log. So an internal error (SQLAlchemy, KeyError…) shows its text in the UI, and nothing logs its traceback on the server.
The vendor errors are written for the user ("Acronis request to ... failed") and stay as they are.
The real names, checked in the code (grep fallback, because lsai has no Python plugin):

| Service file | Sync function | Provider Protocol (`base.py`) | Fetch method | Vendor error | Factory |
|---|---|---|---|---|---|
| `app/services/sync_service.py` | `sync_all(db, provider) -> SyncLog` | `app/services/ion/base.py: IonProvider` | `get_customers`, `get_license_lines` | `IonApiError` | `app/services/ion/factory.py: get_ion_provider` |
| `app/services/acronis_sync_service.py` | `acronis_sync_all(db, provider) -> AcronisSyncLog` | `app/services/acronis/base.py: AcronisProvider` | `get_tenant_stats` | `AcronisApiError` | `get_acronis_provider` |
| `app/services/ninjaone_sync_service.py` | `ninjaone_sync_all(db, provider) -> NinjaSyncLog` | `app/services/ninjaone/base.py: NinjaOneProvider` | `get_org_stats` | `NinjaApiError` | `get_ninjaone_provider` |
| `app/services/sentinelone_sync_service.py` | `sentinelone_sync_all(db, provider) -> SentinelOneSyncLog` | `app/services/sentinelone/base.py: SentinelOneProvider` | `get_site_stats` | `SentinelOneApiError` | `get_sentinelone_provider` |

The tests go beside the existing ones, in `backend/tests/test_sync.py`, which holds the ION sync tests (`test_sync_with_mock_provider`, `test_resync_preserves_sell_price`) and uses the `client`, `auth_headers` and `db_session` fixtures of `backend/tests/conftest.py`.
Files: the four services, `backend/tests/test_sync.py`.
</intro>

<actions>
- action: In each of the four services, add `logger = logging.getLogger(__name__)` if absent. In the `except Exception` branch, call `logger.exception("Unexpected failure during the vendor sync", extra={"vendor": "<vendor>"})` and set `log.error_message = "Unexpected error during the <vendor> sync: see the server log"`, with `<vendor>` being ION, Acronis, NinjaOne or SentinelOne. Remove the stale `# noqa: BLE001` comment (BLE is not in the ruff pack). The vendor-error branch (`except IonApiError` / `AcronisApiError` / `NinjaApiError` / `SentinelOneApiError`) stays unchanged.
- action: In `backend/tests/test_sync.py`, add one test parametrized over the four rows of the table: `test_sync_all_unexpected_error_hides_detail_and_logs_traceback`. For each row, the provider is `create_autospec(<Provider Protocol>, instance=True)`, and each of its fetch methods has `side_effect=RuntimeError("secret internal detail")`; the provider is built by one parametrized helper in the test file. The test calls the sync function with `db_session` and asserts four things: the log's `status == "failed"`; `"secret internal detail" not in log.error_message`; the vendor name is in `log.error_message`; and `caplog` holds an ERROR record whose `exc_info` is set.
- action: In `backend/tests/test_sync.py`, add `test_trigger_sync_unexpected_error_returns_502_without_detail`. It sets `app.dependency_overrides[get_ion_provider]` to return the ION double above, calls `POST /api/sync` with `client` and `auth_headers`, and asserts 502 with `"secret internal detail" not in response.json()["detail"]`. It removes the override at the end, as `conftest.py` does for its own.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `(cd backend && uv run pytest -x tests/test_sync.py -v -k "unexpected_error")` shows 5 tests passed: 4 parametrized cases plus the endpoint test
- [ ] In each of the four services, `except Exception` no longer assigns `str(exc)`: `(cd backend && uv run pytest -x tests/test_sync.py)` proves it through the assertions above
- [ ] Gate: `(cd backend && uv run ruff check app/services tests/test_sync.py)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="06-mypy-services-providers">
## Step 6: mypy-clean the services and the vendor providers

<intro>
After block 03, the mypy errors left in `app/services/**` are of four kinds:
- missing annotations (no-untyped-def);
- `dict`/`list` without type arguments (type-arg);
- `Any` returned from JSON (no-any-return);
- a few real defects:
  - `app/services/name_matching.py:25,34` annotates a parameter as the string `"callable[[T], str]"`, which is not a type. The fix is `Callable[[T], str]` from `collections.abc`.
  - `app/services/ion/mock_provider.py` passes `unit_cost="18.50"` (a `str`) to `IonLicenseLineDTO.unit_cost: Decimal` (`app/services/ion/base.py:20`), so the mock carries a `str` into the margin. The fix is `Decimal("18.50")` for every mock line.
The live providers parse vendor JSON. A JSON object is `dict[str, Any]` at that boundary only, and values are converted to the DTO's declared types at once.
Files: `backend/app/services/**/*.py`.
</intro>

<actions>
- action: Run `(cd backend && uv run mypy . 2>&1 | grep -E '^app\\services\\')` and fix every reported line in `app/services/`, following the mission's Code rules: annotate every function; give collections their type arguments; convert JSON values to the DTO types (`Decimal(str(x))`, `int(x)`, `str(x)`); and narrow an `Optional` with a check or raise the vendor's error from its `base.py` (`IonApiError`, `AcronisApiError`, `NinjaApiError`, `SentinelOneApiError`) with the reason.
- action: In `app/services/name_matching.py`, type `name_of` as `Callable[[T], str]` in `unique_normalized_index` and `find_by_name`.
- action: In `app/services/ion/mock_provider.py`, write every `unit_cost` as `Decimal("…")` with the same digits.
- action: Add to `backend/tests/test_sync.py` the test `test_mock_ion_provider_license_lines_unit_cost_is_decimal`: every line of `MockIonProvider().get_license_lines()` (`app/services/ion/mock_provider.py`) has a `unit_cost` that is an instance of `Decimal`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `(cd backend && ! uv run mypy . 2>&1 | grep -E '^app\\services\\')` → exit 0
- [ ] `grep -c 'unit_cost="' backend/app/services/ion/mock_provider.py` prints `0`
- [ ] Gate: `(cd backend && uv run ruff check app/services tests/test_sync.py)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_sync.py)` · `(cd backend && uv run pytest -x tests/test_margin_service.py)` · `(cd backend && uv run pytest -x tests/test_acronis_remapping.py)` · `(cd backend && uv run pytest -x tests/test_customer_merge.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="07-mypy-routers-app">
## Step 7: mypy-clean the routers, `main.py`, `security.py` and the scripts; fix B904

<intro>
After blocks 03-06, the mypy errors left outside `app/services/` are in:
- `app/routers/*.py`: `customers.py` was the biggest, plus `acronis_sync.py`, `ninjaone_sync.py`, `sentinelone_sync.py`, `sync.py`, `report.py`, `prices.py`, `purchase_orders.py`;
- `app/main.py`;
- `app/security.py`;
- `app/scripts/purge_demo_data.py`.
The errors there are untyped endpoints, `_user: dict` without type arguments, and `Any` returns.
ruff also reports B904 at `app/security.py:51`: `raise unauthorized` inside `except jwt.PyJWTError as exc:`.
`security.py` is the Microsoft auth: its behavior must not change (mission). `get_current_user` returns `{"email": ..., "name": ...}`.
Files: `backend/app/routers/*.py`, `backend/app/main.py`, `backend/app/security.py`, `backend/app/scripts/*.py`.
</intro>

<actions>
- action: In `app/security.py`, change `raise unauthorized` at line 51 to `raise unauthorized from exc`. Type the return of `get_current_user` as `dict[str, str]`, and make the `name` value a `str` (`str(claims.get("name", identity))`). Change nothing else in the function.
- action: In every router, type the injected user as `_user: dict[str, str] = Depends(get_current_user)`, and give every endpoint its return type: the response schema from `app/schemas.py`, the ORM model returned through `response_model`, or `None` for 204.
- action: Fix every line `(cd backend && uv run mypy . 2>&1 | grep -E '^app\\(routers\\|main\.py|security\.py|scripts\\)')` reports, following the mission's Code rules.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `(cd backend && ! uv run mypy . 2>&1 | grep -E '^app\\')` → exit 0: no mypy error left anywhere in `app/`
- [ ] `git diff main -- backend/app/security.py` shows only the `from exc`, the return annotation and the `str(...)` on `name`
- [ ] Gate: `(cd backend && uv run ruff check app)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests/test_auth.py)` · `(cd backend && uv run pytest -x tests/test_customers_report.py)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="08-mypy-ruff-tests">
## Step 8: Type the tests and fix B011 — the backend gate goes green

<intro>
mypy still reports errors in `backend/tests/`:
- `conftest.py` (untyped fixtures at lines 13, 27, 40);
- `test_margin_service.py`, `test_customer_merge.py`, `test_acronis_remapping.py`, `test_customers_report.py`, `test_auth.py`, `test_sync.py`.
ruff reports B011 at `tests/test_customer_merge.py:83`: `assert False` (removed under `python -O`).
Files: `backend/tests/*.py`.
</intro>

<actions>
- action: Type the fixtures in `backend/tests/conftest.py`: `db_session() -> Iterator[Session]`, `client(db_session: Session) -> Iterator[TestClient]` and `auth_headers(client: TestClient) -> Iterator[dict[str, str]]`. Type the inner `override_get_db() -> Iterator[Session]`.
- action: Annotate every test function `-> None` with typed fixture parameters, and fix each remaining line that `(cd backend && uv run mypy . 2>&1 | grep -E '^tests\\')` reports.
- action: In `tests/test_customer_merge.py:83`, replace `assert False` with `pytest.fail("<the same intent, in words>")`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` → exit 0 (the whole backend gate, "Success: no issues found")
- [ ] Gate: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests)` → all pass, with as many tests as before this block
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="09-backend-pinned-deps">
## Step 9: Pin the backend dependencies; pytest out of production

<intro>
`backend/requirements.txt` holds only `>=` bounds and lists `pytest>=8.0` among the production dependencies.
`backend/Dockerfile` installs `requirements.txt`, so every image build may resolve different versions.
`backend/requirements-dev.txt` is `-r requirements.txt` + ruff + mypy.
The audit in `j-settings.md` (`@gate-final`) runs `(cd backend && uvx pip-audit -r requirements.txt)`.
Files: `backend/requirements.txt`, `backend/requirements.lock` (new), `backend/requirements-dev.txt`, `backend/Dockerfile`, `j-settings.md`.
Precondition: block 08 (the backend gate is green, so a version change that breaks it shows here).
</intro>

<actions>
- action: Move `pytest>=8.0` from `backend/requirements.txt` to `backend/requirements-dev.txt`, and make the first line of `backend/requirements-dev.txt` `-r requirements.lock` (it was `-r requirements.txt`). The dev venv then runs the same pinned versions as the image.
- action: Generate the lock: `(cd backend && uv pip compile requirements.txt --python-version 3.12 -o requirements.lock)`. The header comment it writes says how to regenerate it.
- action: In `backend/Dockerfile`, copy and install `requirements.lock` instead of `requirements.txt`: `COPY requirements.lock .` and `RUN pip install --no-cache-dir -r requirements.lock`.
- action: In `j-settings.md`, change the audit inside `@gate-final` from `uvx pip-audit -r requirements.txt` to `uvx pip-audit -r requirements.lock`.
- action: Reinstall the dev venv from the files: `(cd backend && uv pip install -r requirements-dev.txt)`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `grep -c '==' backend/requirements.lock` is greater than 20, and `grep -ci '^pytest' backend/requirements.txt backend/requirements.lock` prints `0` for both
- [ ] `grep -n 'requirements.lock' backend/Dockerfile` prints the COPY and the RUN lines
- [ ] `(cd backend && uvx pip-audit -r requirements.lock)` → "No known vulnerabilities found"
- [ ] Gate: `(cd backend && uv run ruff check . && uv run mypy .)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd backend && uv run pytest -x tests)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="10-frontend-eslint-clean">
## Step 10: Clean the 35 eslint errors of the frontend

<intro>
`(cd frontend && npm run check)` passes tsc and fails eslint with 35 errors:
- **no-misused-promises (21)**: an `async` function is passed to `onClick` or a context property, in
  `pages/AcronisMappingPage.tsx` (81, 84, 196), `CustomerDetailPage.tsx` (61, 102, 146, 189, 222, 269, 281, 426, 452, 459),
  `LoginPage.tsx` (36), `NinjaOneMappingPage.tsx` (67, 70), `SentinelOneMappingPage.tsx` (66, 69) and `sync/SyncContext.tsx` (59).
  Each handler already catches its own errors and sets the page's error state (e.g. `refresh()` in `AcronisMappingPage.tsx`).
- **no-floating-promises (6)**: `refresh()` called in a `useEffect` in `AcronisMappingPage.tsx:119`, `CustomerDetailPage.tsx:247`,
  `DashboardPage.tsx:42`, `NinjaOneMappingPage.tsx:101` and `SentinelOneMappingPage.tsx:100`; and
  `ensureMsalInitialized().then(...)` in `auth/AuthContext.tsx:19`.
- **no-unnecessary-condition (4)**: `import.meta.env.VITE_* ?? ...` in `api/client.ts:3` and `auth/msal.ts:3-5`. The cause is
  `src/vite-env.d.ts`, which declares those variables as `string` although Vite leaves an unset one `undefined`.
- **no-unsafe-assignment / member-access (3)**: `api/client.ts:27-28`, `const body = await res.json(); detail = body.detail || detail`.
- **`i18n/LanguageContext.tsx:8`**: `// eslint-disable-next-line @typescript-eslint/ban-types`, a rule typescript-eslint v8 removed. It sits on `t: (key: TranslationKey | (string & {}), ...)`.
  **`:22:84`**: `key` in the `replace` callback is `any`.
- **no-non-null-assertion (1)**: `main.tsx:6`, `document.getElementById("root")!`.
`auth/*` is the Microsoft sign-in: its behavior must not change (mission).
Files: those listed above.
</intro>

<actions>
- action: In every `onClick={handler}` / `onClick={() => handler(x)}` that is flagged, call the handler as `onClick={() => { void handler(x); }}`. In `src/sync/SyncContext.tsx`, `useSyncSlice` returns `{ lastSync, syncing, error, sync }` (line 59), where `sync` is an async `useCallback` and the slice type declares a void function. Rename that async callback to `runSync`, and return `sync = useCallback(() => { void runSync(); }, [runSync])`. The slice type and its consumers stay unchanged. In every flagged `useEffect`, write `void refresh();`. In `auth/AuthContext.tsx:19`, write `void ensureMsalInitialized().then(...)` with the same callback.
- action: In `src/vite-env.d.ts`, make `VITE_API_BASE_URL`, `VITE_ENTRA_CLIENT_ID`, `VITE_ENTRA_TENANT_ID` and `VITE_ENTRA_API_SCOPE` optional (`readonly X?: string`). The existing `?? ...` fallbacks in `api/client.ts` and `auth/msal.ts` then stay unchanged and become necessary.
- action: In `api/client.ts`, read the error body as `unknown`, and take `detail` only when it is a non-empty string: `typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string" && body.detail !== ""`. Otherwise keep `res.statusText`.
- action: In `i18n/LanguageContext.tsx`, delete the stale disable comment and write the key type as `TranslationKey | (string & Record<never, never>)`. Type the `replace` callback `(match: string, key: string)`.
- action: In `main.tsx`, take the root with `const rootElement = document.getElementById("root");`, throw `new Error("index.html has no #root element")` when it is null, and render into `rootElement`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] Gate: `(cd frontend && npm run check)` → exit 0 (tsc and eslint, "0 problems")
- [ ] `grep -rn 'eslint-disable.*ban-types' frontend/src` prints nothing
- [ ] `git diff main -- frontend/src/auth` shows only the `void` in `AuthContext.tsx`: `msal.ts` is unchanged
- [ ] Gate: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm run build)` → exit 0
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="11-react-router-advisory">
## Step 11: Update react-router to v7, past the advisories

<intro>
`npm audit --omit=dev` reports `react-router` / `react-router-dom`: 1 high, 1 moderate (GHSA-wrjc-x8rr-h8h6 open redirect,
GHSA-7m2v-44vx-v55w open redirect, GHSA-x8j4-g9rr-8j87 ReDoS in matchPath, GHSA-337j-9hxr-rhxg SSR only).
The vulnerable range is `6.0.0-alpha.0 - 7.17.0`: **no 6.x is patched**, the first fixed version is `7.18.7`
(checked 2026-12-10 with `npm audit` and `npm view`). The user approved the move to v7 on 2026-12-10.
`npm audit fix` already moved the lock to 6.30.6 within `^6.26.0`, still vulnerable.
v7 needs `react`/`react-dom` `>=18` (the app has 18.3) and Node `>=20` (`frontend/Dockerfile` builds on `node:20-slim`).
The app imports from `react-router-dom` only `BrowserRouter`, `Routes`, `Route`, `Navigate`, `Link`, `NavLink`, `useParams`
(`src/App.tsx`, `src/auth/RequireAuth.tsx`, `src/pages/*`, `src/components/*`): all are exported by `react-router-dom` 7, unchanged.
Files: `frontend/package.json`, `frontend/package-lock.json`.
Precondition: block 10 (the frontend gate is green).
</intro>

<actions>
- action: Set `react-router-dom` in `frontend/package.json` to `^7.18.7` and run `(cd frontend && npm install)`. Keep importing from `react-router-dom`; touch no source file unless `npm run check` reports an error, which is then fixed at its cause.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `(cd frontend && npm audit --omit=dev)` → "found 0 vulnerabilities"
- [ ] `(cd frontend && npm ls react-router-dom react-router)` shows 7.18.7 or later for both
- [ ] Gate: `(cd frontend && npm run check)` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm run build)` → exit 0, with no build warning
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

<block id="12-nginx-docker-hardening">
## Step 12: Harden nginx, the frontend image and the backup script

<intro>
The current state:
- `frontend/nginx.conf` has `listen 80;`, the `/api/` proxy and the SPA fallback. It sets no security header, and `server_tokens` is on.
- `frontend/Dockerfile` runs `npm install`.
- `frontend/.dockerignore` lists only `node_modules` and `dist`, so `COPY . .` copies `frontend/.env` into the build stage.
- `scripts/backup_db.sh` writes database copies (prices, margins) into `./backups` with the default permissions.
TLS termination in front of nginx is not part of this plan; it belongs to the production deploy task (`?ProductionDeploy`).
Files: `frontend/nginx.conf`, `frontend/Dockerfile`, `frontend/.dockerignore`, `scripts/backup_db.sh`.
</intro>

<actions>
- action: In `frontend/nginx.conf`, inside `server` before the first `location`, add the line `server_tokens off;`.
- action: In `frontend/nginx.conf`, inside `server` before the first `location`, add the four headers, each with `always`: `add_header X-Content-Type-Options "nosniff" always;` · `add_header X-Frame-Options "DENY" always;` · `add_header Referrer-Policy "no-referrer" always;` · `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; connect-src 'self' https://login.microsoftonline.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;`. The reasons for each source: MSAL signs in with a full-page redirect, so login.microsoftonline.com needs only `connect-src` (token endpoint); `frontend/index.html` loads Google Fonts (a stylesheet from fonts.googleapis.com, font files from fonts.gstatic.com); the inline styles come from React `style` props; the Vite build has no inline script. No `location` block defines its own `add_header`, so all of them inherit these.
- action: In `frontend/Dockerfile`, replace `RUN npm install` with `RUN npm ci`.
- action: Append `.env` and `.env.*` to `frontend/.dockerignore`.
- action: In `scripts/backup_db.sh`, add `umask 077` right after `set -euo pipefail`.
</actions>

If an action or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `docker run --rm -v "$(pwd)/frontend/nginx.conf:/etc/nginx/conf.d/default.conf:ro" --add-host backend:127.0.0.1 nginx:1.27-alpine nginx -t` → "syntax is ok" and "test is successful" (if Docker is not running, say so in the answer and check the syntax by reading the file)
- [ ] `grep -c 'add_header' frontend/nginx.conf` prints `4`, and `grep -c 'server_tokens off' frontend/nginx.conf` prints `1`
- [ ] `grep -n 'npm ci' frontend/Dockerfile` prints one line, and `grep -c '^\.env' frontend/.dockerignore` prints `2`
- [ ] Gate: `git ls-files -z '*.sh' | LC_ALL=C.UTF-8 xargs -0 -r shellcheck --severity=warning` · `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm run build)` → exit 0
- [ ] Regression: `(cd backend && uv run pytest -x tests)` → all pass
</success>
</block>

## Execution Order
01-untrack-local-settings     → no dependencies
02-env-into-secrets           → no dependencies
03-typed-models               → no dependencies
04-services-ruff-clean        → depends on 03 (utc_now)
05-sync-generic-errors        → depends on 04
06-mypy-services-providers    → depends on 03, 05
07-mypy-routers-app           → depends on 03, 06
08-mypy-ruff-tests            → depends on 05, 06, 07
09-backend-pinned-deps        → depends on 08
10-frontend-eslint-clean      → no dependencies
11-react-router-advisory      → depends on 10
12-nginx-docker-hardening     → depends on 10
