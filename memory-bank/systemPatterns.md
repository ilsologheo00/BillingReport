§MBEL:5.0

[COMPONENTS]
backend/::FastAPI service{Python, app/}
  app/main.py::Composition{CORS frontend_origin+routers+create_all in lifespan+/api/health}
  app/config.py::Settings{pydantic-settings ← .00-secrets/backend.env{abs path}; per-vendor mode mock|live}
  app/database.py::Engine+SessionLocal+Base(DeclarativeBase)+get_db{Depends, Iterator[Session]}
  app/models.py::SQLAlchemy models{Mapped[]+mapped_column; Base(DeclarativeBase); timestamps utc_now() naive UTC ← app/timeutil.py}
  app/schemas.py::Pydantic DTOs{*Out,*Response}
  app/routers/*::HTTP layer{APIRouter prefix /api/<area>; Depends(get_db)+Depends(get_current_user)}
  app/services/*::Domain{sync, margin, customer merge, name matching}
  app/services/<vendor>/::Provider package{base.py Protocol+DTOs+<Vendor>ApiError; live_provider.py httpx; mock_provider.py deterministic; factory.py get_<vendor>_provider{settings.<vendor>_mode}}
  app/scripts/migrate_*.py::One-off schema migrations{sqlite3 ALTER TABLE ADD, idempotent, run by hand in container}
  app/security.py::get_current_user{Entra ID JWT RS256 via JWKS; v1+v2 issuers; allowlist}!BehaviorUntouchable
frontend/::React SPA{Vite, TypeScript}
  src/App.tsx::Routes{/login, /, /customers/:id, /ninjaone-mapping, /acronis-mapping, /sentinelone-mapping; RequireAuth}
  src/api/*::Hand-written fetch clients{apiFetch ← client.ts; types.ts}(¬generated)
  src/auth/*::MSAL redirect sign-in+AuthContext+RequireAuth!Untouchable
  src/pages/*::Dashboard+CustomerDetail+3 mapping pages
  src/components/*::Cells+charts+AppShell+SyncSidebarSection
  src/{i18n,theme,sync}/::Context providers{it|en; light|dark; sync status}
scripts/backup_db.sh::SQLite snapshot from container{keeps 14}

[ENTITIES]
Customer{ion id nullable+vendor tenant links+consolidate_license_lines}
LicenseLine{← ION sync; overwritten every sync}
SellPrice{unique(customer,sku); manual; ¬touched by sync}
PurchaseOrder{1:1 LicenseLine note}
CustomerMergeLog{merge+undo}
SyncLog|NinjaSyncLog|AcronisSyncLog|SentinelOneSyncLog{started_at,status,error}
NinjaOrgStat|AcronisOrgStat|SentinelOneOrgStat{vendor org → customer mapping+usage}

[MECHANISMS]
Strategy::Provider per vendor{Protocol; factory picks mock|live by settings}
SyncPipeline::log running → fetch provider → upsert → log done|failed{error surfaced in UI+/status; 502 on failed}
Consolidation::lines same (customer,sku) merged{weighted avg unit cost} unless customer opts out
NameMatching::normalize_name{lowercase,strip punctuation,drop Italian legal suffix} → unique index{ambiguous dropped}→auto-map vendor orgs
Margin::line_margin+totals{Decimal; price None → margin None}

[FLOWS]
Browser→MSAL redirect→access token→apiFetch Bearer→FastAPI get_current_user→router→service→SQLAlchemy→SQLite
Sync button→POST /api/<vendor>/sync→provider→DB→GET /status polled{SyncContext}
Prod::nginx{frontend :80, /api/ → backend:8000}+volume backend_data{/data/billing_report.db}

[CONVENTIONS]
Python::snake_case; routers thin, logic in services; errors→HTTPException{401,403,404,502}
TS::PascalCase components, one page per file; contexts expose use<X>() hook throwing outside provider
Errors frontend::ApiError{detail ← body.detail}; 401→redirect /login
