# Bug: 01-problemi-di-gate

## Problem
**Expected:** `j-settings.md @gate-final` green end to end — ruff, mypy, eslint/tsc, shellcheck,
ast-grep, pytest, pip-audit, frontend build — run by the agent (CVM blocks, /dev:j-close).
**Actual:** the gate fails. Memory Bank (techContext [GATE], 2026-12-10): ruff 44 errors
(print 21, utcnow 18, S105 3), mypy 357, eslint 35 (promises); tsc, shellcheck, ast-grep, pytest,
pip-audit pass.
**Where:** `@gate-final` — backend lint (ruff+mypy) and frontend `npm run check`.

User decisions (LISTEN, 2026-12-10):
- The user runs nothing: the agent runs the gate and every check.
- No source file is excluded from the gate. The Microsoft auth files (`backend/app/security.py`,
  `frontend/src/auth/*`) are checked like the others — the user asked why they would be excluded.
- If a source file holds a secret, that is a security bug: the secret moves to `.00-secrets/`.
- A security review of the code is part of this task.

## Diagnosis
### READ (2026-12-10, run by the agent on bugfix/01-problemi-di-gate)
Reproduced: the gate stops at its first command.
- `uv run ruff check .` → "Found 44 errors." T201 print 21, DTZ003 utcnow 18, S105 3, B011 1, B904 1.
- `uv run mypy .` → "Found 357 errors in 32 files (checked 61 source files)".
  assignment 86, arg-type 86, no-untyped-def 57, type-arg 50, misc 17, attr-defined 11, no-any-return 10,
  unreachable 7, no-untyped-call 7, redundant-expr 5, valid-type 4, union-attr 4, call-overload 4, other 8.
- `npm run check` → tsc ✓, eslint "✖ 35 problems (35 errors, 0 warnings)":
  no-misused-promises 21, no-floating-promises 6, no-unnecessary-condition 4, no-unsafe-* 4,
  "Definition for rule '@typescript-eslint/ban-types' was not found" 1, no-non-null-assertion 1.

### ISOLATE
1. **mypy, the bulk (≈180 of 357)** — origin `backend/app/database.py:10` `Base = declarative_base()`:
   typed `Any`, so `app/models.py` "Class cannot subclass "Base" (has type "Any")" ×12, and every
   model attribute is a `Column[...]` (177 messages mention `Column[`): assigning a value to it is
   [assignment], passing it on is [arg-type] — in routers/customers.py (75), the sync services, the merge.
2. mypy, the rest — annotations missing (no-untyped-def 57, `dict` without args 50) and a few real
   defects: `app/services/name_matching.py:25,34` annotates `"callable[[T], str]"` (not a type:
   `Callable`), `app/services/ion/mock_provider.py:16…` passes `unit_cost="18.50"` (str) where the DTO
   declares `Decimal` — at runtime the mock carries a str into the margin.
3. ruff — `print` in `app/scripts/migrate_*.py`, `purge_demo_data.py` and the sync services;
   `datetime.utcnow` (deprecated, naive) in the sync services and models defaults; S105 on
   `app/config.py:26,30,36` are URL/path settings named `*token*` — false positives;
   `tests/test_customer_merge.py:83` `assert False`; `app/security.py:51` `raise unauthorized` without `from`.
4. eslint — un-handled promises in the pages/contexts (onClick handlers returning a Promise, effects
   calling async loaders); `src/api/client.ts` `any` from `res.json()`; a disable comment for
   a rule removed from typescript-eslint v8 (`src/i18n/LanguageContext.tsx:8`); `main.tsx:6` `!`.
5. **Microsoft auth files carry errors too:** `backend/app/security.py:51` (B904), `:23` (dict type-arg);
   `frontend/src/auth/AuthContext.tsx:19` (floating promise); `frontend/src/auth/msal.ts:3-5`
   (`?? ""` on env vars typed `string`).
6. **Secrets outside `.00-secrets/`:** `backend/.env` (git-ignored, never committed — checked
   `git log --all --diff-filter=A`) holds ION_REFRESH_TOKEN, NINJAONE_CLIENT_SECRET,
   ACRONIS_CLIENT_SECRET, SENTINELONE_API_TOKEN; `.00-secrets/` holds only its README;
   `docker-compose.yml` reads `./backend/.env`. `frontend/.env` holds only public values
   (Entra client id, tenant id, scope — they end up in the bundle by design).

7. **SECURITY — CRITICAL: a live NinjaOne credential in a tracked, published file.**
   `.claude/settings.local.json:25-26` — two permission rules holding a `curl` to
   `https://app.ninjarmm.com/oauth/token` with the real `client_id` and `client_secret` in clear.
   Introduced by `d7851b4` (2026-07-14, "Aggiunto il supporto a NinjaRmm"), present on `origin/main`;
   `origin` = github.com/ilsologheo00/BillingReport is **PUBLIC** (`gh repo view` → PUBLIC).
   `company` (Semantica-Srl, PRIVATE) not checked. The file is a per-developer file and is tracked.
   Only real remedy: rotate the NinjaOne client secret in the NinjaOne console (user action).

### Security review (2026-12-10, read-only, backend checked by grep — lsai has no Python plugin)
- HIGH — `react-router(-dom)` 6.30.4: npm audit 1 high + 1 moderate (open redirect GHSA-wrjc-x8rr-h8h6,
  ReDoS GHSA-x8j4-g9rr-8j87); low real impact (fixed routes only). Fix: `npm audit fix` within 6.x.
- MEDIUM — empty `ENTRA_ALLOWED_EMAILS` admits the whole tenant, B2B guests included
  (`security.py:54-55`): configuration, not code.
- MEDIUM — no startup check of Entra settings (empty tenant/client → app starts, every call 401).
- MEDIUM — `backend/requirements.txt` only `>=` pins, no lock; `pytest` in production deps;
  `frontend/Dockerfile` `npm install` instead of `npm ci`.
- MEDIUM — nginx: HTTP only on `0.0.0.0:8080`, no security headers, `server_tokens` on.
- LOW — internal exception text returned to the UI (`sync_service.py:121-125` + the other sync
  services, `routers/sync.py:23`), no `logger.exception`; no audit of who edits prices/POs/merges;
  `frontend/.dockerignore` lacks `.env`; f-string DDL in `app/scripts/migrate_*.py` (constants only,
  not exploitable); vendor URLs with account ids in error messages; `scripts/backup_db.sh` no `umask 077`.
- Fine — every router behind `get_current_user` except `/api/health`; JWT RS256 pinned, audience and
  v1/v2 issuers checked, JWKS cached; httpx timeouts everywhere, TLS verify on; no SSRF, no raw SQL;
  CORS single origin; backend container non-root; MSAL in sessionStorage; pip-audit clean.

### DOCS
- SQLAlchemy 2.0: `DeclarativeBase` + `Mapped[]`/`mapped_column()` is the typed declarative form;
  `declarative_base()` is legacy and untyped for mypy (SQLAlchemy 2.0 "ORM Declarative Models").
- typescript-eslint v8 removed `ban-types` (split into no-restricted-types, no-unsafe-function-type…).
- Python 3.12: `datetime.utcnow()` deprecated → `datetime.now(UTC)`.

### HYPOTHESIZE
**Hypothesis:** the gate was wired on 2026-12-10 onto code written before it, under no checker: the
code never met strict mypy, the ruff pack or the typescript-eslint type-checked rules. One cause
dominates mypy — the untyped `declarative_base()` + `Column` models; the rest are local defects
(missing annotations, print/utcnow, unhandled promises, a stale disable comment).
**Reasoning:** tsc/pytest/build pass (the code works), only the checkers fail; 177 mypy messages
name `Column[`; the eslint errors are two rules on the same pattern (async handlers in JSX/effects).
**Prediction:** after the fix `@gate-final` exits 0; the 16 backend tests still pass; the SQLite schema
created by `create_all` is identical before and after the models change (compared table by table);
no behavior of the Microsoft sign-in changes (`tests/test_auth.py` green before and after).

User decisions (DIAGNOSE, 2026-12-10):
- Auth files are cleaned like the others: "untouchable" means behavior, not code quality.
- Models move to SQLAlchemy 2.0 typed style (`DeclarativeBase`, `Mapped[]`, `mapped_column`).
- The whole `backend/.env` moves to `.00-secrets/backend.env`; config and docker-compose read it there.

## Verification
- [x] Bug reproduced
- [x] Cause found, hypothesis approved
- [x] Fix plan reviewed (plan.md)
- [ ] Fixed (/dev:j-cvm-exec-plan)
- [ ] Closed (/dev:j-close)

## Follow-ups (out of this fix)
- Live providers read vendor JSON by key instead of typed models (code-principles.md 3.7) → own task.
- Security MEDIUM not chosen for this fix: `ENTRA_ALLOWED_EMAILS` empty in production (config);
  startup validation of Entra settings; TLS in front of nginx (→ ?ProductionDeploy).
- Security LOW not chosen: audit of who edits prices/POs/merges; vendor URLs in error messages;
  f-string DDL in `app/scripts/migrate_*.py` (constants only).
- User action: rotate the NinjaOne client secret (published on the public origin since d7851b4).
