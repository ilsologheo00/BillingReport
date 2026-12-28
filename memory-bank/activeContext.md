§MBEL:5.0

[STATE]
@state::DEVELOP
@feature::04-mobile-layout{←ui-ticket #6 #7 #8: compact sync in sidebar+lang/theme/sign-out beside brand+customer list as accordion on mobile}
@branch::feature/04-mobile-layout
@plan::tasks/04-mobile-layout/plan.md{tddab, 2 blocks, reviewed ✓}

[RECENT]
>closed::feature/03-sync-all{2026-12-21, merged main, tag v1.1.0, pushed origin+company; ui-ticket #4 #5 resolved}✓
@release::v1.1.0{Sync-all button in dashboard header+latest successful sync time+green/red pop-ups+failed service red in sidebar; GET /api/sync/last-success; no migration}
@gate::@gate-final ✓{2026-12-21; pytest 44+vitest 53+pip-audit+build}
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!Versioning::every push of main is a release{SemVer annotated tag vX.Y.Z; APP_VERSION backend/app/version.py = frontend/package.json (test_health enforces); CHANGELOG.md; push company main --follow-tags; README Release}
!MicrosoftAuth::BehaviorUntouchable{code cleanup allowed; flow+token validation+allowlist unchanged; test_auth.py proves}
