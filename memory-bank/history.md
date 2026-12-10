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
