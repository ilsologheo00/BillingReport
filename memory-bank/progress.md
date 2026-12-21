§MBEL:5.0

[ACTIVE]
@feature::03-sync-all{plan tasks/03-sync-all/plan.md, run-2612211500}
>01-latest-successful-sync-query ✓{services/sync_status_service.py latest_successful_sync_at → aware UTC|None; tests/db_helpers.py add_sync_log}
>02-last-success-endpoint ✓{GET /api/sync/last-success → LastSuccessfulSyncResponse{last_success_at aware UTC|null}; routers/sync.py}
>03-sync-outcome-logic ✓{frontend/src/sync/syncAll.ts: SYNC_SERVICES+labelOf+SyncOutcome+runServiceSync{reread status on failure}+runInSequence{sequential}+summarizeSyncAll}
>04-sidebar-failed-red ✓{useSyncSlice→runServiceSync+run():Promise<SyncOutcome>; components/syncItemStatus.ts replaces statusDot; .sidebar-sync-link-failed red; labels←labelOf}
>05-sync-all-control ✓{components/SyncAllControl.tsx in dash-band-top; sync/syncAllView.ts noticeOf+lastSuccessText+LastSuccessState; SyncContext syncAll+syncingAll+lastSuccess; api getLastSuccessfulSync; i18n syncAll.* en+it}
?VisualCheck{user in browser before /dev:j-close: button, pop-ups green+red, sidebar red}

[BLOCKERS]
!Deploy v1.0.0::server must run python -m app.scripts.migrate_billing_term_column in backend container{after pull; else customer detail fails on missing column}

[BACKLOG]{←bugfix 01 follow-ups, tasks/01-problemi-di-gate/bug-notes.md}
?LiveProviders→typed JSON models{code-principles 3.7}
?Security{ENTRA_ALLOWED_EMAILS in prod; Entra settings validated at startup; TLS before nginx; audit who edits prices/PO/merge}
?Verify in browser{react-router v7 + nginx CSP; nginx -t when Docker up}
?VerifyIonField{subscriptionBillingTerm from ION docs v3, ¬verified on our account; check after first prod sync}
