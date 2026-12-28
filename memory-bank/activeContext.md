§MBEL:5.0

[STATE]
@state::IDLE

[RECENT]
>closed::feature/04-mobile-layout{2026-12-28, merged main, tag v1.2.0, pushed origin+company; ui-ticket #6 #7 #8 resolved}✓
@release::v1.2.0{mobile: sidebar brand+icons/nav/compact sync rows; dashboard customers as accordion under 600px; CUSTOMER_COLUMNS shared by table+accordion; no migration}
@gate::@gate-final ✓{2026-12-28; pytest 44+vitest 63+pip-audit+build}
@config::.00-secrets/backend.env{git-crypt; backend/.env gone}
@models::SQLAlchemy 2.0 typed{Mapped[]+mapped_column; ¬Column style}
@deps::backend/requirements.lock pinned{regen: uv pip compile requirements.txt --universal --python-version 3.12 -o requirements.lock}

[DECISIONS]
!Versioning::every push of main is a release{SemVer annotated tag vX.Y.Z; APP_VERSION backend/app/version.py = frontend/package.json (test_health enforces); CHANGELOG.md; push company main --follow-tags; README Release}
!MicrosoftAuth::BehaviorUntouchable{code cleanup allowed; flow+token validation+allowlist unchanged; test_auth.py proves}
