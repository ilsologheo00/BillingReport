§MBEL:5.0

[STACK]
Backend::Python 3.12+FastAPI 0.166+SQLAlchemy 2.1{typed Mapped[]}+Pydantic 2.14+pydantic-settings+PyJWT{crypto}+httpx 0.29{pinned requirements.lock}
Storage::SQLite{dev backend/billing_report.db; prod /data volume}; schema←create_all+app/scripts/migrate_*.py{¬Alembic}
Frontend::React 18.3+TypeScript 5.9+Vite 5.4+react-router 7.18+@azure/msal-browser 5.30{pages lazy-loaded}
Deploy::docker-compose{backend python:3.12-slim uvicorn :8000; frontend nginx :8080→80}
BaseLibrary::none
Overlays::python{language,testing,tddab}+typescript{language,testing,tddab,react}

[SETUP]
Backend::backend/.venv{uv pip install -r requirements-dev.txt ← requirements.lock+pytest+httpx2}; uv run works on that venv{no pyproject.toml}
Frontend::npm install in frontend/
Config::.00-secrets/backend.env{backend, git-crypt; compose env_file}+frontend/.env{public VITE_* only}{←.env.example}
Secrets::git-crypt .00-secrets/{backend.env}; key in password manager; .claude/settings.local.json gitignored
MCP::lsai{own code}+xmp4{libraries}+cvm{plans}+ui-ticket-mcp{browser review panel, REVIEW_PORT 3201, .reviews/ gitignored}
UiTicket::ui-ticket-panel devDependency, loaded in main.tsx only if import.meta.env.DEV{¬dist ¬Docker}
!LicenseException::ui-ticket-panel CC-BY-NC-4.0 + ui-ticket-mcp unlicensed{dev-only; approved by user 2026-12-10, principles 6.4}

[COMMANDS]
Run backend::cd backend; uv run uvicorn app.main:app --reload --port 8000
Run frontend::cd frontend; npm run dev{:5173}
Tests::(cd backend && uv run pytest -x tests)+(cd frontend && npm test){Vitest 3, node env, src/**/*.test.ts}
Lint::@lint-backend+@lint-frontend+@lint-scripts+@lint-astgrep{j-settings.md}
GateFinal::j-settings.md @gate-final
Backup::scripts/backup_db.sh
Migrations::python -m app.scripts.migrate_<name>{inside backend container}

[GATE]
@2026-12-10::@gate-final ✓{after bugfix 01}
ruff.toml{project line: FastAPI Depends/Query… immutable calls}
eslint.pack.js{project: src/api/ linted, hand-written}
