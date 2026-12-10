§MBEL:5.0

[STACK]
Backend::Python 3.12+FastAPI 0.139+SQLAlchemy 2.0{legacy Column style}+Pydantic 2.13+pydantic-settings+PyJWT 2.13{crypto}+httpx 0.28
Storage::SQLite{dev backend/billing_report.db; prod /data volume}; schema←create_all+app/scripts/migrate_*.py{¬Alembic}
Frontend::React 18.3+TypeScript 5.9+Vite 5.4+react-router 6+@azure/msal-browser 5.30
Deploy::docker-compose{backend python:3.12-slim uvicorn :8000; frontend nginx :8080→80}
BaseLibrary::none
Overlays::python{language,testing,tddab}+typescript{language,testing,tddab,react}

[SETUP]
Backend::backend/.venv{pip -r requirements-dev.txt}; uv run works on that venv{no pyproject.toml}
Frontend::npm install in frontend/
Config::backend/.env+frontend/.env{←.env.example}; Entra+vendor credentials there(?move→.00-secrets)
Secrets::git-crypt .00-secrets/{set up 2026-12-10, empty}; key in password manager
MCP::lsai{own code}+xmp4{libraries}+cvm{plans}

[COMMANDS]
Run backend::cd backend; uv run uvicorn app.main:app --reload --port 8000
Run frontend::cd frontend; npm run dev{:5173}
Tests::(cd backend && uv run pytest -x tests){16 tests ✓}; frontend¬tests{Vitest to add}
Lint::@lint-backend+@lint-frontend+@lint-scripts+@lint-astgrep{j-settings.md}
GateFinal::j-settings.md @gate-final
Backup::scripts/backup_db.sh
Migrations::python -m app.scripts.migrate_<name>{inside backend container}

[GATE]
@2026-12-10::ruff#44✗{print#21,utcnow#18,S105#3}+mypy#357✗+eslint#35✗{promises}; tsc✓ shellcheck✓ ast-grep✓ pytest✓ pip-audit✓
ruff.toml{project line: FastAPI Depends/Query… immutable calls}
eslint.pack.js{project: src/api/ linted, hand-written}
