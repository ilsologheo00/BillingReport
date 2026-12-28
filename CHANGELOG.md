# Changelog

Every release of BillingReport, newest first. Versions follow [SemVer](https://semver.org/); the
procedure is in the README, section "Release".

## [1.2.0] - 2026-12-28

### Changed
- Mobile (under 760px): the sidebar is now three compact rows.
  - The brand, with language, theme and sign-out as icons on its right.
  - The navigation.
  - The four sync buttons side by side, each with its status dot (red when the last sync failed),
    instead of stacked.
- Mobile (under 600px): the dashboard customers are a list instead of one card per customer with
  every column. Each row shows the name and the margin. Tapping a row opens, with an animation and one
  customer at a time, the other fields and an "Open details" link to the customer page.

### Deploy
- No migration.

## [1.1.0] - 2026-12-21

### Added
- Dashboard: "Sincronizza tutto" / "Sync all" button in the header. It syncs ION, NinjaOne, Acronis
  and SentinelOne one after another and does not stop when one fails. Below it, the time of the
  latest successful sync across all services.
- At the end of a full sync, a green pop-up when every service succeeded (it closes by itself after
  5 s), or a red one listing each failed service with its error, which stays until closed.
- `GET /api/sync/last-success`: the latest successful sync of any service, as a UTC instant.

### Changed
- Sidebar: a service whose last sync failed is shown in red (name, icon and dot) right after the
  failure, not only after a reload, until its next successful sync.

### Deploy
- No migration.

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
