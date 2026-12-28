# Feature: 04-mobile-layout

## Requirements
<!-- LISTEN: what the user says -->
Origine: ui-ticket sulla home, vista mobile (Giacomo, 2026-12-28):
- #6 (`div.sidebar-section`): "I pulsanti di sync non devono essere messi uno sotto l'altro, occupano troppo spazio. Secondo me devono essere compattati oppure eliminati del tutto e deve essere lasciato solo il pulsante di sync globale"
- #7 (pulsante 'English' in `aside.sidebar > div.sidebar-footer`): "Questi pulsanti devono essere messi di fianco alla parte iniziale con il titolo della pagina \"Billing Report\""
- #8: "I clienti non devono essere dettagliati così tanto, possono essere anche elencati e cliccando sopra uno si apre con una animazione la parte sotto, non in una nuova pagina, ma come se fosse un menu a discesa"

### Requisiti confermati (BRAINSTORM 2026-12-28)
"Mobile" vuol dire le larghezze dove l'app cambia già layout: la sidebar diventa una fascia in alto sotto i 760px, e i clienti sotto i 600px non sono più una tabella. Il desktop resta com'è.
1. **Sync in sidebar (#6)**: su mobile i 4 pulsanti di sync (ION, NinjaOne, Acronis, SentinelOne) stanno su **una riga**, compatti, ognuno con icona, nome e pallino di stato. Il servizio fallito resta rosso. Sono visibili su tutte le pagine, quindi si sincronizza anche dalle pagine di mappatura.
2. **Lingua, tema, esci (#7)**: su mobile sono **sole icone** (globo, luna/sole, esci) sulla **stessa riga del marchio** "BillingReport", allineate a destra. Ognuna ha un'etichetta accessibile (il testo attuale). Su desktop restano nel footer della sidebar.
3. **Clienti a tendina (#8)**: su mobile la dashboard mostra un **elenco**. Ogni riga chiusa ha il **nome del cliente e il badge del margine** (€ e %).
4. Toccando la riga, sotto si apre **con un'animazione** la tendina con gli altri dati: righe, costo, prezzo, dispositivi, mobile, SentinelOne, backup, macchine, mailbox. In fondo c'è un link **"Apri dettaglio"** alla pagina del cliente. Toccare la riga apre solo la tendina, non cambia pagina.
5. Si apre **un cliente alla volta**: aprendone un altro, il precedente si chiude. Toccando di nuovo la riga aperta, si chiude.
6. La ricerca filtra l'elenco come oggi filtra la tabella. Senza clienti, o senza risultati, si vedono i messaggi di oggi.
7. L'animazione rispetta "riduci movimento" del sistema (`prefers-reduced-motion`, già gestito nel CSS).
8. La tendina funziona anche da tastiera e con lettori di schermo: la riga è un pulsante con stato aperto/chiuso (`aria-expanded`).
9. I testi nuovi ("Apri dettaglio" e le etichette) sono in italiano e in inglese.

## Analysis
<!-- ANALYZE -->
Code navigation: lsai Ready (TypeScript). This feature touches only the frontend: no backend, no API,
no new data.

**What it touches**
- `frontend/src/components/AppShell.tsx`: `aside.sidebar` > `div.sidebar-brand` (mark "BR" + name +
  `AppVersion`), `nav.sidebar-nav` (4 `NavLink`s), `SyncSidebarSection`, `div.sidebar-footer` (3
  buttons, icon + text: language `toggleLang`, theme `toggle`, sign out `signOut`). The sign-in is
  untouchable: only the markup and CSS of the sign-out button change, not its `onClick`.
- `frontend/src/components/SyncSidebarSection.tsx`: `div.sidebar-section` > label `nav.sync` + 4
  `SyncItem` (`button.sidebar-link.sidebar-sync-link` with `RefreshIcon`, label from `labelOf`, dot
  `sync-dot-<status>`, `sidebar-sync-link-failed`) + `error-text`.
- `frontend/src/styles.css`:
  - `@media (max-width: 760px)` (line ≈291): `.app-shell` in a column; `.sidebar` becomes a row with
    `flex-wrap`; `.sidebar-nav`/`.sidebar-footer` in a row. There are no rules for `.sidebar-section`,
    so the syncs stay stacked one under another (ticket #6).
  - `@media (max-width: 600px)` (≈1330): `table.data-table` → one card per row with all the cells and a
    `data-label` label (ticket #8: too much detail).
  - `@media (pointer: coarse)`: `.sidebar-link` and `button` have `min-height: 44px`.
  - `@media (prefers-reduced-motion: reduce)`: zeroes every animation and transition (requirement 7
    already covered).
  - `.sr-only` exists (line 83).
- `frontend/src/pages/DashboardPage.tsx`: `table.data-table.dash-ledger` with 11 columns (customer as a
  `Link` to `/customers/:id`, lines, cost, price, margin `MarginBadge`, devices, mobile, SentinelOne,
  backup `BytesCell` used/total, machines `MachineBreakdownCell`, mailboxes `MailboxCoverageCell`),
  over `filteredCustomers` (search), with the empty row `dashboard.table.empty` / `noMatches`. Each
  field is written once in the `th` and once in the `td` (`data-label`).
- `CustomerSummary` (`api/types.ts`): the dashboard's data, already in memory; nothing new from the
  API.
- Tests: Vitest in a node environment, no jsdom → components are not rendered. `MarginBadge`,
  `MachineBreakdownCell` and `MailboxCoverageCell` use `useLanguage()` (a context), so they cannot be
  rendered outside the provider either. What can be tested: the pure logic (which customer is open, the
  list of fields). The layout is verified by the user in the browser, as for 03.

**Mindsets that apply**
- principles 2.1 / code-principles 1.2 DRY: the list of a customer's fields (label + how it is shown)
  would be written twice — table and drop-down → one definition used by both.
- code-principles 2.1 / 3.3: "one customer open at a time" is a state → `openId: number | null`,
  not one boolean per row.
- code-principles 1.1 KISS: the layout changes with CSS (media queries, `order`), not with JS. The
  animation is CSS (`grid-template-rows` 0fr→1fr + `visibility`), with no library.
- branches/frontend 4: the open/closed state lives in the drop-down component; the customers stay
  in `DashboardPage`, which already loads them.
- Accessibility (requirement 8): the row is a `<button aria-expanded aria-controls>`; when closed, the
  panel is `visibility: hidden` (out of the tab order and away from screen readers). The icon-only
  buttons keep their text in `.sr-only` as their accessible name.
- overlay typescript/react: function components, hooks rules, no `as`.

## Inventory — capabilities and where they already live
<!-- INVENTORY -->
| # | Capability (what it does) | In the project | Outside | Decision |
|---|---|---|---|---|
| 1 | Show a customer's fields (label + formatted value: money, margin, bytes, machines, mailboxes) | inline in the `td`s of `DashboardPage.tsx` (no shared definition); cells `MoneyCell`, `MarginBadge`, `BytesCell`, `MachineBreakdownCell`, `MailboxCoverageCell` in `components/` | — | **extract** the definition of the fields from `DashboardPage` into a shared list, used by the table and by the drop-down; the cells are **reused** as they are |
| 2 | Filter the customers by search | `filteredCustomers` in `DashboardPage.tsx` | — | **reuse**: the drop-down receives `filteredCustomers` |
| 3 | Empty / no-results messages | `dashboard.table.empty` / `noMatches` in `DashboardPage` | — | **reuse** the same keys |
| 4 | Open one element at a time / drop-down (accordion) | lsai `search "useMediaQuery"` → 0 symbols; grep `aria-expanded\|<details\|Accordion\|collapse\|expanded` in `src` → no results | native HTML `<details>` (no exclusive opening without the `name` attribute, recent support; and it does not animate the height) | **write** a `CustomerAccordion` component with state `openId` |
| 5 | Open/close animation | `.reveal` (opacity only) in `styles.css`; no height animation | CSS `grid-template-rows` transition (platform) | **write** the CSS rule; `prefers-reduced-motion` **reused** (already global) |
| 6 | Hide the text while keeping the accessible name | `.sr-only` (`styles.css:83`) | — | **reuse**: on mobile the footer texts behave like `.sr-only` |
| 7 | Switch layout by width | `@media (max-width: 760px)` and `(max-width: 600px)` in `styles.css` | — | **extend** those two blocks; no JS hook |
| 8 | Show sync state / sync a service | `SyncSidebarSection` + `syncItemStatus` + `useSync` (03) | — | **reuse**: only the CSS changes on mobile |
| 9 | Link to the customer page | `Link to={`/customers/${c.id}`}` in `DashboardPage` | react-router `Link` | **reuse** |
| 10 | it/en texts | `translations.ts` | — | **extend**: `dashboard.table.openDetail` |

## Code Organization
<!-- PROPOSE -->
1. **What is shared**: the definition of the customer fields in the dashboard (key, translated label,
   icon in the header, numeric or not, how the value is shown). The desktop table and the mobile
   drop-down both use it. Nothing else is shared with existing code.
2. **Who owns what**
   - `frontend/src/components/customerColumns.tsx` (new): `CustomerColumn` (`key`, `labelKey:
     TranslationKey`, `icon?`, `numeric`, `render(c: CustomerSummary): ReactNode`) and
     `CUSTOMER_COLUMNS`: the 10 columns after the name, in today's table order (lines, cost, price,
     margin, devices, mobile, SentinelOne, backup, machines, mailboxes). The cells (`MoneyCell` …) stay
     where they are.
   - `frontend/src/pages/DashboardPage.tsx`: the table builds `th` and `td` from `CUSTOMER_COLUMNS`
     (same output as today); below it, `CustomerAccordion` receives the same `filteredCustomers` and the
     same empty text.
   - `frontend/src/components/CustomerAccordion.tsx` (new): a list of customers, each a `button` row
     (name + `MarginBadge`, `aria-expanded`, `aria-controls`) plus a panel with the
     `CUSTOMER_COLUMNS` other than the margin and the link `t("dashboard.table.openDetail")` →
     `/customers/:id`.
   - `frontend/src/components/accordionState.ts` (new, pure, tested; renamed from customerAccordion.ts during DEVELOP: on Windows it clashed in casing with CustomerAccordion.tsx): `nextOpenId(current:
     number | null, clicked: number): number | null`.
   - `frontend/src/components/AppShell.tsx`: the texts of the 3 footer buttons inside
     `span.sidebar-link-text` (on mobile it becomes `.sr-only`, so the accessible name stays). Handlers
     unchanged.
   - `frontend/src/styles.css`: under 760px, the sidebar on two rows (brand + icons on the right; nav;
     compact sync on one row); under 600px, table hidden and drop-down visible, with its animation.
     Above 600px the drop-down is `display: none`.
   - `frontend/src/i18n/translations.ts`: `dashboard.table.openDetail` (en "Open details", it "Apri
     dettaglio").
3. **Contracts and injection**: `CUSTOMER_COLUMNS` is a read-only list that both consume. A new column
   is one entry and both views have it (OCP). `CustomerAccordion` takes `customers:
   readonly CustomerSummary[]` and `emptyText: string` as props; it does not call the API (the data
   stays in `DashboardPage`). No new context.
4. **What this feature does NOT own**: sign-in and sign-out (`src/auth/*`, untouchable: only the
   markup of the button changes); the syncs and their state (`SyncContext`, `SyncSidebarSection`, 03:
   only the CSS changes); the customer data and search (`DashboardPage`); the customer page
   (`CustomerDetailPage`, unchanged); the backend.
5. **Mechanism**
   - **One state value** for the drop-down: `openId: number | null`. "One at a time" is guaranteed
     by the type (code-principles 2.1); `nextOpenId` is the only transition.
   - **Rules as data** for the fields: `CUSTOMER_COLUMNS` is the table the views read
     (code-principles 2.5). The next field is one entry, not two edits.
   - **Layout by width in CSS only**: the two existing media queries decide desktop vs mobile; no
     JS hook (KISS). Both views are in the DOM; the hidden one is `display: none` (out of the
     accessibility tree).

## Status
- [x] Requirements gathered
- [x] Code analyzed
- [x] Inventory done
- [x] Organization approved
- [x] Plan reviewed
- [ ] Development done (/dev:j-cvm-exec-plan)
- [ ] Closed (/dev:j-close)

## TDDAB Rules Applied
1. **Bottom-up**: first the shared data (`CUSTOMER_COLUMNS`, with the table rewritten on top of it
   and the same output), then the mobile layout that consumes it. No block depends on a later one.
2. **RED is the contract on what can be tested**: in Vitest's node environment no component is
   rendered, so the RED tests the pure logic (`nextOpenId`), the column list (keys, order, labels
   present in en and it) and the new translation key. The layout (CSS, markup) is a criterion read in
   the code and checked by the user in the browser.
3. **Inventory reuse in the contract**: the cells (`MoneyCell` …), `filteredCustomers`, `.sr-only`,
   the existing media queries and the sync section of 03 are named with their path; the RED of block
   01 pins the labels to the keys the table already uses.
4. **Self-sufficient blocks**: the mission describes stack, files, rules and commands; each intro
   describes the state of the files it touches as the previous block leaves it.
5. **The approved mechanism becomes a type**: `openId: number | null` + `nextOpenId` (one at a time,
   no flags per row); `CUSTOMER_COLUMNS` as rules-as-data read by both views.
