§MBEL:5.0

[STATE]
@state::DEVELOP
@feature::03-sync-all{←ui-ticket #4: Sync-all button in dashboard header+latest sync time+failed service red in sidebar+notification}
@branch::feature/03-sync-all
@plan::tasks/03-sync-all/plan.md{tddab, 5 blocks, reviewed ✓}

[RECENT]
>closed::feature/02-subscription-term{2026-12-18, merged main, tag v1.0.0, pushed origin+company; ui-ticket #1 #2 #3 resolved}✓
@release::v1.0.0{subscription term column+Fatturazione labels+wide customer page+version in /api/health and sidebar}
@gate::@gate-final ✓{2026-12-18; pytest 35+vitest 23+pip-audit+build}
>closed::bugfix/01-problemi-di-gate{2026-12-10, merged main e73597a}✓
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!Versioning::every push of main is a release{SemVer annotated tag vX.Y.Z; APP_VERSION backend/app/version.py = frontend/package.json (test_health enforces); CHANGELOG.md; push company main --follow-tags; README Release}
!MicrosoftAuth::BehaviorUntouchable{code cleanup allowed; flow+token validation+allowlist unchanged; test_auth.py proves}
