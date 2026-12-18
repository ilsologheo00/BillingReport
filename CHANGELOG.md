# Changelog

Every release of BillingReport, newest first. Versions follow [SemVer](https://semver.org/); the
procedure is in the README, section "Release".

## [1.0.0] - 2026-12-18

First versioned release.

### Added
- Customer detail: "Termine Sottoscrizione" / "Subscription term" column after "Fatturazione" — the
  subscription's commitment duration from StreamOne ION (`subscriptionBillingTerm`), shown as
  Mensile / Annuale / N anni / N mesi.
- The app version, reported by `GET /api/health` and shown in the sidebar footer.

### Changed
- Customer detail: "Fatturazione" shown as Mensile / Annuale instead of the raw ION value.
- Customer detail page wider (1400px, as the dashboard), so the license lines table needs no
  horizontal scroll.

### Deploy
- Run `python -m app.scripts.migrate_billing_term_column` in the backend container (adds
  `license_lines.billing_term`); the term fills in at the next ION sync.
