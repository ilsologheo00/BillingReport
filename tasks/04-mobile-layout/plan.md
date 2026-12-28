# TDDAB Plan: 04-mobile-layout — mobile dashboard and sidebar
**Date:** 2026-12-28

<mission>
## Goal
BillingReport is an internal web app: a FastAPI backend and a React 18 + TypeScript 5.9 + Vite SPA
(`frontend/`). It reports licenses, cost, price and margin per customer. This plan changes **only the
frontend**, and only on small screens (ui-tickets #6, #7, #8). The desktop look stays as it is.

What it delivers:
1. **Sidebar, under 760px.** Row 1: the brand (mark "BR" + "BillingReport" + version) on the left, and
   the language / theme / sign-out buttons as **icons only** on the right. Their text stays as the
   accessible name, visually hidden like `.sr-only`. Row 2: the navigation links. Row 3: the four
   sync buttons (ION, NinjaOne, Acronis, SentinelOne) **compact, on one row**, each with icon + name +
   status dot. A failed service stays red (03's `sidebar-sync-link-failed`).
2. **Dashboard customers, under 600px.** The table is hidden. In its place there is an **accordion
   list**:
   - each closed row shows the customer name and its `MarginBadge`;
   - tapping a row opens, with a height animation, a panel with the other fields (all the table columns
     except the name and the margin) and a link "Apri dettaglio" / "Open details" to
     `/customers/:id`;
   - one customer is open at a time, and tapping the open row closes it;
   - search and empty messages work as for the table;
   - the row is a `<button>` with `aria-expanded` and `aria-controls`; a closed panel is
     `visibility: hidden`, so it is out of the tab order and away from screen readers;
   - the animation follows `prefers-reduced-motion`, which the global rule already handles.
   Above 600px the accordion is `display: none` and the table is as today.
3. New text `dashboard.table.openDetail` in English and Italian.

## Architecture (stays true for the whole execution)
- `frontend/src/pages/DashboardPage.tsx` loads `customers: CustomerSummary[]` (`getCustomers`), filters
  them by `search` into `filteredCustomers`, and renders `table.data-table.dash-ledger` inside
  `div.table-scroll`. It shows `SkeletonTable` while loading and an empty row with
  `dashboard.table.empty` / `dashboard.table.noMatches`.
- `CustomerSummary` (`frontend/src/api/types.ts`): `id`, `name`, `ion_customer_id`, `total_cost`,
  `total_price`, `total_margin`, `margin_pct`, `line_count`, `device_count`, `mobile_count`,
  `sentinelone_count`, `backup_used_bytes`, `backup_total_bytes`, `backup_server_count`,
  `backup_workstation_count`, `backup_vm_count`, `backup_mailboxes_count` (numbers or strings,
  nullable as declared there).
- Cells, reused as they are, in `frontend/src/components/`: `MoneyCell({value})`,
  `MarginBadge({margin, marginPct})`, `BytesCell({value})`,
  `MachineBreakdownCell({serverCount, workstationCount, vmCount})`, `MailboxCoverageCell({backedUp})`.
  The last three call `useLanguage()` (a React context).
- Icons: `frontend/src/components/icons.tsx` (`DeviceIcon`, `SmartphoneIcon`, `ShieldIcon`,
  `CloudIcon`, `GlobeIcon`, `MoonIcon`, `SunIcon`, `SignOutIcon`, `RefreshIcon`; they take SVG props
  such as `width`, `height`, `style`).
- `frontend/src/components/AppShell.tsx`: `aside.sidebar` > `div.sidebar-brand`, `nav.sidebar-nav`,
  `<SyncSidebarSection />` (`div.sidebar-section` with label `p.sidebar-section-label`, 4
  `button.sidebar-link.sidebar-sync-link`, an optional `span.error-text`), and `div.sidebar-footer`
  with 3 `button.sidebar-link` (icon + text). **Sign-in/sign-out are untouchable** (`src/auth/*`,
  `useAuth().signOut`): only the markup inside the sign-out button may change, never its handler.
- i18n: `frontend/src/i18n/translations.ts` exports `translations = { en, it } as const satisfies
  Record<Lang, Record<string, string>>`, `Lang` and `TranslationKey` (the keys of `en`).
  `useLanguage()` gives `{ t, lang, toggle }`.
- Styles: one file, `frontend/src/styles.css`. `.sr-only` (around line 83). The sidebar rules
  (`.sidebar`, `.sidebar-brand`, `.sidebar-nav`, `.sidebar-footer`, `.sidebar-section`,
  `.sidebar-link`, `.sync-dot`) are around lines 115-300. `@media (max-width: 760px)` is around line
  291: sidebar in a row with wrap. `@media (pointer: coarse)` sets `min-height: 44px` on buttons and on
  `.sidebar-link`. `@media (max-width: 600px)` is around line 1330: `table.data-table` becomes stacked
  cards. `@media (prefers-reduced-motion: reduce)` zeroes all animations and transitions. Colour tokens:
  `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--accent`, `--accent-soft`,
  `--negative`, `--shadow-sm`.
- Frontend tests: Vitest 3, **node environment** (no jsdom), `src/**/*.test.{ts,tsx}` beside their
  code. **No component is rendered in tests**: anything that calls `useLanguage()` needs its provider,
  and `src/auth/*` loads MSAL, which needs `window`. What is tested is pure logic and data. Style of
  tests: `frontend/src/billing/billingLabels.test.ts` (`describe`/`test`/`test.each`). tsconfig `lib` is
  ES2020.
- The backend is not touched. No API change.

## Shared Capabilities
| Capability (what it does) | Owner (path + symbol) | Consumed by |
|---|---|---|
| The customer fields of the dashboard (label key, header icon, numeric or not, how the value shows) | `frontend/src/components/customerColumns.tsx: CUSTOMER_COLUMNS`, `CustomerColumn` — NEW (block 01) | table in `DashboardPage` (block 01), `CustomerAccordion` (block 02) |
| Format money, margin, bytes, machines, mailboxes of a customer | `MoneyCell`, `MarginBadge`, `BytesCell`, `MachineBreakdownCell`, `MailboxCoverageCell` in `frontend/src/components/` — EXISTS | `CUSTOMER_COLUMNS` (block 01), accordion row (block 02) |
| Filter customers by search; empty / no-results text | `filteredCustomers`, `dashboard.table.empty` / `noMatches` in `DashboardPage.tsx` — EXISTS | table, `CustomerAccordion` (block 02) |
| Visually hide text and keep it accessible | `.sr-only` in `frontend/src/styles.css` — EXISTS | block 02 (footer texts on mobile) |

## Design principles
- KISS: the desktop/mobile switch is CSS (the two existing media queries), not a JS hook; the
  animation is a CSS transition, with no library.
- DRY: a customer's fields are defined once in `CUSTOMER_COLUMNS`, and both the table and the accordion
  read it.
- SRP: `customerColumns.tsx` defines the fields; `CustomerAccordion` owns open/close; `DashboardPage`
  owns the data and the search; `customerAccordion.ts` holds the only transition.
- OCP: a new customer field is one entry in `CUSTOMER_COLUMNS`, and both views show it without being
  edited.
- LSP: no subtypes in this plan — not applicable.
- ISP: `CustomerAccordion` takes only `customers` and `emptyText`, not the page's state.
- DIP: `CustomerAccordion` does not call the API; it receives the already filtered data.
- principles 2.1 / 3.2: the cells, the search, `.sr-only` and 03's sync section are reused, never
  rewritten.

## Code rules
- A RED test fails: it does not compile, because what it uses does not exist yet, or it runs and fails. Run it and read the result — do not work it out. A test that passes is not a RED: change its data (a date, an id, an input), never its assertions, run it again, and name it in the answer. Nothing is written to make a RED compile: no stand-in type, no local interface, no cast, no edit of generated code — testing-principles.md 1.1, 2.1
- The plan ends with 0 errors and 0 warnings. Nothing is pre-existing: what is problematic is declared in this mission; any other failure met during the execution — a test, a warning, the environment — is fixed in FIX with Protocol D — principles.md 6.1
- GREEN, EXECUTE and FIX: write the code, build it, run the focused tests, and fix what the compiler, the analyzers and the tests report. Do not simulate them in the reasoning: a red build costs seconds, a long reasoning costs minutes — principles.md 7.1
- A closed set or a state is a type, not loose booleans: the accordion has one `openId: number | null` — code-principles.md 2.1, 3.3
- Rules as data: the customer fields are a list the views read, not markup written twice — code-principles.md 1.2, 2.5
- No type assertion: no `as`, no `!` — overlays/typescript/language.md §3, code-principles.md 3.3
- UI state lives in the component that owns it (`openId` in `CustomerAccordion`); API data stays where it was fetched (`DashboardPage`) — branches/frontend.md 4
- Function components and the rules of hooks; list items have stable keys (`customer.id`, `column.key`) — overlays/typescript/react.md
- Accessibility: an interactive row is a `<button type="button">` with `aria-expanded` and `aria-controls`; a hidden control keeps an accessible name — branches/frontend.md 5 (every state reaches the user)
- The sign-in/sign-out behaviour is untouchable: no change to `src/auth/*` or to any `onClick` of the sidebar footer — project constraint (productContext MicrosoftAuth)
- Tests: one behaviour per test, named for it, test data as named constants, no rendering of components — testing-principles.md 1.3, 1.4, 5.2

## Commands
Every command runs from the repository root; one that needs another folder runs in a subshell — `(cd web && npm test)` — so the next one still starts from the root.
- Frontend gate: `(cd frontend && npm run check)`
- ast-grep gate: `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'`
- Fast tests: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)`
- No criterion of this plan needs a running service: the layout at 360-760px is checked by the user in the browser (sign-in is Microsoft Entra, which an agent cannot complete) before `/dev:j-close`.
</mission>

<block id="01-customer-columns">
## TDDAB-1: Define the dashboard customer columns once and build the table from them

<intro>
Delivers the shared capability "the customer fields of the dashboard". Today each field is written
twice in `frontend/src/pages/DashboardPage.tsx`: once as a `th` in the `thead`, once as a `td` with a
`data-label`. The inventory found no shared definition. This block extracts it, so the accordion of
block 02 reads the same list.

State of the table today, the order to keep: customer (a `Link` to `/customers/${c.id}`, with
`title={t("dashboard.table.ninjaOnlyTooltip")}` when `!c.ion_customer_id`) — then 10 columns:
1. `lines`: label `dashboard.table.lines`, numeric, `c.line_count`
2. `cost`: `common.totalCost`, numeric, `<MoneyCell value={c.total_cost} />`
3. `price`: `common.totalPrice`, numeric, `<MoneyCell value={c.total_price} />`
4. `margin`: `common.margin`, numeric, `<MarginBadge margin={c.total_margin} marginPct={c.margin_pct} />`
5. `devices`: `dashboard.table.devices`, numeric, icon `DeviceIcon`, `c.device_count ?? "—"`
6. `mobile`: `common.mobileDevices`, numeric, icon `SmartphoneIcon`, `c.mobile_count ?? "—"`
7. `sentinelone`: `common.sentinelone`, numeric, icon `ShieldIcon`, `c.sentinelone_count ?? "—"`
8. `backup`: `common.backupUsedTotal`, numeric, icon `CloudIcon`, `<BytesCell used/> / <BytesCell total/>` when
   `c.backup_used_bytes !== null`, else `"—"`
9. `machines`: `dashboard.table.machines`, not numeric, `<MachineBreakdownCell serverCount={c.backup_server_count} workstationCount={c.backup_workstation_count} vmCount={c.backup_vm_count} />`
10. `mailboxes`: `common.mailboxes`, numeric, `<MailboxCoverageCell backedUp={c.backup_mailboxes_count} />`
Header icons are rendered `width={13} height={13} style={{ verticalAlign: "-2px" }}` before the label.
The empty row uses `colSpan={11}`.

Files:
- New `frontend/src/components/customerColumns.tsx`.
- `frontend/src/pages/DashboardPage.tsx`: `thead` and `tbody` built from `CUSTOMER_COLUMNS` after the
  customer column. Same HTML output as today: classes `num`, `data-label`, icons, `colSpan`. The imports
  that move into `customerColumns.tsx` are removed from the page (`BytesCell`, `MailboxCoverageCell`,
  `MachineBreakdownCell`, `DeviceIcon`, `SmartphoneIcon`, `CloudIcon`). `MoneyCell`, `formatMoney`,
  `MarginBadge` and `ShieldIcon` stay if the page still uses them elsewhere (charts, statement); check
  with the compiler.
- Test file `frontend/src/components/customerColumns.test.ts`. It imports `CUSTOMER_COLUMNS` (a `.tsx`
  module that imports components; importing does not render them, and none of them imports
  `src/auth/*` or `src/api/client.ts`) and `translations` from `frontend/src/i18n/translations.ts`.
Focused run: `(cd frontend && npx vitest run --bail=1 src/components/customerColumns.test.ts -t "<test>")`.
</intro>

<red>
- test: CUSTOMER_COLUMNS lists the keys lines, cost, price, margin, devices, mobile, sentinelone, backup, machines, mailboxes in this order — fails now: `src/components/customerColumns.tsx` does not exist
- test: each column's label key is the one the table uses today (lines → dashboard.table.lines, cost → common.totalCost, price → common.totalPrice, margin → common.margin, devices → dashboard.table.devices, mobile → common.mobileDevices, sentinelone → common.sentinelone, backup → common.backupUsedTotal, machines → dashboard.table.machines, mailboxes → common.mailboxes) — fails now: the module does not exist
- test: every column's label key has a non-empty text in both en and it — fails now: the module does not exist
- test: every column is numeric except machines — fails now: the module does not exist
</red>

### Implementation
```tsx
// frontend/src/components/customerColumns.tsx
import type { ComponentType, ReactNode, SVGProps } from "react";
import type { CustomerSummary } from "../api/types";
import type { TranslationKey } from "../i18n/translations";

export type CustomerColumnKey =
  | "lines" | "cost" | "price" | "margin" | "devices" | "mobile" | "sentinelone" | "backup" | "machines" | "mailboxes";

export interface CustomerColumn {
  readonly key: CustomerColumnKey;
  readonly labelKey: TranslationKey;
  /** Shown before the label in the table header. */
  readonly icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Right-aligned number column (class "num"). */
  readonly numeric: boolean;
  readonly render: (customer: CustomerSummary) => ReactNode;
}

/** The dashboard's customer fields after the name, in table order: read by the table and by the mobile accordion. */
export const CUSTOMER_COLUMNS: readonly CustomerColumn[];
// the 10 entries of the intro, render bodies moved verbatim from today's <td>s

// frontend/src/pages/DashboardPage.tsx
// thead: <th>{customer}</th> then CUSTOMER_COLUMNS.map(col => <th key={col.key} className={col.numeric ? "num" : undefined}>{col.icon && <col.icon width={13} height={13} style={{ verticalAlign: "-2px" }} />}{col.icon && " "}{t(col.labelKey)}</th>)
// tbody row: customer <td> unchanged, then CUSTOMER_COLUMNS.map(col => <td key={col.key} className={col.numeric ? "num" : undefined} data-label={t(col.labelKey)}>{col.render(c)}</td>)
// empty row: colSpan={CUSTOMER_COLUMNS.length + 1}
```
Header icon: `const Icon = col.icon;` then `{Icon && <Icon width={13} height={13} style={{ verticalAlign: "-2px" }} />}` — read once, then rendered.
Trap: `react-hooks/static-components` must stay green. The cells are module-level components called
inside `render`, not components created during render.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] `DashboardPage` builds its table header and cells from `CUSTOMER_COLUMNS` (read the code): the same 11 columns in the same order, the same `num` classes, `data-label`s and header icons as before
- [ ] Gate: `(cd frontend && npm run check)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

<block id="02-mobile-layout">
## TDDAB-2: Lay out the sidebar and the customer list for mobile, with the customer accordion

<intro>
Requirements 1, 2 and 3 of the mission. The layout under 760px / 600px is one concern, asked for
together (tickets #6, #7, #8). Depends on 01 (`CUSTOMER_COLUMNS` in
`frontend/src/components/customerColumns.tsx`, with keys `lines … mailboxes` and `render(c)`).

State of the files this block starts from:
- `DashboardPage.tsx` after block 01: the table inside `div.table-scroll.reveal`, built from
  `CUSTOMER_COLUMNS`, over `filteredCustomers`, with the empty row text
  `customers.length === 0 ? t("dashboard.table.empty") : t("dashboard.table.noMatches")`.
- `AppShell.tsx`: footer buttons render `<Icon />{text}`, with no wrapper around the text.
- `styles.css`: as in the mission.

Files:
1. New `frontend/src/components/customerAccordion.ts` (pure, tested): `nextOpenId`.
2. New `frontend/src/components/CustomerAccordion.tsx`:
   - props `{ customers: readonly CustomerSummary[]; emptyText: string }`;
   - state `openId` (`useState<number | null>(null)`);
   - renders `ul.customer-accordion`, one `li.customer-accordion-item` per customer
     (`key={c.id}`, class `is-open` when open). Inside:
     - a `button.customer-accordion-row` (`type="button"`, `aria-expanded`,
       `aria-controls={`customer-panel-${c.id}`}`, `onClick={() => setOpenId(nextOpenId(openId, c.id))}`)
       holding `span.customer-accordion-name` (the name) and
       `<MarginBadge margin={c.total_margin} marginPct={c.margin_pct} />`;
     - a `div.customer-accordion-panel` (`id={`customer-panel-${c.id}`}`) holding
       `div.customer-accordion-panel-inner` > `dl.customer-accordion-fields`. That list has one
       `div` per column of `CUSTOMER_COLUMNS` whose `key !== "margin"`, each with `<dt>{t(col.labelKey)}</dt><dd>{col.render(c)}</dd>`,
       followed by `<Link className="customer-accordion-detail" to={`/customers/${c.id}`}>{t("dashboard.table.openDetail")}</Link>`;
   - no customers → `p.empty-row` with `emptyText`.
3. `frontend/src/pages/DashboardPage.tsx`: the table's wrapper becomes `div.table-scroll.dash-ledger-scroll.reveal`
   (an extra class, so the mobile CSS can hide only this table). Right after it, inside the same not-loading
   branch, `<CustomerAccordion customers={filteredCustomers} emptyText={…same expression as the empty row…} />`.
   Compute that text once in a `const emptyText` used by both.
4. `frontend/src/components/AppShell.tsx`: in the 3 `div.sidebar-footer` buttons, wrap the text in
   `<span className="sidebar-link-text">…</span>`. The `onClick`s and the icons do not change.
5. `frontend/src/i18n/translations.ts`: `"dashboard.table.openDetail"`, en "Open details", it "Apri
   dettaglio".
6. `frontend/src/styles.css`:
   - Base (all widths): `.customer-accordion { display: none; }`.
   - In `@media (max-width: 760px)`:
     - `.sidebar-brand { order: 0; flex: 1; padding-bottom: 6px; }`;
     - `.sidebar-footer { order: 1; margin-left: auto; }`, and inside it `.sidebar-link-text` gets the
       `.sr-only` declarations; `.sidebar-footer .sidebar-link { width: auto; padding: 8px; }`;
     - `.sidebar-nav { order: 2; flex-basis: 100%; flex-wrap: wrap; }`;
     - `.sidebar-section { order: 3; flex-basis: 100%; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; padding-top: 8px; }`;
     - `.sidebar-section-label { flex-basis: 100%; padding-bottom: 2px; }`;
     - `.sidebar-section .sidebar-sync-link { width: auto; flex: 1 1 0; min-width: 0; padding: 6px 8px; gap: 6px; font-size: 0.78rem; }`,
       with the label text truncating (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`
       on the button) and `.sync-dot` keeping its size;
     - `.sidebar-section .error-text { flex-basis: 100%; }`.
   - In `@media (max-width: 600px)`:
     - the table hidden: `.dash-ledger-scroll { display: none; }` (the class added to its wrapper, item 3);
     - `.customer-accordion { display: block; list-style: none; margin: 0; padding: 0; }`;
     - item: border, radius 12px, `--surface`, `--shadow-sm`, 8px gap between items;
     - `.customer-accordion-row`: full width, flex, `justify-content: space-between`, `align-items: center`,
       `gap: 12px`, padding 12px 14px, no border/background, `--text`, `font: inherit`, `text-align: left`,
       `cursor: pointer`, with a chevron made by `::after` (a 8px rotated border) that turns 180° when
       `.is-open`;
     - `.customer-accordion-panel { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 220ms ease, visibility 220ms; }`
       and `.is-open .customer-accordion-panel { grid-template-rows: 1fr; visibility: visible; }`;
       `.customer-accordion-panel-inner { overflow: hidden; min-height: 0; }`;
     - `.customer-accordion-fields`: 2-column grid of `dt` (muted, 0.68rem uppercase, as
       `table.data-table td::before`) over `dd` (margin 0), padding 0 14px 12px, top border `--border`;
     - `.customer-accordion-detail`: block, padding 0 14px 14px, `--accent`, weight 600.
   The `prefers-reduced-motion` rule already zeroes the transition.
Test file: `frontend/src/components/customerAccordion.test.ts`.
Focused run: `(cd frontend && npx vitest run --bail=1 src/components/customerAccordion.test.ts -t "<test>")`.
</intro>

<red>
- test: nextOpenId with nothing open opens the clicked customer — fails now: `src/components/customerAccordion.ts` does not exist
- test: nextOpenId on the open customer closes it (null) — fails now: the module does not exist
- test: nextOpenId on another customer while one is open opens only the clicked one — fails now: the module does not exist
- test: dashboard.table.openDetail is "Open details" in en and "Apri dettaglio" in it — fails now: the key does not exist in `translations.ts`
</red>

### Implementation
```ts
// frontend/src/components/customerAccordion.ts
/** The customer open after a tap: the tapped one, or none when it was already open. One at a time. */
export function nextOpenId(current: number | null, clicked: number): number | null;
// clicked === current ? null : clicked

// frontend/src/components/CustomerAccordion.tsx
export function CustomerAccordion({ customers, emptyText }: {
  readonly customers: readonly CustomerSummary[];
  readonly emptyText: string;
}): ReactElement;
// uses CUSTOMER_COLUMNS (block 01) filtered by key !== "margin", MarginBadge, Link (react-router-dom), useLanguage().t
```
Trap: the translation test reads `translations.en["dashboard.table.openDetail"]`. Until the key exists
this is a compile error in `npm run check` and `undefined` at run time, which is the RED. Index through
a `Readonly<Record<string, string>>` variable (`const texts: Readonly<Record<string, string>> =
translations[lang];`), with no cast, as `frontend/src/sync/syncAllView.test.ts` does.
Trap: `noUncheckedIndexedAccess` is on, so `texts[key]` is `string | undefined`; assert with `toBe`.

If a test or a criterion fails, the cause is found with Protocol D — `${CLAUDE_PLUGIN_ROOT}/commands/mind-sets/debug-protocol.md`, read in full — before any change.

<success>
- [ ] Under 600px the dashboard shows `CustomerAccordion` (name + margin per row; tap → animated panel with the other `CUSTOMER_COLUMNS` and "Apri dettaglio"; one open at a time) and hides the table; above 600px the accordion is `display: none` — checked by reading `DashboardPage.tsx`, `CustomerAccordion.tsx` and the CSS
- [ ] Under 760px the sidebar shows brand + icon-only footer buttons on the first row, the nav, then the four sync buttons on one row; the footer texts stay as accessible names (`.sidebar-link-text` hidden like `.sr-only`); no `onClick` of the footer changed (`git diff` of `AppShell.tsx`)
- [ ] Gate: `(cd frontend && npm run check)` && `ast-grep scan --globs '!externals/**' --globs '!**/*_pb2.py' --globs '!**/*_pb2_grpc.py'` → exit 0
- [ ] Block tests: `(cd frontend && npm run check && npm test)` → all pass
- [ ] Regression: `(cd backend && uv run pytest -x tests) && (cd frontend && npm test)` → all pass
</success>
</block>

## Execution Order
01-customer-columns → no dependencies
02-mobile-layout    → depends on 01
