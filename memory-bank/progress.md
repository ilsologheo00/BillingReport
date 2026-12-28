§MBEL:5.0

[ACTIVE]
@feature::04-mobile-layout{plan tasks/04-mobile-layout/plan.md, run-2612281600}
>01-customer-columns ✓{components/customerColumns.tsx CUSTOMER_COLUMNS (10 fields after name); DashboardPage table built from it}
>02-mobile-layout ✓{components/CustomerAccordion.tsx+accordionState.ts nextOpenId; DashboardPage accordion under 600px, table .dash-ledger-scroll hidden; AppShell footer text in .sidebar-link-text (sr-only under 760px); sidebar rows brand+icons/nav/sync compact; i18n dashboard.table.openDetail}
>VisualCheck ✓{user, 2026-12-28; ui-ticket #6 #7 #8 resolved}

[BLOCKERS]
!Deploy v1.0.0::server must run python -m app.scripts.migrate_billing_term_column in backend container{after pull; else customer detail fails on missing column}

[BACKLOG]{←bugfix 01 follow-ups, tasks/01-problemi-di-gate/bug-notes.md}
?LiveProviders→typed JSON models{code-principles 3.7}
?Security{ENTRA_ALLOWED_EMAILS in prod; Entra settings validated at startup; TLS before nginx; audit who edits prices/PO/merge}
?Verify in browser{react-router v7 + nginx CSP; nginx -t when Docker up}
?VerifyIonField{subscriptionBillingTerm from ION docs v3, ¬verified on our account; check after first prod sync}
?NaiveUtcTimestamps{sync log started_at/finished_at serialized without offset → sidebar tooltips show UTC as local time (-1h winter); fix: aware UTC in *SyncLogResponse; ←03-sync-all declared pre-existing}
