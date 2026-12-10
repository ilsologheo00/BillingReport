§MBEL:5.0

[STATE]
@state::DEVELOP
@plan::tasks/01-problemi-di-gate/plan.md
@bug::01-problemi-di-gate
@branch::bugfix/01-problemi-di-gate

[RECENT]
>wired::ai-agent{j-setup+j-new-project 2026-12-10}✓
>opened::bugfix/01-problemi-di-gate{2026-12-10}
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@gate::backend ruff+mypy ✓{block 08}; frontend tsc+eslint ✓{block 10}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!MicrosoftAuth::Untouchable{only test}
