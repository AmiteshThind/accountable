# Spec: the Accountable MVP

This is the requirements and design for the MVP in `docs/intent.md`. The look follows the brand: Instrument Sans for text, Instrument Serif for a rare accent, JetBrains Mono for figures, the Sea Green / Marigold / Coral / Cerulean / Raspberry palette, light surfaces, and plain labels.

## Chosen look

Mockup 2, the Rail, in `docs/mockups/2-rail.png` (source `docs/mockups/2-rail.html`). The dashboard keeps follow-ups and recent activity in a column on the right, with the two charts side by side and the funnel beneath them. The pipeline summary adds a bar of how open value is split across the four open stages, and the Won and Lost columns are narrower than the open stages. Sections 2.3 and 2.4 follow that screenshot.

## Decisions

Confirmed for this MVP:

1. **Stage probabilities** are New 10%, Qualified 30%, Proposal 50%, Negotiation 70%, Won 100%, Lost 0%. Won and Lost cannot be overridden.
2. **Moving a deal to Won or Lost** sets its close date to today and its probability to that stage's fixed value. If the deal is won and it has a main contact who is not yet a customer, that contact becomes a customer.
3. **Deleting a contact** keeps their deals, clears the main-contact link, and deletes activities logged on that contact. **Deleting a deal** deletes its activities and its stage-change entries. The organization and contact stay.
4. **After an organization is deleted**, its deals stay and show "No organization". The next edit of such a deal asks for an organization before it can be saved. New deals still require one.
5. **A contact's timeline** includes their own activities, plus activities and stage changes on deals where they are the main contact.
6. **Won and Lost stay on the board**, every closed deal, each column scrolling on its own. Sample data is sized so those columns stay usable and the monthly charts still have wins across the year (section 1.5).
7. **Reopening** a won or lost deal (dragging it back to an open stage) sets the probability to the new stage's usual value, keeps the close date for editing, and leaves the contact's status as it is.

## 1. Requirements

### 1.1 Who and where

- One person: a solo founder selling B2B services, on their own computer, in a desktop browser.
- Light mode only. Designed for a laptop or desktop, comfortable at 1440×900 and usable from 1280×800 up. Narrower windows scroll sideways. There is no phone layout.
- No sign-in. The app opens straight onto the dashboard.
- It runs locally with no internet connection. Data is a SQLite file on that computer.
- Every create, edit, delete, move, and follow-up saves immediately. It is still there after a refresh and after the app starts again.
- `npm run dev` is the everyday command. `docs/STATUS.md` will also document the one-time setup: install Node and uv, then `npm install`.
- `npm run seed` wipes the database and loads the sample data again.

### 1.2 Records

**Organization.** A client company.

| Field | Rules |
|---|---|
| Name | Required |
| Website | Optional. Shown as a link. `https://` is added when it is missing |
| Industry | Optional |
| Notes | Optional, long text |

An organization has many contacts and many deals.

**Contact.** A person. A lead is a contact whose status is Lead. There is no separate leads list.

| Field | Rules |
|---|---|
| Name | Required. One field for the full name |
| Email | Optional. If present, it must look like an email address |
| Phone | Optional. Any format |
| Job title | Optional |
| Organization | Optional. A contact can be saved with none |
| Status | Required: Lead, Qualified, or Customer. A new contact starts as Lead |

**Deal.** A potential sale.

| Field | Rules |
|---|---|
| Name | Required |
| Organization | Required on create and on edit, except a deal left behind by a deleted organization (call 4) |
| Main contact | Optional. The picker lists that organization's contacts first, then other contacts |
| Stage | Required: New, Qualified, Proposal, Negotiation, Won, Lost. A new deal starts at New, or at the column it is added from |
| Value | Required. Whole US dollars, zero or more |
| Probability | Whole percent, 0 to 100. Comes from the stage. On an open deal it can be set by hand, and that value is kept until the stage changes |
| Close date | Optional. Expected date while the deal is open. Actual date once it is won or lost |
| Position | Whole number. Place in its pipeline column. Stored, not shown as a field |

**Activity.** Something that happened, or a follow-up, on exactly one record: one contact or one deal.

| Field | Rules |
|---|---|
| Type | Required: Note, Call, or Email. Starts as Note |
| Description | Required |
| Related record | The contact or the deal it was logged from. It cannot be moved to the other kind of record |
| When | Required date and time. Starts as now |
| Follow-up date | Optional |
| Done | Yes or no. Only when there is a follow-up date. Starts as not done |

**Stage change.** Written by the app when a deal's stage changes. It stores the deal, the old stage, the new stage, and when. It is not edited or deleted on its own. Creating a deal does not write one.

Every record stores when it was created and last updated.

### 1.3 Rules

**Probability**

| Stage | Usual probability |
|---|---|
| New | 10% |
| Qualified | 30% |
| Proposal | 50% |
| Negotiation | 70% |
| Won | 100% |
| Lost | 0% |

- Changing stage, from the board, the deal page, or the edit form, sets the probability to the new stage's usual value.
- On the edit form, that fill-in happens when the stage field changes. The user can still type another probability before saving an open deal. The saved value is kept, and the deal shows "Set by hand" until the next stage change.
- Won is always 100% and Lost is always 0%. The form does not offer another value.
- Moving a card inside its column changes position only.
- Expected revenue of a deal is value × probability, rounded to the nearest dollar. Totals add those rounded amounts, so the figures on screen add up.

**Winning and losing**

- Moving to Won or Lost sets the close date to today.
- Moving to Won sets the main contact's status to Customer when they have one and they are not a customer yet. Lost does not change status.
- Dragging a won or lost deal back to an open stage sets the probability to that stage's usual value, keeps the close date, and does not change the contact's status.

**Late.** An open deal (New through Negotiation) whose close date is before today. A deal with no close date is never late. Late deals stand out in the deals table and on the pipeline card, with the word Late and how many days.

**Timelines**, newest first.

- A deal's timeline: its activities and its stage changes.
- A contact's timeline: activities logged on that contact, plus activities and stage changes of deals where they are the main contact. Deal entries name the deal.
- An organization has no timeline. Its page lists its contacts and deals.
- A stage change reads "Moved from Proposal to Negotiation". The same line appears in the dashboard's recent activity.

**Follow-ups**

- An activity with a follow-up date that is not done is an open follow-up.
- It is overdue when that date is before today. A follow-up due today is upcoming and shows "Today".
- Open follow-ups appear on the dashboard until marked done. Done can be toggled on the dashboard and on a timeline.

**Deleting.** The confirmation names what will happen, with the real counts, and says it cannot be undone.

| Deleted | Kept | Removed with it |
|---|---|---|
| Organization | Its contacts and deals, with the organization cleared. Activities stay on those contacts and deals | Nothing else |
| Contact | Deals they were the main contact for, with that link cleared | Activities logged on that contact |
| Deal | Its organization and main contact | Its activities and stage changes |
| Activity | The contact or deal | Nothing else |

### 1.4 What each screen shows

**Dashboard**, the landing page. Figures match the database. Marking a deal won, or logging a follow-up, shows up here without a reload.

- Revenue won and deals won, month by month, for the last 12 calendar months including this month. Months with no wins still appear, at zero.
- Open pipeline: total value and count of deals in New, Qualified, Proposal, and Negotiation.
- Expected revenue of those open deals.
- A funnel of the four open stages. Each stage shows the value sitting in it now, the deal count, and the expected revenue. This matches that stage's column on the pipeline.
- Recent activity: the 10 newest activities and stage changes across the whole app.
- Follow-ups: every overdue one, then upcoming ones due within the next 14 days. Overdue first. Each row can be marked done.

**Organizations, Contacts, and Deals** are tables.

- Search filters as you type, ignores case, and matches the text of the columns on screen.
- Click a heading to sort. Click again to reverse. An arrow shows the direction.
- The table shows a count, such as "28 contacts", or "4 of 28 contacts" while a search or filter is on.
- A button adds a record. Each row has Edit and Delete. Clicking the rest of the row opens the record.
- All matching rows are on one page. Headings stay visible while the page scrolls.
- Contacts have a status filter: All, Lead, Qualified, Customer, each with its count. It combines with search.

| Table | Columns | Starts sorted by |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, A to Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date, soonest first. Undated deals last |

**Record pages**

- Organization: name, website, industry, notes, its contacts, and its deals. Each linked record opens its own page.
- Contact: name, status, job title, organization, email, phone, the deals they are the main contact for, and their timeline. Log activity from this page.
- Deal: name, stage, value, probability, expected revenue, close date, organization, main contact, and its timeline. Late deals say so. Log activity from this page. The stage can be changed here.

**Pipeline.** Where the founder spends most of the day. Six columns, one per stage, including Won and Lost. Closed deals stay on the board.

- Drag a card to another column to change its stage. Drop it anywhere in a column, including above or below cards in its own column, and it stays there after a refresh.
- The board shows the total value and expected revenue of open deals. Each column shows its own value and expected revenue. The figures change as soon as a card is dropped.
- A new deal can be added from a column, already at that stage, and appears at the top of the column.
- A deal still open after its close date stands out on its card.
- Won and Lost columns scroll on their own so a long history does not push the open stages off the screen.

### 1.5 Sample data

Realistic data for a solo founder selling B2B services, so every screen looks alive the first time. Companies and people are fictional. Dates are counted from the day the database is created.

- About 12 client companies across several industries, about 28 contacts, about 32 deals, and about 80 activities.
- Contacts at every status, including a few with no organization.
- Deals at every stage. Roughly half are still open. Won deals are spread across the last 12 months so most months on the charts have at least one win, including the current month. A few are lost. A few open deals are late. A few open deals have a probability set by hand. A few deals have no main contact.
- The main contact of every won deal is a customer.
- Each deal has stage changes leading to its current stage.
- Activities include notes, calls, and emails. Some follow-ups are overdue, one is due today, some are due in the next 14 days, and some are already done.
- Generated with a fixed seed, so the same day produces the same data. A brand-new database loads this data on its own. `npm run seed` replaces whatever is there with a fresh copy.

### 1.6 Out of scope

Sign-in, accounts, and more than one user. A record of who did what. Dark mode and phone layout. AI features. Email, calendar, or phone integrations. Currencies other than US dollars. Reports beyond the dashboard. Tags, custom fields, and editing the stage list. Import and export. Hosting the app for anyone but this computer.

### 1.7 Done

The MVP is done when the success criteria in `docs/intent.md` hold, and someone has used every section and every action above in a real browser, checked each screen by eye, and seen no errors in the browser console. Tests pass as well.

## 2. Design

### 2.1 Brand applied

The app ships the three brand fonts itself, so it works with no internet. They are the same families the brand names from Google Fonts.

| Font | Use |
|---|---|
| Instrument Sans | All interface text |
| JetBrains Mono | Money, dates, percentages, and counts |
| Instrument Serif | The dashboard greeting, and empty-state lines. Nowhere else |

| Token | Value | Use |
|---|---|---|
| Page | `#F0F4F5` | Page background |
| Panel | `#FFFFFF` | Panels, cards, dialogs, tables |
| Ink | Midnight `#073B4C` | Text and headings |
| Ink muted | `#4F6D77` | Labels and secondary text |
| Sea Green | `#06D6A0` | Primary buttons and the active nav item. Midnight text on this fill |
| Sea Green text | `#05775A` | Sea Green used as text or a link, and the revenue line |
| Marigold | `#FFC145` | Qualified. Midnight text on this fill |
| Marigold text | `#8A5D00` | Marigold used as text, including "Set by hand" |
| Coral | `#F78C6B` | Proposal. Midnight text on this fill |
| Coral text | `#9A4A2E` | Coral used as text |
| Cerulean | `#118AB2` | Negotiation, when the label is large. White text only at 16px or larger |
| Cerulean text | `#0B6E8F` | Cerulean as text, and the fill behind small white text |
| Raspberry | `#EF476F` | The alert color. Too light for small white text |
| Raspberry text | `#C42850` | Late, Overdue, and the Delete button (white text on this fill) |
| Sea Mist | `#CDD8DB` | Lost, Lead, and other quiet fills. Midnight text |

Sea Green and Marigold are too bright for small text, so text uses the darkened tokens above. Cerulean and Raspberry are too light behind small white text (about 4.0:1 and 3.6:1). Small text and the Delete button use the darkened fills, which clear 4.5:1.

**Stage colors.** Open stages follow the brand order for things side by side. Raspberry stays free for alerts, so it is not a stage color.

| Stage | Fill | Text on the fill |
|---|---|---|
| New | Sea Green | Midnight |
| Qualified | Marigold | Midnight |
| Proposal | Coral | Midnight |
| Negotiation | Cerulean text | White |
| Won | Midnight | White |
| Lost | Sea Mist | Midnight |

**Contact status.** Lead is Sea Mist, Qualified is Marigold, Customer is Sea Green. Text on those pills is Midnight.

**Charts**

- Revenue won: a 2.5px line in Sea Green text, on a flat Sea Green tint at low opacity. No gradient.
- Deals won: Midnight bars.
- Funnel: one bar per open stage, in that stage's color.
- Gridlines are pale and horizontal only. Axis labels use ink muted.

**Shape**

- Panels: 12px corners, no outline, no shadow. White on the page grey is the separation.
- Cards: 8px corners. A soft shadow only while a card is being dragged.
- Buttons and inputs: 8px corners. Inputs are filled with the page grey, no border, and show a 2px Sea Green ring when focused.
- Spacing scale: 4, 8, 12, 16, 24, 32px.
- Page title 22px semibold. Panel title 16px semibold. Body 14px. Pipeline cards 13px. Labels 12px. Headline figures 30px JetBrains Mono.

**Do not**

- Put a border on one edge of a panel or card, including a colored stripe.
- Put a line across the top of the page.
- Use gradient fills.
- Use row rules in tables. Rows alternate a very faint tint, and the row under the pointer uses a slightly stronger one.
- Use exclamation marks.

**Tone.** Short labels: "New deal", "Log activity", "Save", "Cancel", "Delete". Money always includes `$`.

### 2.2 Shell

A left navigation column, 220px, white, with no outline. There is no top bar.

- The word "Accountable" at the top, in Instrument Sans semibold, Midnight.
- Five items, in this order: Dashboard, Pipeline, Deals, Contacts, Organizations. Pipeline is second because that is the daily board. The app still opens on Dashboard.
- The current item is a Sea Green rounded rectangle with Midnight text.
- The other items are Midnight text. The item under the pointer uses a Sea Mist fill.
- Icons from lucide, 18px, beside the label.
- The page content has 32px padding. Each page starts with a title on the left and its actions on the right.

### 2.3 Dashboard

As in `docs/mockups/2-rail.png`. The screen is composed for 1440×900.

```
Accountable
Dashboard     Saturday 2026-12-12
              Good evening

Revenue won     Deals won      Open pipeline     Expected revenue
$186,000        9              $420,000          $154,600
last 12 months  last 12 months 16 open deals    value × probability

[ Revenue won by month ]  [ Deals won by month ]   Follow-ups
                                                     Overdue
[ Pipeline by stage                            ]     [ ] Chase the signed order
  New          ████████████  $140,000                Next 14 days
  Qualified    ████████      $96,000                 [ ] Today  Confirm the start
  Proposal     ██████████    $110,000               Recent activity
  Negotiation  ██████        $74,000                 Sent the proposal
```

- The date is small JetBrains Mono. The greeting is Instrument Serif, about 36px: "Good morning" before 12:00, "Good afternoon" before 18:00, "Good evening" after that, using the computer's local time.
- Four figure panels in one row. The two won figures cover the last 12 months. The two open figures are as of today and do not follow the chart range. With the sample shape used in the mockup, expected revenue is $154,600: New $14,000, Qualified $28,800, Proposal $60,000 (one deal set by hand at 70%), Negotiation $51,800.
- Below the figures, the page splits into a wide column and a rail, about 2:1. The wide column has the line chart and the bar chart side by side, then the funnel. The rail has Follow-ups, then Recent activity.
- The line chart and the bar chart each sit in their own panel. The revenue line is Sea Green text on a flat Sea Green tint. The deal bars are Midnight. Axis money may shorten to `$30k`. Everywhere else, money is written in full.
- The funnel is a panel titled "Pipeline by stage". Bar width is that stage's value as a share of the largest open stage, in the stage colors (Negotiation uses Cerulean `#118AB2`, since the bar has no small white text). The right side shows value and expected revenue.
- On a narrower laptop the rail stacks under the charts.
- An overdue group is labeled "Overdue" in raspberry text. Upcoming is labeled "Next 14 days". Each row has a checkbox, the description, and a link to the contact or deal. Checking the box marks it done and the row leaves the list.
- Recent activity rows: a type icon, the description or "Moved from X to Y", a link to the record, and the date and time. A stage-change icon sits on a flat Sea Green tint.

### 2.4 Pipeline

As in `docs/mockups/2-rail.png`.

```
Pipeline          16 open                          [Search]  [New deal]
Open pipeline $420,000     Expected revenue $154,600     3 late
[ New 33% | Qualified 23% | Proposal 26% | Negotiation 18% ]

New  5         Qualified  4    Proposal  4     Negotiation  3    Won  9        Lost  4
$140,000       $96,000          $110,000       $74,000            $186,000      $48,000
exp. $14,000   exp. $28,800     exp. $60,000   exp. $51,800       exp. $186,000 exp. $0
[+ ]           [+ ]             [+ ]           [+ ]               [+ ]          [+ ]

[ card ]       [ card ]         [ card ]       [ card ]           [ card ]      [ card ]
```

- The summary counts open deals only. Under the three figures, a flat bar shows each open stage's share of open value, in stage order: Sea Green, Marigold, Coral, Cerulean. A short legend names the shares (about 33%, 23%, 26%, and 18% with the sample values). Column headers still show that column's own value and expected revenue, including Won (equal to its value) and Lost (expected revenue $0).
- Search filters cards by deal name, organization, or main contact. Totals do not change while searching. A line under the summary reads "Showing 3 of 32 deals. Totals include every deal."
- Six columns share the width. The four open stages are equal. Won is narrower, and Lost is narrower still, about 1.2 : 1.2 : 1.2 : 1.2 : 0.82 : 0.7. Below 1280px the board scrolls sideways. While a card is dragged near the left or right edge, the board scrolls.
- Each column is a soft grey well (`#E4ECEE`), rounded, with no outline. The stage name is a pill in the stage color. A "+" on the header opens the new-deal form at that stage.
- Each column scrolls on its own. The page itself does not grow with the longest column.
- Cards are white, with no colored edge and no shadow until one is dragged. The grey well is what separates them.
  - Open deal: name, organization, then one row with value, probability, and close date. "Set by hand" uses marigold text. "Late, 4 days" uses raspberry text.
  - Won or lost: name, value, and close date.
  - A long name ends with an ellipsis. Clicking the card opens the deal.
- While dragging, a gap shows where the card will land. Totals update when it is dropped. If the save fails, the card returns and a message says why.

### 2.5 Tables

- Title and count on the left. Search, and on Contacts the status filter, then the New button on the right.
- Status and stage are pills in the colors above.
- Money, dates, and percentages are right-aligned JetBrains Mono.
- Edit and Delete are icon buttons at the end of the row, with accessible names such as "Edit Northwind Logistics".
- A missing organization or main contact shows "None" in ink muted.

### 2.6 Record pages

**Organization.** Title is the name. Under it: industry, website, notes. Edit and Delete on the right. Two figures: open pipeline value, and value won to date. Then a contacts list and a deals list. Each row opens that record.

**Contact.** Title is the name, with a status pill. Under it: job title, organization link (or "No organization"), email as a mailto link, and phone. Edit and Delete on the right. A column lists their deals. The main column is the timeline, with Log activity at the top.

**Deal.** Title is the name, with a stage pill and "Late" when it applies. Edit and Delete on the right. A row of the six stages, the current one filled. Choosing another stage moves the deal and follows the winning, losing, and probability rules. Beside it, "Mark won" and "Mark lost". Then the facts: value, probability, expected revenue, close date, organization, main contact. Then the timeline, with Log activity at the top.

**Timeline entry.** Type icon, description, date and time. Deal entries on a contact say the deal name. A follow-up shows its date and a checkbox. Activities have Edit and Delete. Stage changes do not.

**Log activity.** Three type buttons (Note, Call, Email), the description, when (starting at now), an optional follow-up date, and Save. Saving adds the entry at the top of the timeline and, if it has an open follow-up, on the dashboard.

### 2.7 Forms, confirmations, and messages

Add and edit open in a dialog over the current page. Labels sit above fields. Required fields are marked. Errors show under the field in raspberry text. Save stays disabled until the required fields are valid. Save closes the dialog. The page underneath already shows the change, so a successful save has no extra message.

Delete confirmations, with real counts:

- "Delete Northwind Logistics? Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone."
- "Delete Jane Park? Their 2 deals will be kept, with no main contact. Their 5 activities will be deleted. This can't be undone."
- "Delete Kiln monitoring? Its 4 activities and 3 stage changes will be deleted. This can't be undone."
- "Delete this activity? This can't be undone."

Buttons are Cancel, and Delete in raspberry text fill with white text. Escape closes a dialog and cancels a drag.

Moving a deal to Won or Lost shows a short notice: "Kiln monitoring marked won. Close date set to 2026-12-12. Priya Shah is now a customer." The customer sentence appears only when the status actually changed. Lost uses the same pattern without that sentence. Notices sit at the bottom right and close after 4 seconds. They are also used for errors.

Empty states, in Instrument Serif for the sentence and Sans for any detail:

- "No follow-ups due."
- "No deals won in the last 12 months."
- "No activity yet."
- "No contacts match that search."

Loading uses pale blocks in the shape of the panels. If the server is not running, a banner reads "Can't reach Accountable. Check that npm run dev is still running, then refresh."

### 2.8 Formats

- Dates: `2026-12-12`. Date and time: `2026-12-12 16:40`, 24-hour clock.
- Money: `$12,500`. Chart axes may use `$150k`.
- Percentages: `30%`.
- "Today" is the computer's local date. Times are stored in UTC. Dates are stored as dates, with no time zone.

## 3. Technical design

### 3.1 Shape

```
Browser  →  React (Vite, port 5173)  →  /api  →  FastAPI (port 8000)  →  SQLAlchemy Core  →  SQLite
```

`npm run dev` starts both with `concurrently`. Vite forwards `/api` to FastAPI.

Business rules in section 1.3 live in the backend, one module per area: organizations, contacts, deals, activities, dashboard. Routes call their module and do not change data themselves. Every stage change goes through one function, so the board, the deal page, and the edit form do the same thing.

The browser formats values and updates the pipeline totals immediately from the same formula. The server's numbers replace those totals when the save returns. The API sends expected revenue, days late, and whether probability was set by hand, so those are not re-derived in two places.

### 3.2 Libraries

| Need | Library |
|---|---|
| Routes | React Router |
| Server data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop, including keyboard | dnd-kit |
| Forms | React Hook Form and Zod |
| Icons | lucide-react |
| Dates | date-fns |
| Fonts, offline | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Styling | CSS variables for the tokens in section 2.1, in one file |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, Uvicorn |
| Both servers | concurrently |
| Tests | Vitest, pytest, Playwright Test with installed Google Chrome |

### 3.3 Data

| Table | Columns |
|---|---|
| organizations | id, name, website, industry, notes, created_at, updated_at |
| contacts | id, name, email, phone, job_title, organization_id (empty if none), status, created_at, updated_at |
| deals | id, name, organization_id (empty only after that organization is deleted), main_contact_id (empty if none), stage, value, probability, close_date, position, created_at, updated_at |
| activities | id, type, description, occurred_at, follow_up_date, follow_up_done, contact_id or deal_id (exactly one), created_at, updated_at |
| stage_changes | id, deal_id, from_stage, to_stage, changed_at |

- SQLite foreign keys are on. Each delete runs in one transaction and follows section 1.3, so the confirmation counts match what happens.
- Indexes on the link columns and on follow_up_date.
- Tables are created at startup if they are missing. No migration tool in the MVP.
- Database file: `data/accountable.db`, ignored by git. Tests use another file, set by an environment variable, so they never change the founder's data.
- Tests can fix "today" with an environment variable.

### 3.4 API

JSON, under `/api`.

| Call | Purpose |
|---|---|
| `GET /organizations` | List, with contact count, open deal count, and open value |
| `GET /organizations/{id}` | One organization, with its contacts and deals |
| `POST /organizations`, `PATCH /organizations/{id}` | Create, update |
| `GET /organizations/{id}/delete-preview` | Counts for the confirmation |
| `DELETE /organizations/{id}` | Delete, following section 1.3 |
| Same five calls for `/contacts` and `/deals` | `GET /contacts` accepts `?status=` |
| `POST /deals/{id}/move` | `{stage, index}`. Changes stage, position, or both, through the one stage function |
| `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline` | Activities and stage changes, newest first |
| `POST /activities`, `PATCH /activities/{id}`, `DELETE /activities/{id}` | Log, edit, delete, mark a follow-up done |
| `GET /dashboard` | The figures, both charts, the funnel, follow-ups, and recent activity |
| `GET /meta` | Stages and their usual probabilities, and today's date |

Invalid input returns 422 with a message per field. An unknown id returns 404.

### 3.5 Commands and tests

| Command | What it does |
|---|---|
| `npm install` | Once, after Node and uv are installed |
| `npm run dev` | Starts the API and the app, and opens the dashboard |
| `npm run seed` | Replaces the database with sample data |
| `npm test` | pytest, then Vitest, then Playwright. Fails if any fail. Playwright starts its own servers on other ports and its own database |

Tests cover the rules in section 1.3, the dashboard figures, delete behavior, pipeline move and position, and a browser pass through each section: search, sort, create, edit, delete, filter contacts, open a record, drag a deal, log an activity, and mark a follow-up done.
