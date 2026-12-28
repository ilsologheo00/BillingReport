§MBEL:5.0

# History

## Today
(empty - completed tasks go here)

## 2026-12-10 — bugfix/01-problemi-di-gate
@state::CLOSE
@plan::tasks/01-problemi-di-gate/plan.md
@bug::01-problemi-di-gate
@branch::bugfix/01-problemi-di-gate
>opened::bugfix/01-problemi-di-gate{2026-12-10}
!MicrosoftAuth::Untouchable{only test}
@gate::backend ruff+mypy ✓{block 08}; frontend tsc+eslint ✓{block 10}
@task::bugfix/01-problemi-di-gate{plan tasks/01-problemi-di-gate/plan.md, 12 blocks, CVM run-2612101500}
>01-untrack-local-settings✓{NinjaOne creds removed from .claude/settings.local.json; file untracked+gitignored}
>02-env-into-secrets✓{backend/.env→.00-secrets/backend.env encrypted; config.py env_file abs path; compose+README; token urls→HttpUrl, cache path→Path (S105)}
>03-typed-models✓{Base(DeclarativeBase)+Mapped[]/mapped_column; app/timeutil.py utc_now naive UTC; schema DDL identical (schema-before/after.sql); mypy 357→189}
>04-services-ruff-clean✓{utcnow→utc_now in 5 services; print→logging in 8 scripts (basicConfig in __main__); pytest warnings 160→11}
>05-sync-generic-errors✓{except Exception→logger.exception+generic message in 4 sync services; 5 tests in test_sync.py; suite 21✓}
>06-mypy-services-providers✓{app/services mypy 0; live providers JSON body narrowed to dict at boundary; mock unit_cost Decimal; Acronis sums typed Decimal; suite 22✓}
>07-mypy-routers-app✓{app/ mypy 0; routers typed (ORM return + response_model); AcronisOrgStatOut.from_row (one builder); security.py: from exc+dict[str,str]+str(name) only}
>08-mypy-ruff-tests✓{BACKEND GATE GREEN ruff+mypy; tests typed+tests/db_helpers.reloaded; schemas ConfigDict; main lifespan; pytest warnings 11→1 (starlette httpx→httpx2, add in 09)}
>09-backend-pinned-deps✓{requirements.lock (uv pip compile --universal, 30 pins); Dockerfile+pip-audit use lock; dev=-r lock+pytest+httpx2 (0 warnings); SQLAlchemy 2.0→2.1.10, FastAPI 0.166, schema DDL still identical}
>10-frontend-eslint-clean✓{FRONTEND GATE GREEN; void handlers; vite-env optional; client.ts unknown body; main.tsx root check; App.tsx lazy pages (bundle 512→478kB, 0 build warnings); auth: only void in AuthContext}
>11-react-router-advisory✓{no patched 6.x → user approved v7; react-router-dom 7.18.7; npm audit 0; no source change; plan block 11 rewritten+committed, CVM restarted run-2612101830}
>12-nginx-docker-hardening✓{nginx server_tokens off + nosniff/DENY/no-referrer/CSP (+frame-src login.microsoftonline.com for MSAL silent renewal); npm ci; .env in .dockerignore; umask 077 backup; nginx -t NOT run (Docker down) → syntax checked by reading}
Backend::Python 3.12+FastAPI 0.139+SQLAlchemy 2.0{legacy Column style}+Pydantic 2.13+pydantic-settings+PyJWT 2.13{crypto}+httpx 0.28
Frontend::React 18.3+TypeScript 5.9+Vite 5.4+react-router 6+@azure/msal-browser 5.30
Backend::backend/.venv{pip -r requirements-dev.txt}; uv run works on that venv{no pyproject.toml}
Config::backend/.env+frontend/.env{←.env.example}; Entra+vendor credentials there(?move→.00-secrets)
Secrets::git-crypt .00-secrets/{set up 2026-12-10, empty}; key in password manager
Tests::(cd backend && uv run pytest -x tests){16 tests ✓}; frontend¬tests{Vitest to add}
@2026-12-10::ruff#44✗{print#21,utcnow#18,S105#3}+mypy#357✗+eslint#35✗{promises}; tsc✓ shellcheck✓ ast-grep✓ pytest✓ pip-audit✓
  app/models.py::SQLAlchemy models{Column style ¬Mapped}
?CleanLintGate{ruff+mypy backend, eslint frontend; auth files excluded¬edited}
!MicrosoftAuth::Untouchable{¬change ¬refactor; only test}
  ←User 2026-12-10
  app/main.py::Composition{CORS frontend_origin+routers+create_all on startup+/api/health}
  app/config.py::Settings{pydantic-settings ← .env; per-vendor mode mock|live}
  app/database.py::Engine+SessionLocal+Base{declarative}+get_db{Depends}
  app/security.py::get_current_user{Entra ID JWT RS256 via JWKS; v1+v2 issuers; allowlist}!Untouchable

## 2026-12-18 — 02-subscription-term
@feature::02-subscription-term
@branch::feature/02-subscription-term
@task::tasks/02-subscription-term/notes.md
@plan::tasks/02-subscription-term/plan.md
@block::06-ui-term-version-width ✓{all 6 blocks done; next FINAL REVIEW then /dev:j-close}
©Giacomo>requested::ui-ticket customers/50{#1 subscription term column after Fatturazione; #2 wider customer page ¬horizontal scroll}
©User>decided::term::commitmentDuration{¬start/end period}
©User>decided::Versioning{SemVer annotated tag vX.Y.Z on main push+version in package.json+backend /api/health+CHANGELOG.md; ¬GitHub Release; first::1.0.0}
@feature::02-subscription-term{plan tasks/02-subscription-term/plan.md, 6 blocks, cvm run-2612181200}
✓01-app-version{APP_VERSION 1.0.0 app/version.py+FastAPI version+/api/health version+startup log+package.json 1.0.0+CHANGELOG+README Release; tests/test_health.py 5}
✓02-ion-billing-term{IonLicenseLineDTO.billing_term ← subscriptionBillingTerm; mock P1M|P12M|P36M; tests/test_ion_providers.py 3}
✓03-store-billing-term{LicenseLine.billing_term+consolidation first+sync copy; app/scripts/migrate_billing_term_column.py (run at deploy); tests test_sync 3+test_migrations 1}
✓04-api-billing-term{LicenseLineOut.billing_term on GET /api/customers/{id}; test_customers_report 1}
✓05-billing-labels{src/billing/billingLabels.ts formatBillingTerm+formatBillingCycle; i18n keys billing.*+billingTerm+nav.version; Vitest 3 added (npm test), j-settings @test-fast+@gate-final include it; 20 tests}
✓06-ui-term-version-width{TS LicenseLine.billing_term+Health; api/health.ts; components/AppVersion.tsx in sidebar footer; CustomerDetailPage term column+Fatturazione via billingLabels+page-wide; CSS --page-wide-max 1400px; types.test.ts 3}
>closed::feature/02-subscription-term{merged main, tag v1.0.0, pushed origin+company}✓
[FOCUS]
@gate::@gate-final ✓{ruff+mypy+tsc+eslint+shellcheck+ast-grep+pytest 22+pip-audit+build}
@none

## 2026-12-21 — 03-sync-all
@feature::03-sync-all{←ui-ticket #4: Sync-all button in dashboard header+latest sync time+failed service red in sidebar+notification}
@branch::feature/03-sync-all
@plan::tasks/03-sync-all/plan.md{tddab, 5 blocks, reviewed ✓}
>closed::feature/02-subscription-term{2026-12-18, merged main, tag v1.0.0, pushed origin+company; ui-ticket #1 #2 #3 resolved}✓
@release::v1.0.0{subscription term column+Fatturazione labels+wide customer page+version in /api/health and sidebar}
@gate::@gate-final ✓{2026-12-18; pytest 35+vitest 23+pip-audit+build}
>closed::bugfix/01-problemi-di-gate{2026-12-10, merged main e73597a}✓
@feature::03-sync-all{plan tasks/03-sync-all/plan.md, run-2612211500}
>01-latest-successful-sync-query ✓{services/sync_status_service.py latest_successful_sync_at → aware UTC|None; tests/db_helpers.py add_sync_log}
>02-last-success-endpoint ✓{GET /api/sync/last-success → LastSuccessfulSyncResponse{last_success_at aware UTC|null}; routers/sync.py}
>03-sync-outcome-logic ✓{frontend/src/sync/syncAll.ts: SYNC_SERVICES+labelOf+SyncOutcome+runServiceSync{reread status on failure}+runInSequence{sequential}+summarizeSyncAll}
>04-sidebar-failed-red ✓{useSyncSlice→runServiceSync+run():Promise<SyncOutcome>; components/syncItemStatus.ts replaces statusDot; .sidebar-sync-link-failed red; labels←labelOf}
>05-sync-all-control ✓{components/SyncAllControl.tsx in dash-band-top; sync/syncAllView.ts noticeOf+lastSuccessText+LastSuccessState; SyncContext syncAll+syncingAll+lastSuccess; api getLastSuccessfulSync; i18n syncAll.* en+it}
>VisualCheck ✓{user, 2026-12-21; ui-ticket #5 alignment fixed a7c333e; #4 #5 resolved}

## 2026-12-28 — 04-mobile-layout
@feature::04-mobile-layout{←ui-ticket #6 #7 #8: compact sync in sidebar+lang/theme/sign-out beside brand+customer list as accordion on mobile}
@branch::feature/04-mobile-layout
@plan::tasks/04-mobile-layout/plan.md{tddab, 2 blocks, reviewed ✓}
>closed::feature/03-sync-all{2026-12-21, merged main, tag v1.1.0, pushed origin+company; ui-ticket #4 #5 resolved}✓
@release::v1.1.0{Sync-all button in dashboard header+latest successful sync time+green/red pop-ups+failed service red in sidebar; GET /api/sync/last-success; no migration}
@gate::@gate-final ✓{2026-12-21; pytest 44+vitest 53+pip-audit+build}
@feature::04-mobile-layout{plan tasks/04-mobile-layout/plan.md, run-2612281600}
>01-customer-columns ✓{components/customerColumns.tsx CUSTOMER_COLUMNS (10 fields after name); DashboardPage table built from it}
>02-mobile-layout ✓{components/CustomerAccordion.tsx+accordionState.ts nextOpenId; DashboardPage accordion under 600px, table .dash-ledger-scroll hidden; AppShell footer text in .sidebar-link-text (sr-only under 760px); sidebar rows brand+icons/nav/sync compact; i18n dashboard.table.openDetail}
>VisualCheck ✓{user, 2026-12-28; ui-ticket #6 #7 #8 resolved}
