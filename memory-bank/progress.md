§MBEL:5.0

[ACTIVE]
@feature::02-subscription-term{plan tasks/02-subscription-term/plan.md, 6 blocks, cvm run-2612181200}
✓01-app-version{APP_VERSION 1.0.0 app/version.py+FastAPI version+/api/health version+startup log+package.json 1.0.0+CHANGELOG+README Release; tests/test_health.py 5}
✓02-ion-billing-term{IonLicenseLineDTO.billing_term ← subscriptionBillingTerm; mock P1M|P12M|P36M; tests/test_ion_providers.py 3}
✓03-store-billing-term{LicenseLine.billing_term+consolidation first+sync copy; app/scripts/migrate_billing_term_column.py (run at deploy); tests test_sync 3+test_migrations 1}
✓04-api-billing-term{LicenseLineOut.billing_term on GET /api/customers/{id}; test_customers_report 1}
✓05-billing-labels{src/billing/billingLabels.ts formatBillingTerm+formatBillingCycle; i18n keys billing.*+billingTerm+nav.version; Vitest 3 added (npm test), j-settings @test-fast+@gate-final include it; 20 tests}
✓06-ui-term-version-width{TS LicenseLine.billing_term+Health; api/health.ts; components/AppVersion.tsx in sidebar footer; CustomerDetailPage term column+Fatturazione via billingLabels+page-wide; CSS --page-wide-max 1400px; types.test.ts 3}

[BLOCKERS]
@none

[BACKLOG]{←bugfix 01 follow-ups, tasks/01-problemi-di-gate/bug-notes.md}
?LiveProviders→typed JSON models{code-principles 3.7}
?Security{ENTRA_ALLOWED_EMAILS in prod; Entra settings validated at startup; TLS before nginx; audit who edits prices/PO/merge}
?Verify in browser{react-router v7 + nginx CSP; nginx -t when Docker up}
?VerifyIonField{subscriptionBillingTerm from ION docs v3, ¬verified on our account; check after first prod sync}
