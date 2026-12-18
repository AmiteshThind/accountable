# Plan: track delivery of won deals

Builds `docs/changes/project_delivery/intent.md`. What the product does is in `docs/spec.md` and the area files this change touches: `docs/specs/deliveries.md` (new), `deals.md` (DEAL-04), `records.md`, `accounts.md`, `app-shell.md`, `tables-and-forms.md`, `sample-data.md` and `design.md`.

## The approach in short

- **No record until there's a project manager** (decision 21). Winning a deal changes nothing in the database. The Deliveries list is a read over deals: every active Won deal, plus every active deal that has a `deliveries` row (RULE-17). So there's no backfill for deals already won on Supabase, and `rules` for deals don't change.
- **Status is worked out in one place** (decision 22). `queries.py` gets one select that returns each deal's delivery, its latest active update (RULE-19) and the status (RULE-18). The list, the detail page and the deal's Delivery panel all read through it.
- **One API, keyed by deal.** Every delivery route takes the deal's id, since a deal has at most one delivery and a Not started one has no delivery id yet. Updates have their own id.
- **The rules package split.** `docs/TECH_STACK.md` says `rules.py` and `schemas.py` become packages, one file per record, when new record types arrive. Deliveries are the first. The split is a move only, with `rules/__init__.py` and `schemas/__init__.py` re-exporting every existing name, so routers and tests keep working unchanged.
- **Stage names match on a folded key.** `delivery_stages.name_key` holds the name trimmed and folded with the same `str.lower` that search uses (decision 19), with a plain unique constraint. That gives "unique ignoring case" (decision 24) on both databases, with no expression index.
- **Search reads what the table shows.** `DataTable` gets an optional per-column `searchValue(row)`, so the date column searches its displayed text ("Dec 3") and sorts on the real date. Other tables don't set it and behave as now.

### API

| Route | Does |
|---|---|
| `GET /api/deliveries?include_inactive=` | The rows of RULE-17: `id` (the deal's id), `name` (deal name), `is_active` (the deal's), `deal_stage`, `delivery_id`, `project_manager`, `status`, `latest_stage`, `latest_percent`, `latest_reported_on` |
| `GET /api/deliveries/{deal_id}` | One row as above, plus the deal's organization, main contact, value and close date, who added and changed the delivery, and every update (inactive included, each with `is_active`), latest first. 404 for a deal outside RULE-17 |
| `PUT /api/deliveries/{deal_id}/project-manager` | `{project_manager}`. Adds the delivery or changes the name (RULE-25). 422 when blank, 409 when the deal is inactive or isn't Won and has no delivery |
| `POST /api/deliveries/{deal_id}/updates` | `{stage, percent_complete, reported_on}`. `stage` is a name, matched or added (decision 24). 422 with the field for RULE-20, RULE-21, RULE-22. 409 when the deal is inactive |
| `PATCH /api/delivery-updates/{id}` | Same fields, each optional, same checks |
| `POST /api/delivery-updates/{id}/deactivate`, `/reactivate` | RULE-24 on reactivate, a 422 with its message |
| `GET /api/delivery-stages` | The names: the five starting ones in order, then the rest A to Z |

### New dependencies

| Package | Where | Why |
|---|---|---|
| `downshift` | frontend | The stage field (DLV-10) is a combobox: pick from a list or type a new name. Radix, which the app uses for dialogs and menus, has no combobox. `downshift`'s `useCombobox` is mature and follows the ARIA combobox pattern, so keyboard use and screen-reader labels come built in (NFR-03). Writing one by hand means getting that pattern right ourselves. |

## Files that change

Grouped by part. Each part owns its files: no file is in two parts, and a part may import from another part's files but never edits them. Where one part needs something from another, the interface is written here.

The shared docs (`docs/spec.md`, `docs/specs/*.md`, `docs/TECH_STACK.md`, `docs/trace_matrix.md`, `docs/STATUS.md` and this plan) belong to the lead, the agent or person running the change. A part that departs from the plan tells the lead, who updates the docs in the same step.

### Phase 1: backend

#### Part A: database and the package split

| File | Change |
|---|---|
| `backend/app/rules.py` becomes `backend/app/rules/__init__.py`, `_shared.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Move only. `_shared.py` holds `_get`, `_stamp_new`, `_changed`, `_require`, `deactivate`, `reactivate` and the error classes. `__init__.py` re-exports every name the old module had. |
| `backend/app/schemas.py` becomes `backend/app/schemas/__init__.py`, `_shared.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `users.py`, `dashboard.py`, `search.py` | Move only, re-exported the same way. Each detail model sits with its record (`OrganizationDetail` in `organizations.py` and so on). |
| `backend/tests/test_rules.py` | `test_failed_move_rolls_back` patches `insert` in `rules/deals.py`, where the move's activity insert now lives. |
| `backend/app/db.py` | Tables `deliveries` (REC-08: `id`, `deal_id` unique FK, `project_manager` Text, `created_at`, `updated_at`, `created_by`, `updated_by`, no `is_active`), `delivery_updates` (REC-09: the common columns, `delivery_id` FK indexed, `delivery_stage_id` FK, `percent_complete` Integer with CHECK 0 to 100, `reported_on` Date) and `delivery_stages` (REC-10: `id`, `name` Text, `name_key` Text unique, `created_at`, `created_by`). `STARTING_DELIVERY_STAGES` and `stage_key(name)`. `ensure_delivery_stages(conn)` adds the five, as "Sample data", if missing; `create_all` and `rebuild` call it. |
| `backend/migrations/versions/0005_deliveries.py` (new) | The three tables, the five starting names as "Sample data", and on Postgres row-level security on each new table and no grants for `anon` and `authenticated` (0004 only covered the tables of its time; its default privileges cover grants, not row-level security). |
| `backend/tests/test_db.py`, `test_migrations.py`, `test_postgres.py` | See Proof. |

Interface for parts B and C: the three tables from `backend.app.db`, `stage_key`, and `STARTING_DELIVERY_STAGES`.

#### Part B: delivery rules and API

| File | Change |
|---|---|
| `backend/app/rules/deliveries.py` (new) | `set_project_manager(conn, deal_id, name, user_id)`, `add_update(conn, deal_id, data, user_id)`, `update_update(conn, update_id, data, user_id)`, `set_update_active(conn, update_id, active, user_id)`, `stage_for(conn, name, user_id)` (find by `name_key`, or add; on a unique clash from someone adding the same name at once, find it again). The order check for RULE-20 and RULE-24 against the update's neighbors, inside the same transaction. No activity is written (RULE-26). Refuses an inactive deal (decision 23). |
| `backend/app/schemas/deliveries.py` (new) | `DeliveryRow`, `DeliveryDetail`, `DeliveryUpdateOut`, `ProjectManagerIn` (trimmed, not blank), `DeliveryUpdateCreate`, `DeliveryUpdateChange`, `DeliveryStageOut`. |
| `backend/app/queries.py` | `delivery_rows()`: deals joined to their delivery and latest active update (RULE-19: `reported_on`, then `id`, as a correlated subquery that works the same on SQLite and Postgres), with `status` (RULE-18) as a `CASE`. Filtered to RULE-17. |
| `backend/app/routers/deliveries.py` (new) | The routes in the API table. |
| `backend/app/main.py` | Includes the new router behind `current_user` (AUTH-08). |
| `backend/tests/conftest.py` | `Factory.delivery(deal, project_manager)` and `Factory.delivery_update(...)`. |
| `backend/tests/test_rules_deliveries.py`, `test_api_deliveries.py` (new), `test_who.py`, `test_speed.py` | See Proof. |
| `frontend/src/api/schema.d.ts` | Regenerated with `npm run gen:types` once the routes are in. |

Interface for parts D, E and F: the routes and models in the API table, through the regenerated `schema.d.ts`.

#### Part C: sample data

| File | Change |
|---|---|
| `backend/app/seed.py` | SEED-14: deliveries for the won deals, a third Not started, a few Started, most of the rest Work in progress with 1 to 4 updates (spread over that range by age, not random, so the list shows low and high percentages), 2 Completed. Updates dated after the deal's close date and never after today, percentages rising, using the five starting names and "Data migration". All added by "Sample data" (SEED-13). Deterministic like the rest of the seed. |
| `backend/tests/test_seed.py` | See Proof. |

### Phase 2: UI, the Deals screen

#### Part D: delivery hooks, dialogs and shared pieces

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | `downshift`. |
| `frontend/src/api/deliveries.ts` (new) | `useDeliveries(includeInactive)`, `useDelivery(dealId)`, `useDeliveryStages()`, `useSetProjectManager()`, `useAddDeliveryUpdate()`, `useEditDeliveryUpdate()`, `useSetDeliveryUpdateActive()`. |
| `frontend/src/api/keys.ts`, `api/invalidate.ts`, `api/types.ts` | `keys.deliveries` and `keys.deliveryStages`. `invalidateRecords` refreshes deliveries too, since a deal's change (a stage move, deactivating) changes the Deliveries list. Short names for the new types. |
| `frontend/src/lib/deliveryStatus.ts` (new) | The four statuses, their labels and their progress order (RULE-18, DLV-02). |
| `frontend/src/components/DeliveryStatusPill.tsx` (new), `components/Badges.module.css` | COL-08, with the existing tokens. |
| `frontend/src/components/ProgressBar.tsx`, `ProgressBar.module.css` (new) | The percentage and its 64px bar (LAY-09). |
| `frontend/src/components/ProjectManagerDialog.tsx` (new) | DLV-09. |
| `frontend/src/components/DeliveryUpdateDialog.tsx` (new) | DLV-10, add and edit. Shows the API's field errors beside the field (RULE-20, RULE-21). Date defaults to today. |
| `frontend/src/components/DeliveryStagePicker.tsx`, `DeliveryStagePicker.module.css` (new) | The stage combobox with `downshift` (decision 24, NFR-03). |
| `frontend/src/test/fixtures.ts` | Sample deliveries and updates. |
| `frontend/src/lib/deliveryStatus.test.ts`, `components/DeliveryStatusPill.test.tsx`, `ProjectManagerDialog.test.tsx`, `DeliveryUpdateDialog.test.tsx`, `DeliveryStagePicker.test.tsx` (new) | See Proof. |

Interface for parts E and F: `<ProjectManagerDialog dealId current open onOpenChange />`, `<DeliveryUpdateDialog dealId update? open onOpenChange />` (with `update` it edits), `<DeliveryStatusPill status />`, `<ProgressBar percent />`, and the hooks above.

#### Part E: the deal's Delivery panel

| File | Change |
|---|---|
| `frontend/src/pages/Deals/DeliveryPanel.tsx` (new) | DEAL-04: status, project manager, latest update, "Open delivery", and the two actions, using part D's dialogs. Reads `useDelivery(dealId)`; a 404 means no panel. |
| `frontend/src/pages/Deals/DealDetailPage.tsx`, `Deals.module.css` | Places the panel in the left column for a Won deal or one with a delivery. |
| `frontend/src/pages/Deals/DealDetailPage.test.tsx` | See Proof. |
| `e2e/deal-delivery.spec.ts` (new) | See Proof. |

### Phase 3: UI, the Deliveries tab

#### Part F: the Deliveries pages

| File | Change |
|---|---|
| `frontend/src/components/DataTable.tsx`, `DataTable.test.tsx` | Optional column `meta.searchValue(row)` for search (DLV-04). An optional `rowActions(row)` that adds menu items to a row (DLV-05). Reactivate shows only when `onReactivate` is given (DLV-06). Tables that set none of these are unchanged. |
| `frontend/src/pages/Deliveries/DeliveriesPage.tsx`, `columns.tsx`, `Deliveries.module.css` (new) | DLV-01, DLV-02, DLV-03, DLV-04, DLV-05, DLV-06, DLV-07, LAY-09. |
| `frontend/src/pages/Deliveries/DeliveryDetailPage.tsx`, `UpdateList.tsx` (new) | DLV-08, AUTH-10, AUTH-11. |
| `frontend/src/App.tsx` | Routes `/deliveries` and `/deliveries/:dealId` (APP-02). |
| `frontend/src/pages/Deliveries/DeliveriesPage.test.tsx`, `DeliveryDetailPage.test.tsx` (new), `App.test.tsx` | See Proof. |
| `e2e/deliveries.spec.ts` (new) | See Proof. |

#### Part G: the top bar and app-wide checks

| File | Change |
|---|---|
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css` | The Deliveries tab after Deals (APP-01, LAY-01), with lucide `PackageCheck`. Narrower gaps or earlier breakpoints if six tabs don't fit at 1024px (FEEL-01). |
| `e2e/smoke.spec.ts` | Six tabs; the Deliveries tab opens `/deliveries`; the one-line check at its five widths keeps passing. |
| `e2e/a11y.spec.ts` | The Deliveries list, a delivery page and both dialogs, in light and dark mode. |
| `.claude/agents/ui-check.md` | Add the Deliveries list, a delivery page, the deal's Delivery panel and the stage picker to the pages it checks. |

## Order of work

Each phase ends with `npm run check` passing, `docs/trace_matrix.md` and `docs/STATUS.md` updated by the lead, and a commit. Run the app in local mode (`ACCOUNTABLE_LOCAL=1 npm run dev`) until this is merged, since `npm run dev` with `.env` would migrate Supabase.

### Phase 1: backend, the database and deliveries

1. **Part A, the split first and alone.** Move `rules.py` and `schemas.py` into packages and commit with `npm run check` passing and no other change, so the move can be reviewed as a move. Then the tables, migration `0005` and their tests.
2. **Then parts B and C side by side.** Both need A's tables; C doesn't need B, since the seed writes rows directly as it does for the other records.
3. **Lead:** update `docs/TECH_STACK.md` (the three tables, the routes, the packages, and that `deliveries` has no `is_active`), run `npm run check` and `npm run test:postgres`, and note the result in `docs/STATUS.md`.

### Phase 2: UI, the Deals screen

Parts D and E side by side, E working to D's interface. E's end-to-end test runs once D is in. The lead checks a won deal's panel by hand: assign a project manager, add an update with a new stage name, then see it in a second deal's stage list.

### Phase 3: UI, the Deliveries tab

Parts F and G side by side. G's smoke and a11y checks pass once F's routes are in. Then the lead runs `npm run check`, ui-check in light and dark mode, and `npm run test:postgres` once more before the merge.

## Risks

1. **The package split touches every backend import.** It's a move with re-exports, done first, alone, and checked before anything else is built on it. If a re-export is missed, `ty` and the tests catch it.
2. **Row-level security on the new tables.** Migration `0004` locked down the tables that existed then. Its default privileges keep grants off new tables, but row-level security is per table, so `0005` must turn it on for each new one, or Supabase's Data API could read them (AUTH-08). `test_postgres.py` checks every table, so a table added later without it fails too. That test runs only in `npm run test:postgres`.
3. **The latest-update query on two databases.** Ordering by `reported_on`, then `id`, as a correlated subquery, should behave the same on SQLite and Postgres, but dates are text on SQLite. `test_postgres.py` runs the list on Postgres with ties on the same date.
4. **Two people saving at once.** Two updates saved at the same moment could each pass the RULE-20 check and leave the percentages out of order, and two people adding the same new stage name could clash on the unique key. The clash is caught and retried. The out-of-order case is accepted for a small team; the next edit of either update shows the error.
5. **"Today" on two clocks.** The dialog defaults to the browser's date and RULE-21 checks against the server's (TECH_STACK: the server's local date). Near midnight, in another time zone, a save could be refused as in the future. The error shows beside the field, and the person picks the day before.
6. **Six tabs at 1024px.** The top bar has to stay on one line down to 1024px, and `smoke.spec.ts` checks it. If a sixth tab doesn't fit even with the icons gone and narrower gaps, part G stops and the lead asks the user, since the fix (a shorter label, or a change to LAY-01) changes the spec.
7. **A change to the shared table.** `DataTable` serves every list. The new options are optional, the existing tables don't set them, and `DataTable.test.tsx` keeps its current cases. Every list page's tests run in each phase.
8. **A new frontend dependency.** `downshift` adds a combobox that axe hasn't seen in this app. `a11y.spec.ts` covers the open dialog with the list showing, in both modes.
9. **Spec changes during planning.** Phase 2 puts "Assign project manager" and "Add update" on the deal's page, which DEAL-04 didn't have, so DEAL-04 now includes them. Decision 23 now says an inactive deal's delivery can't be changed, which the API's 409 and the panel's missing actions rely on.

## Proof

Each test lists the spec IDs it proves, for `docs/trace_matrix.md`. Tests in `npm run test:postgres` only are marked manual there too.

### Backend unit tests (pytest, SQLite, local mode)

- `test_db.py` [REC-08, REC-09, REC-10, decision 23, decision 24]: the three tables and their columns; `deliveries` has no `is_active`; a second delivery for the same deal is refused; a percentage outside 0 to 100 is refused; two stage names with the same `name_key` are refused; after `create_all` the five starting names are there, added by "Sample data".
- `test_migrations.py` [REC-08, REC-09, REC-10, NFR-06, decision 21]: the migrations build exactly what `db.py` describes; a database with won deals gets no deliveries from `0005`; running twice adds the starting names once; the migrations compile for Postgres.
- `test_rules_deliveries.py` (new) [RULE-17, RULE-18, RULE-19, RULE-20, RULE-21, RULE-22, RULE-23, RULE-24, RULE-25, RULE-26, decision 21, decision 22, decision 23, decision 24]:
  - A Won deal with no delivery lists as Not started; assigning a project manager makes it Started; an update under 100% makes it Work in progress; 100% makes it Completed; editing that update to 90% takes it back; deactivating every update takes it back to Started.
  - An open or Lost deal with no delivery isn't listed; a deal with a delivery moved out of Won stays listed with its stage; an inactive deal isn't listed by default and is with `include_inactive`.
  - Two updates on the same date order by when they were added.
  - Adding below the update before, or above the update after (by date), is refused with the RULE-20 message; editing likewise; an inactive update is left out of the check; reactivating one that no longer fits is refused with the RULE-24 message.
  - A date after today is refused; today is accepted.
  - An update on a deal without a project manager is refused.
  - A blank project manager is refused; changing it keeps one delivery and sets `updated_by` only.
  - "build " and "BUILD" find Build; a new name is added once and listed for the next update.
  - Any change to an inactive deal's delivery is refused.
  - None of these writes an activity.
- `test_api_deliveries.py` (new) [DLV-01, DLV-03, DLV-06, DLV-08, DLV-09, DLV-10, DEAL-04, RULE-17, RULE-20, RULE-21, RULE-22, RULE-23, RULE-24, AUTH-08]: each route's response shape; 422 bodies name the field and carry the spec's message; 404 for a deal outside RULE-17; 409 for an inactive deal; a deal says whether it has a delivery; `test_auth.py` already lists routes from the app, so the new ones refuse a missing token with no change to it.
- `test_who.py` [RULE-25, AUTH-10, AUTH-11]: Alex assigns, Sam changes: added by Alex, changed by Sam. Sam adds an update and Alex edits it. Adding an update leaves the delivery's `updated_by` alone. The names come back on the detail read.
- `test_seed.py` [SEED-13, SEED-14]: every won deal is listed; all four statuses appear, Completed twice; every delivery's percentages rise by date; Work in progress deliveries include one with 1 update and one with 4; no date is before the deal's close date or after today; "Data migration" is used; everything is added by "Sample data".
- `test_speed.py` [NFR-02]: `GET /api/deliveries` and `GET /api/deliveries/{id}` under 200 ms on the sample data.
- `test_postgres.py` [AUTH-08, RULE-19, REC-10, NFR-06], manual (`npm run test:postgres`): every table, the new ones included, has row-level security and no grants for the browser roles; the list on Postgres with two updates on one date; stage names with accented capitals match.

### Frontend unit tests (Vitest)

- `lib/deliveryStatus.test.ts` [RULE-18, DLV-02]: labels and progress order.
- `components/DeliveryStatusPill.test.tsx` [COL-08]: each status gets its pill class and label.
- `components/ProjectManagerDialog.test.tsx` [DLV-09, FORM-01, FORM-02, FORM-03]: required field; blank can't be saved; Esc closes; saving shows "Project manager saved".
- `components/DeliveryUpdateDialog.test.tsx` [DLV-10, RULE-20, RULE-21, FORM-01, FORM-03]: three required fields; date defaults to today; an API field error shows beside its field; editing fills the current values; saving shows "Update saved".
- `components/DeliveryStagePicker.test.tsx` [DLV-10, NFR-03, decision 24]: typing filters; a new name offers "Add 'Data migration'"; "build" picks Build with no Add option; arrows, Enter and Esc work.
- `pages/Deals/DealDetailPage.test.tsx` [DEAL-04, RULE-22]: a Won deal with no delivery shows Not started and "Assign project manager", no "Add update"; with a project manager it shows "Change project manager" and "Add update"; an open deal with no delivery has no panel; an inactive deal's panel has no actions.
- `components/DataTable.test.tsx` [TBL-01, TBL-02, DLV-04, DLV-05, DLV-06]: `searchValue` is searched in place of the raw value while sort uses the raw value; row actions appear in the row menu; no Reactivate without `onReactivate`; the existing cases unchanged.
- `pages/Deliveries/DeliveriesPage.test.tsx` [DLV-01, DLV-02, DLV-03, DLV-04, DLV-05, DLV-06, DLV-07]: the columns; starting order; status sorts in progress order; "Now in Negotiation"; "Raj", "progress", "Build", "75" and "Dec 3" each find their row; row menu items per status; no New button; Show inactive adds rows with no Reactivate; the empty line.
- `pages/Deliveries/DeliveryDetailPage.test.tsx` [DLV-08, AUTH-10, AUTH-11, RULE-19]: header, details and links; updates latest first with who added and changed each; Edit and Deactivate; Show inactive with Reactivate; before a project manager, "Add update" is disabled with its line.
- `App.test.tsx` [APP-02]: `/deliveries` and `/deliveries/:dealId` open their pages.
- `styles/tokens.test.ts` [COL-01]: unchanged, no new tokens.

### End-to-end tests (Playwright, local mode)

- `e2e/deal-delivery.spec.ts` (new) [DEAL-04, DLV-09, DLV-10, RULE-18, RULE-20, RULE-22, decision 24]: move a deal to Won, open it: Not started. Assign a project manager: Started. Add an update with a new stage "Data migration" at 40%: Work in progress, and the name is offered on the next deal. An update at 30% is refused with the message. 100%: Completed. All still there after a reload.
- `e2e/deliveries.spec.ts` (new) [DLV-01, DLV-02, DLV-03, DLV-04, DLV-05, DLV-06, DLV-07, DLV-08, RULE-17, RULE-23, AUTH-10, AUTH-11]: the sample list with all four statuses; each search term from DLV-04; sorting by status; Assign and Add update from a row's menu; a deal moved back to Negotiation stays with "Now in Negotiation"; a deactivated deal's delivery goes, shows under Show inactive with no Reactivate, and comes back when the deal is reactivated; on a delivery page, edit, deactivate and reactivate an update; Sam changes the project manager and the header reads "Changed by Sam Patel".
- `e2e/smoke.spec.ts` [APP-01, APP-02, FEEL-01, LAY-01]: six tabs in order; the Deliveries tab opens the page; the top bar stays on one line at 1024, 1100, 1181, 1261 and 1440px.
- `e2e/a11y.spec.ts` [NFR-03, NFR-04, APP-06]: axe finds nothing on the Deliveries list, a delivery page, the deal's Delivery panel and both dialogs (the stage list open), in light and dark mode.

### Checked by hand

- `npm run test:postgres` at the end of phases 1 and 3 (risks 2 and 3).
- ui-check on the new pages in both modes (COL-08, LAY-09, FEEL-01).
- After the merge, on the shared app: the Deliveries tab lists the deals already won, all Not started, and Supabase's Data API can't read the three new tables (AUTH-08).

## Departures during Build

- Part A: `schemas/` also has `dashboard.py` and `search.py`, since the dashboard and search models belong to no one record and `__init__.py` re-exports them the same way. `test_rules.py`'s rollback test patched `insert` on the old `rules` module; it now patches `rules/deals.py`, the module the move runs in. No other test changed.
- Part B: `DealDetail` gained `has_delivery` (`schemas/deals.py`, `routers/deals.py`). The deal page has to know whether to ask for the delivery at all: asking on every deal gave a 404 on open deals, which the browser logs as a console error and NFR-05's check fails on. Tested in `test_api_deliveries.py`. Also there: a test of the stage-name clash retry (risk 4), and RULE-24's refusal also covers an update below the one before it ("Can't reactivate: 20% is less than the update before it (50%)..."), the mirror of the spec's example.
- Part D: `RecordDialog.tsx` takes an optional `renderField`, so the update dialog draws its Stage field with the combobox and keeps the shared validation and field errors, and Esc closes an open list inside a dialog before the dialog (FORM-02). `fields/index.tsx` exports its props type for that. `useDeactivation.tsx` shows a rule's reason when a reactivation is refused (RULE-24) instead of "Try again". `DeliveryUpdateDialog.test.tsx` dismisses toasts between tests, since sonner keeps them and two tests save "Update saved".
- Part E: `DeliveryPanel` takes the deal (`id`, `stage`, `has_delivery`) rather than its id, and asks for the delivery only for a Won deal or one with a delivery (see part B).
- Part F: `DataTable` also takes `afterName(row)`, small print beside a row's name outside its link, for DLV-03. `rowActions` show as a menu behind a "More" button, "Actions for <name>", on active rows only. The detail page reuses the table's "Show inactive" switch styles.
- Part G: six tabs didn't fit between 1101px and 1380px with the old spacing. Tabs and gaps now narrow below 1380px (icons kept), and narrow further below 1260px (icons gone), while the 1260px and 1100px breakpoints stay where LAY-01 put them. LAY-01 now mentions the 1380px step. `smoke.spec.ts` checks 1024, 1100, 1101, 1181, 1260, 1261, 1380, 1381 and 1440px; a sweep of 32 widths from 1024px to 1440px passed during Build.
- End-to-end: `e2e/fixtures.ts`'s `Api` has `put`, for the project manager route. `deal-delivery.spec.ts` types a stage name of its own, since "Data migration" is in the sample data and wouldn't show as Add. `a11y.spec.ts` dates its update on a fixed past day: using the browser's UTC date, the server refused it as in the future one evening (risk 5, in a test).
- After ui-check: three fixes the unit tests couldn't see, since jsdom doesn't lay pages out. The percentage bar's fill was an inline span and never showed (now `display: block`; `deliveries.spec.ts` measures it at 24px for 37%). The Stage list floated inside the dialog's scroll area and was cut off at its edge (now in the dialog's flow, below the box and its button, so the dialog grows while it's open; `deal-delivery.spec.ts` checks the last option is fully in view and the button stays on the box). Both checks were seen failing on the old CSS. The deal panel's figure no longer takes the table's fixed width (`ProgressBar`'s `aligned`), so its latest-update line isn't indented.
