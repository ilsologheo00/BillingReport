§MBEL:5.0

[STATE]
@state::IDLE

[RECENT]
>wired::ai-agent{j-setup+j-new-project 2026-12-10}✓
>closed::bugfix/01-problemi-di-gate{2026-12-10, merged main e73597a}✓
@gate::@gate-final ✓{ruff+mypy+tsc+eslint+shellcheck+ast-grep+pytest 22+pip-audit+build}
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!MicrosoftAuth::BehaviorUntouchable{code cleanup allowed; flow+token validation+allowlist unchanged; test_auth.py proves}
