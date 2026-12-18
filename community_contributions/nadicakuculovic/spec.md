# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design for the MVP. It uses the stack in `docs/TECH_STACK.md` and the brand skill (`.claude/skills/brand/`) for the look. If this spec and the intent disagree, the intent wins and this spec gets fixed.

## Concerns

None are open. The first version of this spec listed eleven concerns, and the decisions below answer them.

## Decisions

These were agreed on Dec 11, 2026. The numbers match the original list of concerns.

1. **Stage colors.**
   - New: Slate `#5A7882`, a lighter Midnight that isn't one of the brand's five colors.
   - Qualified: Marigold.
   - Proposal: Cerulean.
   - Negotiation: Coral.
   - Won: Sea Green.
   - Lost: Raspberry.

   The brand's five colors aren't enough for six stages, and its order would make Won raspberry. The dataviz palette checker found that, with normal color vision, every pair of neighboring stages is easy to tell apart. For people with red-green color blindness, Negotiation and Won look close, so a stage's name always appears next to its color.
2. **Readability of the brand colors.** On white, Sea Green, Marigold and Coral are too light for text or thin chart lines (1.6 to 2.4:1). White text on Raspberry (3.6:1) or Cerulean (4.0:1) is readable enough only when it's large or bold. So:
   - The bright colors are used as fills with Midnight text, as dots beside a label, and in labeled charts.
   - Small text uses a darker shade of each color (section 3.7).
   - Badges use a light tint of the color, with the darker shade as the text.
   - The Delete button uses a darker Raspberry, `#BE2A52`, with white text (5.8:1).
3. **One command starts the app.** The command is `npm run dev`, typed in a terminal in the project folder.
   - It downloads the app's libraries if they're missing or out of date, so there's no separate `npm install` step.
   - It starts the backend and the frontend, creates and seeds the database if there isn't one, and opens the dashboard in the browser.
   - Three programs must be installed by hand first, once: Node.js 24 or later, uv, and Chrome or Edge.
   - The first start needs an internet connection for the download. Later starts work offline.
   - `docs/STATUS.md` lists the three programs and the command.
4. **Which date counts.** "Won this month" and "closed in the last 30 days" both use the close date. There's no separate "won on" date. Editing a won deal's close date can move it to another month on the dashboard. It can also take the deal out of the Won column on the board.
5. **Dashboard range and the funnel.**
   - The monthly charts show the last 12 months, including this one.
   - The funnel covers deals created in the last 12 months: on or after the first day of the month 11 months before this one. That's the same window as the monthly charts. For each stage from New to Won, it shows the total value of the deals that got at least that far.
   - A lost deal counts up to the furthest stage it reached before it was lost. Each deal records the furthest stage it has reached.
6. **Stage-change entries.** The app writes entries such as "Moved from Proposal to Negotiation" by itself. They can't be edited or deleted. They show on the deal's timeline, on its main contact's timeline and in the dashboard's recent activity. They're deleted with the deal.
7. **Moving a deal back out of Won or Lost.**
   - The deal takes its new stage's usual probability.
   - It keeps its close date. If the deal closed some time ago, it shows as late until the date is changed.
   - The main contact stays a customer.
8. **Which contact an activity is linked to.**
   - An activity logged on a deal is linked to the deal's main contact at that time. If the main contact changes later, the activity stays linked to the earlier contact.
   - On a contact's page, "their deals" means the deals where they are the main contact. An activity logged on a contact can be tied only to one of those deals.
9. **Whole dollars.** Values are whole US dollars. Expected revenue is shown rounded to the nearest dollar.
10. **No coverage targets, for now.**
    - The backend and frontend still have their unit tests, and the end-to-end tests still run, but `npm test` doesn't measure coverage.
    - `docs/intent.md` now lists a coverage target under its open questions, as something for later.
11. **Large boards.** The board shows every open deal. Its columns aren't virtualized: they draw every card, not just the visible ones. The target is a smooth board with up to 1,000 cards. Beyond that, the Deals table is the better tool.

## 1. Scope

The MVP is everything in `docs/intent.md`:
- the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline
- the four kinds of record
- activity timelines and follow-ups
- the sample data
- the commands to run the app, reset the data and test it

It's for one person on one computer, in light mode, on a laptop or desktop screen.

As in the intent, these are out of scope:
- sign-in, accounts or several users
- dark mode or layouts for phones
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data

## 2. Requirements

### 2.1 General

- **Saving:** every change is saved as soon as it's made. Changes are still there after a browser refresh and after the app restarts.
- **Offline:** the app works without an internet connection. No fonts, scripts or images are loaded from the internet.
- **Browsers:** the app works in current Chrome and Edge. Layouts are designed for 1280 px wide and up, and stay usable down to 1024 px.
- **Speed:** these targets are for a typical laptop with up to 5,000 records in each table. Searching, sorting and paging a table responds within half a second. The dashboard loads within a second. Dragging a card on the board feels instant.
- **Formats:**

  | What | Format |
  |---|---|
  | Date | Dec 11, 2026 |
  | Date and time | Dec 11, 2026, 2:30 PM |
  | Money | $12,500: whole dollars, always with the $ |
  | Money on chart axes | May be shortened, such as $120K or $1.2M |
  | Probability | 40% |

- **"Today"** is the computer's local date. Late, overdue, due soon, this month and the last 30 days all count from it.
- **Wording:** plain business English, with short labels and no exclamation marks. Examples: "Add deal", "Log activity", "Mark done".

### 2.2 Records

Every record also has a created time and an updated time. These aren't shown, but some features use them.

**Organization**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Website | No | Stored as typed. Shown as a link, with `https://` added if there's no scheme |
| Industry | No | Free text up to 100 characters. The form suggests industries already in use |
| Notes | No | Up to 5,000 characters, several lines |

**Contact**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Email | No | Must look like an email address |
| Phone | No | Free text up to 50 characters |
| Job title | No | Up to 200 characters |
| Organization | No | One organization |
| Status | Yes | Lead, Qualified or Customer. A new contact starts as Lead |

**Deal**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Organization | Yes, when created | Can be changed but not cleared by hand. It's empty only if its organization was deleted, and the deal can then be saved without one |
| Main contact | No | Any contact. Picking a contact who has an organization fills in the deal's organization if it's empty |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost |
| Value | Yes | Whole US dollars, from 0 to 1,000,000,000 |
| Probability of close | Yes | Whole percent, 0 to 100. Starts at the stage's usual probability |
| Close date | No | The expected close date while the deal is open, and the actual one once it's won or lost |

**Activity**

| Field | Required | Rules |
|---|---|---|
| Type | Yes | Note, Call or Email. Stage-change entries are a fourth type that only the app creates |
| Description | Yes | 1 to 5,000 characters |
| When it happened | Yes | Date and time. Defaults to now |
| Contact, deal | At least one | See "Activities and timelines" in 2.3 |
| Follow-up date | No | A date |
| Done | No | Applies only to activities with a follow-up date. Starts as not done |

### 2.3 Rules

**Stages and probability**

- The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open and the last two are closed.
- The usual probability of close for each stage is: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
- In the deal form, choosing a stage sets the probability field to that stage's usual probability. Choosing Won or Lost also sets the close date field to today. You can change either before saving.
- When a deal's stage changes, its probability becomes the new stage's usual probability. The exception is an edit that sets the probability as well, which keeps the probability that was set. This applies however the stage changes: by drag, in the form or on the deal's page.
- A probability set by hand stays until the stage changes.
- A deal's expected revenue is its value times its probability.

**What happens when a deal changes stage**

1. An entry such as "Moved from Proposal to Negotiation" is added to the deal's timeline. It is dated now and linked to the deal's main contact.
2. If the new stage is Won or Lost, the close date becomes today. As with probability, an edit that sets the close date as well keeps the date that was set. The close date can be edited afterwards.
3. If the new stage is Won and the main contact isn't already a customer, the main contact becomes a customer, and a message says so: "Maya Chen is now a customer." The status can be changed back by hand. Moving the deal out of Won later doesn't change the contact back.
4. The deal's furthest stage reached is updated. The funnel uses it (decision 5).

Moving a card within its own column doesn't change its stage, so none of this happens.

Creating a deal isn't a stage change, so no timeline entry is added. A deal created at Won or Lost does follow rules 2 and 3: an empty close date is set to today, and a deal created at Won makes its main contact a customer.

**Late deals**

A deal is late when it's open and its close date is before today. A late deal has a "Late" badge in the Deals table, on its pipeline card and on its own page.

**Order on the board**

- Each deal has a place in its stage's column. A dropped card stays where it was dropped, including after a refresh.
- A new deal goes to the top of its column. A deal whose stage changes through the form or its page also goes to the top of its new column.
- The Won and Lost columns show only deals whose close date is no more than 30 days before today.

**Deleting**

- Every delete asks first. The message says what will happen to the linked records. Counts of zero are left out.

  | Deleting | Message |
  |---|---|
  | Organization | "Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization." |
  | Contact | "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted." |
  | Deal | "Delete Website redesign? The 6 activities logged on this deal will be deleted." |
  | Activity | "Delete this call?" |

- **Deleting an organization:** its contacts and deals stay, without an organization.
- **Deleting a contact:**
  - Their deals stay, without a main contact.
  - Activities logged on the contact are deleted.
  - Activities logged on a deal and linked to the contact stay on the deal, and are no longer linked to the contact.
- **Deleting a deal:**
  - Activities logged on the deal are deleted, including its stage-change entries.
  - Activities logged on a contact and tied to the deal stay on the contact, and are no longer tied to the deal.

**Activities and timelines**

- **An activity logged on a contact** is linked to that contact. It can also be tied to one of their deals, and then it shows on both timelines.
- **An activity logged on a deal** is linked to the deal and, automatically, to the deal's main contact at that moment. It shows on both timelines.
- Each activity remembers which record it was logged on. That decides what happens to it when something is deleted (above).
- **Editing an activity:** you can change its type, description, when it happened, follow-up date and done. If it was logged on a contact, you can also change which deal it's tied to. The record it was logged on can't be changed. Stage-change entries can't be edited or deleted.
- **A deal's timeline** shows every activity linked to the deal.
- **A contact's timeline** shows every activity linked to the contact, including the stage changes of deals they were the main contact for.
- **Timeline order:** newest first, by when the activity happened. Activities that happened at the same time are ordered newest-created first.

**Follow-ups**

- An activity with a follow-up date is a follow-up. It stays open until it's marked done.
- **Overdue:** open, with a follow-up date before today.
- **Due soon:** open, with a follow-up date from today to 6 days after today. That's 7 days, today included.
- Later follow-ups show only on timelines.
- A follow-up can be marked done from the dashboard or from a timeline. On a timeline it can also be marked not done again.

### 2.4 Screens

**Layout**

- A sidebar on the left shows the name Accountable and the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The current section is highlighted.
- Each page has a header with its title and its main action, such as "Add deal".
- **Addresses:**
  - `/` for the dashboard
  - `/organizations` and `/organizations/:id`
  - `/contacts` and `/contacts/:id`
  - `/deals` and `/deals/:id`
  - `/pipeline`
- A table's search, sort, page and filter are kept in the address. Refresh, back and forward keep you on the same view.

**Tables (Organizations, Contacts and Deals)**

- Each table sits on a white panel with a search box above it, and an "Add organization", "Add contact" or "Add deal" button.
- **Sorting:** click a column heading to sort by it, and click again to reverse. An arrow shows the direction. The default is Name, A to Z.
- **Search:** finds the text anywhere in the listed fields, ignoring case. It covers all records, starts a quarter of a second after typing stops, and goes back to page 1.
- **Paging:** 25 rows a page, with 50 or 100 to choose from. A line such as "1–25 of 312" shows where you are.
- **Rows:** each row has Edit and Delete. Clicking a row opens the record.
- **Empty states:**
  - With no records: "No contacts yet", with the Add button.
  - With no matches: "No contacts match "acme"", with a way to clear the search.

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Deals (count) | Name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization name, main contact's name |

- **Contacts:** a status filter (All, Lead, Qualified, Customer) works together with the search.
- **Deals:** sorting by stage follows the pipeline order. A late deal's close date is shown in the darker Raspberry, with a "Late" badge.

**Organization page**

- The organization's name, industry, website (as a link) and notes, with Edit and Delete.
- Its contacts (name, job title, email, status), with "Add contact". The organization is filled in on the new contact.
- Its deals (name, stage, value, close date, Late badge), with "Add deal". The organization is filled in on the new deal.

**Contact page**

- The contact's status badge, email (opens email), phone, job title and organization (as a link), with Edit and Delete.
- Their deals, with "Add deal". The contact and their organization are filled in on the new deal.
- Their timeline, with "Log activity".

**Deal page**

- The deal's organization and main contact (as links), stage, value, probability, expected revenue, and close date (with the Late badge if it applies), with Edit and Delete.
- A stage control, with the six stages in order, to move the deal.
- Its timeline, with "Log activity".

**Pipeline**

- **Header:** the number of open deals, their total value and their expected revenue. Under it, a slim pipeline strip shows how the open value splits across the stages (3.7).
- **Columns:** six, one per stage, in order.
  - Each column's header is filled with the stage's color and shows the stage name and an "Add deal" button.
  - Under the header: the number of cards, their total value, their expected revenue and the stage's usual probability.
  - The Won and Lost columns say "Closed in the last 30 days" in place of the probability.
- **Cards:** each card shows the deal name, organization, value and close date, plus a Late badge if it applies. Clicking a card opens the deal.
- **Moving a card:** drag it to another column or within its column, and drop it anywhere.
  - The keyboard works too: Space picks the card up, the arrow keys move it and Space drops it.
  - All the figures update as soon as the card is dropped.
  - If saving fails, the card goes back to where it was and a message explains what happened.
- **Adding:** each column has an "Add deal" button that opens the deal form at that stage. The new card goes at the top of the column.
- **Scrolling:** each column scrolls on its own. On a narrow screen the board scrolls sideways.

**Dashboard**

- **Header:** a heading with today's date.
- **Four figures:**
  - Revenue won this month, with last month's figure beside it.
  - Deals won this month, with last month's figure beside it.
  - Open pipeline: the open deals' total value and how many there are.
  - Expected revenue: the open deals' total value weighted by their probability of close.
- **Line chart:** revenue won each month, for the last 12 months.
- **Bar chart:** deals won each month, for the last 12 months.
- **Funnel:** for New through Won, the value of the deals that reached each stage (decision 5). Each stage is labeled with its value, its number of deals and its share of New.
- **Open pipeline by stage:** the value, number of deals and expected revenue of each open stage, shown as one bar split in proportion to each stage's value (3.7).
- **Follow-ups:**
  - Two groups, Overdue (oldest first) and Due soon (soonest first).
  - Each follow-up shows its description, its contact or deal (as a link), its date and a "Mark done" checkbox.
  - Every overdue and due-soon follow-up is listed, with no limit.
- **Recent activity:** the 10 latest timeline entries, including stage changes, whose time isn't in the future. Each links to its contact or deal.
- **Hover:** each chart shows the exact figures when you hover over it.

**Logging activity and the timeline**

- **"Log activity"** opens a small form above the timeline with these fields:
  - Type: Note, Call or Email.
  - Description.
  - When it happened, which defaults to now.
  - Follow-up date, which is optional.
  - On a contact's page only, the deal the activity is tied to, which is optional.

  On a deal's page, the form also says that the activity will show on the main contact's timeline.
- **Each timeline entry shows:**
  - an icon for its type
  - the description
  - the date and time
  - a link to the other record it's linked to
  - its follow-up, as Overdue, "Due Dec 14" or Done, with a checkbox
  - a menu with Edit and Delete, except on stage-change entries
- **Long timelines:** a timeline shows its 50 newest entries. A "Show more" button loads the next 50.

**Forms and messages**

- **Forms:** adding and editing open in a dialog.
  - Required fields are marked.
  - Errors appear under the field, in plain words: "Enter a name".
  - Save is disabled while saving.
  - Esc or Cancel closes the dialog without saving.
- **Choosing an organization or contact:** you type to search, and the matches come from the server. The deal form lists the chosen organization's contacts first.
- **After a save:** a short message, such as "Deal added".
- **If the server can't be reached:** "Can't reach the Accountable server. Check that it's running, then try again.", with a Retry button.
- **If a record no longer exists:** "This deal doesn't exist. It may have been deleted.", with a link back to the list.

### 2.5 Sample data

The sample data is fixed. Every reset produces the same records, with dates counted back and forward from the day the data is created. Every name is made up. There are no real companies or people.

**Organizations:** about 20, across 8 industries: software, manufacturing, healthcare, retail, logistics, financial services, education and hospitality.

**Contacts:** about 60.
- Roughly a third each are leads, qualified contacts and customers.
- A few have no organization.

**Deals:** about 80, with values from $2,000 to $150,000.
- About 35 won or lost over the past 12 months, with more won than lost.
- At least 4 won and 2 lost in the last 30 days, so those columns aren't empty.
- About 40 open, spread across the four open stages, expected to close in the next 1 to 4 months.
- About 5 open deals already late.

**Activities:** about 250, including the stage changes each deal went through.
- About 8 follow-ups overdue.
- About 8 follow-ups due in the next 7 days.
- About 10 follow-ups due later.
- Some follow-ups already done.

The sample data has every stage and every status, so every screen and chart has something to show.

### 2.6 Commands

| Command | What it does |
|---|---|
| `npm run dev` | Downloads the libraries if they're missing or out of date, starts the backend and the frontend, creates and seeds the database if it's new, and opens the dashboard in the browser |
| `npm run seed` | Resets the data to the sample data. It works while the app is running; refresh the browser afterwards |
| `npm test` | Runs every test, and fails if any test fails |

`docs/STATUS.md` lists the programs to install first (Node.js 24 or later, uv, and Chrome or Edge) and says how to run the app.

### 2.7 Quality

- `npm test` runs:
  - the backend unit tests (pytest)
  - the frontend unit tests (Vitest)
  - the end-to-end tests (Playwright with the installed Chrome)
- It fails if any test fails. There are no coverage targets for now (decision 10).
- The tests use their own database, so running them never changes your data.
- An end-to-end test fails if the browser's console shows an error.
- Before the MVP is called done, someone uses it end to end in a real browser, as success criterion 8 describes.

## 3. Design

### 3.1 Architecture

```
Browser: the React app
    |  JSON over HTTP, /api/...
Vite dev server, port 5173  --proxies /api-->  FastAPI on uvicorn, port 8000  -->  SQLite file
```

- `npm run dev` first runs `scripts/ensure-installed.mjs`, which uses only what comes with Node.js. It runs `npm install` if `node_modules` is missing or `package-lock.json` has changed since the last install, and does nothing otherwise. The Python packages are installed by `uv run` the same way.
- `npm run dev` then uses `concurrently` to start uvicorn (through `uv run`) and Vite. Both listen only on 127.0.0.1.
- Vite passes `/api` requests on to the backend, so the frontend and the API share one address and no CORS setup is needed.
- The database file is `data/accountable.db` at the repo root. The `*.db` rule in `.gitignore` already keeps it out of git. The environment variable `ACCOUNTABLE_DB_PATH` points the app at another file, and the tests use it.

### 3.2 Repo layout

```
package.json              root npm scripts; workspaces: ["frontend"]
pyproject.toml, uv.lock   the Python project; installs the package `accountable` in editable mode
scripts/
  ensure-installed.mjs    installs the libraries before `npm run dev` if they're missing or out of date
backend/
  accountable/
    main.py               FastAPI app: routers, and on start: create tables, seed if the database is new
    db.py                 engine, connections, SQLite settings (foreign keys on, WAL)
    tables.py             SQLAlchemy Core table definitions
    errors.py             the errors services raise, sent as 404, 409 or 422
    stages.py             stage order, usual probabilities, open/closed
    clock.py              today() and now(), replaced in tests
    listing.py            search, sort and paging for the tables
    seed.py               sample data; `uv run python -m accountable.seed`
    organizations/        router.py, service.py, schemas.py
    contacts/             the same
    deals/                the same, plus board.py for card order and the pipeline
    activities/           the same
    dashboard/            the same
  tests/
frontend/
  src/
    api/                  fetch client and query keys
    components/           what several features share: layout, DataTable, ConfirmDelete, badges, ...
    features/             organizations, contacts, deals, activities, pipeline, dashboard;
                          each with its pages, forms and api.ts
    lib/                  format.ts (money, dates, percent), stages.ts
    theme/                Mantine theme, brand colors, fonts
e2e/
  playwright.config.ts
  *.spec.ts
```

The code is grouped by feature, so a later area such as invoices becomes a new folder. `docs/plan.md` gives the rules for how the folders use each other.

### 3.3 Data model

The tables are defined in SQLAlchemy Core.
- Ids are integers.
- Foreign keys are enforced.
- Times are stored in UTC as ISO 8601.
- Dates are stored as `YYYY-MM-DD`.
- On start, the app creates any tables that are missing. There's no migration tool in the MVP.

**organizations**
- `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at`

**contacts**
- `id`, `name`, `email`, `phone`, `job_title`, `created_at`, `updated_at`
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `status`: one of `lead`, `qualified`, `customer`

**deals**
- `id`, `name`, `created_at`, `updated_at`
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `contact_id`: links to contacts; set to empty when the contact is deleted
- `stage`: one of the six stages
- `value`: a whole number, 0 or more
- `probability`: a whole number from 0 to 100
- `close_date`: may be empty
- `position`: the card's place in its column
- `furthest_stage`: from New to Won

**activities**
- `id`, `description`, `occurred_at`, `created_at`, `updated_at`
- `type`: one of `note`, `call`, `email`, `stage_change`
- `logged_on`: `contact` or `deal`
- `contact_id`, `deal_id`: set to empty when the linked record is deleted
- `follow_up_date`: may be empty
- `done`
- `from_stage`, `to_stage`: filled in only for stage changes
- A check makes sure the record named in `logged_on` is always filled in.

**Deleting:** a delete first removes the activities logged on the record. The foreign keys then empty the remaining links. Each delete runs in a single transaction.

**Indexes** keep the lookups quick:
- contacts by organization and by status
- deals by organization, by contact, by stage and position, and by close date
- activities by contact and time, by deal and time, by follow-up date and done, and by time

### 3.4 API

Every endpoint is under `/api`, sends and receives JSON, and uses snake_case names.

**Errors** use FastAPI's `{"detail": ...}` shape:
- 404 when a record doesn't exist.
- 422 when validation fails, with one error per field, so the form can show each error under its field.
- 409 when someone tries to edit or delete a stage-change entry.

**List endpoints** take:
- `q`: the search text
- `sort`: a column from a fixed list
- `order`: `asc` or `desc`
- `page`: starting at 1
- `page_size`: 25, 50 or 100

They return `{items, total, page, page_size}`. Rows with an empty sort value go last, and ties are broken by id, so paging never skips or repeats a row.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/organizations` | Sort by name, industry, website, contact_count or deal_count |
| GET | `/api/organizations/industries` | The industries in use, for suggestions |
| POST | `/api/organizations` | |
| GET | `/api/organizations/{id}` | Includes `contact_count` and `deal_count` for the delete message |
| PATCH, DELETE | `/api/organizations/{id}` | |
| GET | `/api/contacts` | Filter by `status` and `organization_id`. Sort by name, organization, job_title, email, phone or status |
| POST | `/api/contacts` | |
| GET | `/api/contacts/{id}` | Includes the organization, `deal_count` and `logged_activity_count` |
| PATCH, DELETE | `/api/contacts/{id}` | |
| GET | `/api/deals` | Filter by `organization_id` and `contact_id`. Sort by name, organization, contact, stage, value, probability, expected_revenue or close_date. Each item includes `expected_revenue`, `is_late`, and the organization's and contact's names |
| POST | `/api/deals` | Goes to the top of its column. Follows the Won and Lost rules in 2.3 |
| GET | `/api/deals/{id}` | Includes `logged_activity_count` |
| PATCH | `/api/deals/{id}` | Follows the stage-change rules if the stage changes |
| DELETE | `/api/deals/{id}` | |
| POST | `/api/deals/{id}/move` | Body: `{stage, before_deal_id}`. Places the deal just before that deal in the column; `null` means at the bottom. Follows the stage-change rules if the stage changes. Returns the deal, and the contact if it became a customer |
| GET | `/api/pipeline` | Each stage's cards and totals, and the open-deal totals |
| GET | `/api/activities` | One timeline: `contact_id` or `deal_id`, newest first, 50 at a time |
| POST | `/api/activities` | Body: `logged_on`, the record's id and the activity's fields |
| PATCH, DELETE | `/api/activities/{id}` | |
| GET | `/api/dashboard` | Everything on the dashboard, in one response |
| GET | `/api/health` | Lets the test runner know the server is up |

`/api/dashboard` returns:
- `today`
- `kpis`: revenue and deals won this month and last month, open value and count, and expected revenue
- `monthly`: 12 entries of `{month, revenue_won, deals_won}`
- `funnel`: 5 entries of `{stage, value, count}`
- `open_by_stage`: 4 entries of `{stage, value, expected_revenue, count}`
- `follow_ups`: `{overdue, due_soon}`
- `recent_activity`

The backend does all of this arithmetic in SQL.

### 3.5 Backend design

- **Routers and services:** routers only read requests and shape responses. The rules in 2.3 live in each feature's `service.py`, which knows nothing about HTTP. One function handles every stage change, and creating, editing and moving deals all call it.
- **Transactions:** each request that changes data runs in a single transaction.
- **Validation:** Pydantic does it. Text is trimmed, and an empty optional field is stored as empty, not as a blank string.
- **Search:** case-insensitive `LIKE`, built with SQLAlchemy. `%` and `_` in the search text are treated as plain characters.
- **Sorting:** each sort key maps to a fixed column or expression. Anything else is rejected.
- **The clock:** `clock.today()` and `clock.now()` use the computer's local time. Tests replace them to fix the date.
- **Seeding:**
  - On start, the app creates and seeds the database if the file is new.
  - `npm run seed` empties the tables and reseeds them, leaving the file in place. Windows doesn't allow deleting a file that's in use, so this lets the reset work while the app is running.
  - The seed uses a fixed random seed, so the same data comes back each time.

### 3.6 Frontend design

| Need | Library |
|---|---|
| Components, forms, dialogs, date pickers, messages | Mantine (`core`, `form`, `dates`, `notifications`, `modals`) |
| Icons | Tabler Icons |
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table, with the server doing the sorting and paging |
| Charts | Recharts |
| Drag and drop | dnd-kit (`core` and `sortable`) |
| Dates | Day.js |
| Fonts, bundled for offline use | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Unit tests | Vitest, Testing Library, user-event, MSW, jsdom |
| Running both servers | `concurrently`, at the root |

- **Where state lives:** data from the server is kept by TanStack Query. A table's state lives in the address. There's no other global store.
- **Keeping views up to date:** each change refreshes the queries it affects. For example, moving a deal refreshes the deals list, the deal, its timelines, the pipeline and the dashboard.
- **Instant board updates:** the board updates its cache before the server answers. It works out the column and board totals again from that cache with a small, separately tested function, and undoes the change if the server returns an error.
- **Shared code:**
  - One `DataTable` component gives all three tables their search, sortable headings, paging and row actions.
  - All formatting goes through `lib/format.ts`.
  - The stage list, probabilities and colors come from `lib/stages.ts`, which mirrors the backend's `stages.py`.

### 3.7 Visual design

These rules come from the brand skill, which takes priority over general design advice.

**Type**
- Headings and body use Instrument Sans.
- Instrument Serif is only for accents, such as the dashboard's heading line and empty-state lines.
- JetBrains Mono is for numbers and identifiers: money, percentages and counts in tables, figures and cards. It uses tabular figures, so numbers line up in a column.

**Surfaces**
- The page background is `#F0F4F5`.
- Panels and cards are white and rounded, with no outline.
- Shadows appear only on a card being dragged, on dialogs and on menus.

**Avoid**
- A border on one edge of a panel or card. That rules out a colored stripe down the side of a pipeline card: the stage's color is in the column header, or shows as a dot or a badge.
- A single line across the top of the page.
- Gradient fills. Charts use flat fills.

**Ink**
- Text is Midnight `#073B4C`.
- Secondary text is Slate `#4F6E78`. It has 5.5:1 contrast on white and 4.9:1 on the page background.

**Colors** (contrast was measured for each one):

| Color | Fill | Text on the fill | Shade for small text on light backgrounds |
|---|---|---|---|
| Sea Green | `#06D6A0` | Midnight (6.4:1) | `#057A5C` (5.3:1 on white, 4.8:1 on the page) |
| Marigold | `#FFC145` | Midnight (7.5:1) | `#8A5A00` (5.9:1, 5.4:1) |
| Coral | `#F78C6B` | Midnight (5.1:1) | `#A65A3C` (5.1:1, 4.6:1) |
| Cerulean | `#118AB2` | White, large or bold text only (4.0:1) | `#0B6F90` (5.7:1, 5.1:1) |
| Raspberry | `#EF476F` | White, large or bold text only (3.6:1) | `#BE2A52` (5.8:1, 5.2:1) |
| Slate | `#5A7882` | White (4.7:1) | `#4F6E78` (5.5:1, 4.9:1) |

**Where each color is used**
- **Buttons:**
  - Primary: Sea Green, with Midnight text.
  - Secondary: white, with Midnight text.
  - Delete: `#BE2A52`, with white text.
- **Links:** Cerulean `#0B6F90`.
- **Focus ring:** Cerulean.
- **Late and Overdue:** Raspberry.
- **Due soon:** Cerulean.
- **Confirmation messages:** Sea Green.

**Stages and statuses**
- **Stages:** New Slate, Qualified Marigold, Proposal Cerulean, Negotiation Coral, Won Sea Green, Lost Raspberry (decision 1).
- **Contact statuses** follow the brand's order for three things side by side: Customer Sea Green, Qualified Marigold, Lead Coral.
- A color always appears with its name.

**Badges** use a light tint of the color as the background, with the color's darker shade as the text. Examples are the stage, the status, Late, Overdue and Due soon.

**Pipeline cards** have:
- the deal name in semibold Midnight
- the organization in Slate
- the value in JetBrains Mono
- the close date
- a Late badge above the name, if the deal is late
- no stage color: that is in the column header

**Charts**

These follow the dataviz rules, with the brand's colors.

- **Revenue won (line):**
  - The line is 2 px, in the darker Sea Green `#057A5C`, over a flat, light Sea Green fill.
  - Hovering shows a crosshair and a tooltip with the month, the revenue and the number of deals won.
- **Deals won (bars):**
  - Bars are in `#057A5C`, with 4 px rounded tops and 2 px gaps.
  - Hovering over a bar shows a tooltip.
- **Funnel:**
  - Horizontal bars, in each stage's fill color.
  - The labels (stage, value, number of deals, share of New) sit above the bars in Midnight, not inside them.
- **Open pipeline by stage:** the pipeline strip, described under "The chosen look" below.
- **On every chart:**
  - One y-axis.
  - Light grid lines.
  - Axis text in Slate.
  - A heading, and a short line saying what the chart counts, such as "Deals won, by close date, last 12 months".

**The chosen look: Signal (mockup 3)**

Signal was chosen on Dec 11, 2026, from three mockups in `docs/mockups/`: 1 Ledger, 2 Desk and 3 Signal. It was the one the user liked best.

The build should look like `docs/mockups/3-signal.html` and its two screenshots, `3-signal-dashboard.png` and `3-signal-pipeline.png`. The mockup's records are made up. Where the mockup and this spec disagree, this spec wins.

- **Navigation:**
  - It sits straight on the page background, with no panel.
  - The current section is a Midnight pill, with Sea Mist text and a Sea Green icon.
  - The logo mark sits beside the name Accountable. It is a Midnight rounded square with three rising bars in Sea Green, Marigold and Coral.
- **The four figures are colored tiles:**
  - Revenue won this month on Sea Green.
  - Deals won this month on Marigold.
  - Open pipeline on Coral.
  - Expected revenue on Midnight, with a Sea Mist label and a white figure.

  The first three have Midnight text.
- **The pipeline strip:**
  - One bar, split in proportion to the value in each open stage. Each part is in its stage's color, with a 3 px gap between parts.
  - Under each part are the stage, its value, its number of deals and its expected revenue. Hovering over a part shows the same figures.
  - The dashboard shows the strip full size, under the tiles.
  - The board shows a slim version under its header, with only the stage names and values.
- **Dashboard order:**
  1. The header: "Dashboard", today's date and "Add deal".
  2. The four tiles.
  3. The pipeline strip.
  4. Revenue won by month, across the full width.
  5. The funnel, with deals won by month under it, beside the follow-ups.
  6. Recent activity, across the full width, in two columns.
- **Board columns:**
  - Each column's header is filled with its stage color. It shows the stage name in 19 px bold and the "Add deal" button.
  - 19 px bold counts as large text, so white on Cerulean (4.0:1) and on Raspberry (3.6:1) is readable enough (decision 2). The other headers use Midnight text, except New (Slate), which uses white.
  - The column's figures sit under the header, on the page background.
  - Column scrollbars are hidden, but the columns still scroll.
- **Rounding:**

  | Element | Rounding |
  |---|---|
  | Tiles | 22 px |
  | Panels | 20 px |
  | Column headers | 14 px |
  | Cards | 12 px |
  | Buttons | 10 px |

### 3.8 Testing design

**Backend: pytest, with FastAPI's TestClient**
- Each test gets a fresh SQLite file, through `ACCOUNTABLE_DB_PATH`, and a fixed clock.
- There's no coverage target for now (decision 10).
- The tests cover:
  - validation
  - every rule in 2.3: stage changes and probability, close date, becoming a customer, furthest stage, card order, the three delete rules, activity links and the follow-up windows
  - search, sort and paging
  - the dashboard's figures, checked against small data sets worked out by hand
  - that the sample data includes every stage, every status, overdue and due-soon follow-ups, and deals won and lost in the last 30 days
  - that data survives reopening the database file, which is what happens on a restart
  - the speed targets, using a data set with 5,000 records in each table

**Frontend: Vitest, with Testing Library and MSW**
- There's no coverage target for now (decision 10). The end-to-end tests cover the screens.
- The unit tests cover the logic most likely to break:
  - the formatters and the stage helpers
  - `DataTable`: the search delay, sorting, paging and keeping the state in the address
  - the forms: validation, and choosing a stage setting the probability
  - the delete messages
  - the board's totals, and its instant update and undo

**End-to-end: Playwright Test with `channel: 'chrome'`**
- The test run starts its own backend on port 8001, with a freshly seeded `e2e/.data/e2e.db`, and its own frontend on port 5174.
- Each test creates the records it needs, with names no other test uses, so the tests don't depend on each other.
- A test fails if the browser's console shows an error or an API request fails.
- There is at least one test for each of success criteria 1 to 6.
- The board is tested by dragging with step-by-step mouse moves, and with the keyboard.
- Refreshing the page is checked after each kind of change.

### 3.9 Performance

- The server does the paging, searching, sorting, counting and dashboard arithmetic, using the indexes in 3.3.
- The board loads in one request, which returns only what the cards show.
- Cards and column totals are memoized, so a drag redraws only what changed.

### 3.10 Later

These choices keep the later steps in the intent open:
- SQLAlchemy Core with no SQLite-only SQL. Moving to Postgres on Supabase then changes the connection settings and adds a migration tool (Alembic).
- Times are stored in UTC.
- Every row has `created_at` and `updated_at`. Recording which user made each change will be a new column.
- The API sits under `/api`. On Render, FastAPI can serve the built frontend from the same address.

## 4. Success criteria and where they're covered

| # | Criterion (short) | Spec | Tests |
|---|---|---|---|
| 1 | One command, lands on the dashboard with sample data | 2.5, 2.6, 3.5 | E2E: opening the app; pytest: seed |
| 2 | Add, search, sort, page, edit and delete; persistence; delete rules; reset | 2.3, 2.4, 3.3, 3.4 | E2E per table; pytest: lists, deletes, restart, seed |
| 3 | Status filter; linked records on each page | 2.4 | E2E: contact filter, record pages |
| 4 | Drag changes stage and probability; drop position kept; totals; late; Won and Lost for the last 30 days | 2.3, 2.4, 3.6 | E2E: board; Vitest: totals and undo; pytest: move |
| 5 | Timelines on both records; stage-change entries; follow-ups overdue or due soon | 2.3, 2.4 | E2E: timelines and dashboard; pytest: links and windows |
| 6 | Dashboard figures match; won deal by month; contact becomes customer | 2.3, 2.4, 3.4 | pytest: dashboard figures; E2E: win a deal |
| 7 | Sharp, on-brand, stunning dashboard with line, bar and pipeline visuals | 2.4, 3.7 | Mockups, then a Playwright comparison with the chosen mockup |
| 8 | Used end to end in a real browser | 2.7 | Done by hand before the MVP is called done |
