§MBEL:5.0

[STATE]
@state::DEVELOP
@feature::02-subscription-term
@branch::feature/02-subscription-term
@task::tasks/02-subscription-term/notes.md
@plan::tasks/02-subscription-term/plan.md
@block::06-ui-term-version-width ✓{all 6 blocks done; next FINAL REVIEW then /dev:j-close}

[FOCUS]
©Giacomo>requested::ui-ticket customers/50{#1 subscription term column after Fatturazione; #2 wider customer page ¬horizontal scroll}
©User>decided::term::commitmentDuration{¬start/end period}
©User>decided::Versioning{SemVer annotated tag vX.Y.Z on main push+version in package.json+backend /api/health+CHANGELOG.md; ¬GitHub Release; first::1.0.0}

[RECENT]
>closed::bugfix/01-problemi-di-gate{2026-12-10, merged main e73597a}✓
@gate::@gate-final ✓{ruff+mypy+tsc+eslint+shellcheck+ast-grep+pytest 22+pip-audit+build}
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!MicrosoftAuth::BehaviorUntouchable{code cleanup allowed; flow+token validation+allowlist unchanged; test_auth.py proves}
