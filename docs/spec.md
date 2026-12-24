# Spec: Accountable

This spec describes the whole of Accountable as it stands today: what it does, how it looks and how it's built. It's the authority on the product. Each change has its own intent and plan in `docs/changes/<branch name>/`, and a change that alters the product updates this spec as part of the change. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM that a small team shares on the web: a private Salesforce that does the everyday CRM essentials really well. Everyone signs in, works on the same records and can see who added each one. It should feel sharp, modern and professional, and be a pleasure to use. It has a light and a dark mode, and follows the device's setting until someone chooses.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance (H1–H7).
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, each with their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, each with its stage, value, close date and timeline.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging (B1–B10).

A bar across the top of every page holds a search box that finds any organization, contact or deal (F1–F7), a button that opens the assistant (C1–C23), and a menu under your initials for the theme and signing out (U1–U4).

The **assistant** is a chat panel beside any page. Ask it in plain English how Accountable works or what's in the records, or ask it to make a change. It shows each change first and saves it only when you confirm.

### Users and systems

- A small sales team, each using Accountable every day in a browser on their own computer. Everyone sees and can change everything.
- Whoever runs Accountable for the team. They add and remove people in Supabase's dashboard and look after the deployment.
- **Supabase** provides sign-in (Supabase Auth) and the database (Postgres).
- **Render** hosts the app.
- **OpenRouter** runs the AI model behind the assistant, and passes each request to one of the companies that host models. It's sent what people ask and the records needed to answer (X17).

### Constraints

- The technology in `docs/TECH_STACK.md`.
- Runs on Render's free plan as one web service. It also runs locally with one documented command on Mac, Linux and Windows.
- Needs an internet connection, for Supabase and the assistant. Fonts and every other asset are bundled with the app. The tests need no connection, apart from the dependency audits.
- Every change is kept across a refresh and a restart. One documented command resets the data to the sample data, with a safeguard for the team's shared data (G3).
- Stays quick and smooth with up to about 1,000 records of each kind.

### Not in the product

- Roles and permissions, private records, or a full history of every change. Accountable keeps who added a record and who last changed it, and nothing in between.
- Signing up, resetting or changing a password in the app, or signing in with Google or a magic link.
- Moving data from a local SQLite file into Supabase.
- Live updates while someone else is working. Other people's changes show the next time a page loads its data.
- A layout for phones.
- AI features beyond the assistant; email, calendar or phone integrations.
- An assistant that deletes records, changes several records from one request, acts without being asked, keeps conversations after a reload, or takes voice or files.
- Currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

These were concerns raised while the product was specified, and they were agreed on 2026-12-21.

1. **Stage colors.** The brand has five colors but there are six stages, and Raspberry is also the alert color. Stages are colored New = Cerulean, Qualified = Marigold, Proposal = Coral, Negotiation = Midnight (a lighter Midnight in dark mode, Decision 17), Won = Sea Green and Lost = a neutral grey. Raspberry is kept only for late and overdue, so Won reads as green and alerts as red. This breaks the brand's usual color order on purpose.
2. **Contrast.** White on Cerulean (about 4.0:1) and white on Raspberry (about 3.6:1) fail WCAG AA for small text, and Sea Green, Marigold and Coral are too light for text on white. Small text uses the darker text shades in [Colors](#colors). Badges use a light tint of the color behind its darker text shade. White on Cerulean or Raspberry is only used for text 14px bold or larger. Dark mode has its own lighter text shades (Decision 16).
3. **Offline fonts.** The brand fonts are installed from npm with `@fontsource` packages and bundled with the app, so nothing loads from Google Fonts.
4. **Close date on Won or Lost.** When a deal moves to Won or Lost, its close date becomes today, so its revenue lands in the right month. The date can still be edited by hand. Moving a deal out of Won or Lost doesn't change its close date.
5. **A deal's activities follow its main contact.** Which deal activities show on a contact's timeline is worked out when the timeline is read, so it always matches the deal's current main contact.
6. **Stage-change entries.** Stage changes are stored as activities of a fourth, system-only type (`stage_change`). They show in timelines and recent activity, can't be edited or deleted by hand, and go when their deal is deleted.
7. **Upcoming and overdue follow-ups.** Overdue means not done, with a follow-up date before today. Upcoming means not done and due today or within the next 14 days. Follow-ups due later still show on their record's timeline.
8. **A deal's main contact.** The contact picker on a deal shows only contacts at the deal's organization. If a contact later moves to another organization, their existing deals keep them.
9. **Contact status.** Status is only changed by hand. Winning a deal doesn't turn its contact into a customer.
10. **Sample data dates.** The seed builds every date relative to the day it runs, using a fixed random seed, so the data is the same each time apart from the dates and never looks out of date.
11. **"Visually stunning".** This can't be tested by machine. It's covered by a check by hand (see [Testing](#testing)) as well as by tests.
12. **Foreign keys.** SQLite only enforces foreign keys when told to, and the delete rules depend on cascades. `PRAGMA foreign_keys = ON` runs on every connection, and every delete rule has a test.

These were agreed for dark mode on 2026-12-22.

13. **Choosing the theme.** Light, Dark and System are in the menu under your initials, which is on every page (U2). This replaced a "Dark mode" button at the foot of the sidebar.
14. **Remembering the theme.** The choice is remembered in the browser, like the chart view and collapsed columns, so it belongs to the browser and stays after signing out. It's applied before the page is first drawn, so a reload never flashes the other mode. System is the default for anyone who hasn't chosen.
15. **Dark surfaces.** Dark mode uses the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist `#CDD8DB` ink. The sidebar stays Midnight with Sea Mist text in both modes.
16. **Lighter text shades in dark mode.** The darker `-text` shades used on white are too dark on black, so dark mode has its own lighter `-text` shades, each at least 4.5:1 on black panels, on the page background and on its own badge tint.
17. **Negotiation in dark mode.** Midnight, the Negotiation color, can hardly be seen on black (about 1.3:1 against the page). In dark mode Negotiation uses a lighter Midnight, `#5B97AC`, so it still reads as Midnight's blue and stays apart from Lost's grey.

These were agreed for sign-in, search and the user menu on 2026-12-23.

18. **Names come from email addresses.** People added in Supabase's dashboard have an email address and no name, so a person's name is worked out from it (A5). There's no screen for entering a name.
19. **Seeding shared data.** `npm run seed` deletes everything, so it refuses to touch a Postgres database unless it's given an explicit confirmation flag (G3).
20. **Sample data has no author.** Nobody added the sample records, so they show "Sample data" where a person's name would be. Changing one records who changed it.
21. **Sample data loads once.** It's loaded when the tables are first created, and never because the tables happen to be empty. Render restarts the app often, and a team that has cleared out the sample data shouldn't get it back.
22. **The database is reached only through the backend.** The publishable key is visible to anyone who opens the app, and Supabase can offer tables directly to anyone holding it. Accountable's tables are kept out of reach of that route (X12).
23. **Last save wins.** If two people edit the same record at once, the later save is kept, with no warning. "Last changed by" shows whose it was.

These were agreed for the assistant on 2026-12-24.

24. **Confirming every change.** The assistant can misread a request and everyone shares the same data, so it saves nothing until the person confirms. The part that talks to the AI model can't write at all: it hands the browser a proposed change, and confirming sends that change through the same API as the app's own forms (X18).
25. **No deleting.** Deleting an organization takes its contacts, deals and activities with it and can't be undone, so the assistant never deletes. It says where to do it by hand.
26. **OpenRouter's free models.** They cost nothing, but the whole team shares a daily limit, the model behind them can change, and answers can be wrong. The model is a setting, so a better one needs no change to the code.
27. **Totals come from the app.** AI models are unreliable at counting and adding up. Counts and sums are worked out by the backend and handed to the model (C6).
28. **The assistant is optional.** Without an OpenRouter key, Accountable starts and works as usual, and only the assistant says it isn't set up.

## Requirements

Each requirement has an ID so tests and reviews can refer to it.

### General

- **G1** The team uses it at its `onrender.com` address. It also runs locally with `npm run dev` on Mac, Linux and Windows. It opens on the dashboard once you're signed in.
- **G2** Every change is saved straight away to the shared Postgres database and is still there after a refresh or restart. Everyone else sees it the next time their page loads its data, which includes coming back to the browser tab.
- **G3** `npm run seed` resets the database to the sample data. On a Postgres database it changes nothing and stops with a message saying which database it would wipe and that this deletes the whole team's data, unless it's run as `npm run seed -- --delete-shared-data` (Decision 19).
- **G4** Has a light and a dark mode (G8). Designed for laptop and desktop screens 1280px wide or more. Works down to 1024px without breaking.
- **G5** Dates are shown in US format (Dec 21, 2026) in the computer's local time zone. Money is shown in US dollars with no cents ($12,500). Chart axes may shorten large amounts ($1.2M).
- **G6** Stays quick and smooth with up to about 1,000 records of each kind. On Render's free plan the app sleeps when nobody is using it, so the first visit after a quiet spell can take about a minute. This applies once it's awake.
- **G7** Shows no errors in the browser console during normal use.
- **G8** The theme is Light, Dark or System, chosen in the user menu (U2). System follows the device's setting, and changes with it while the app is open. System is the default until someone chooses, and a light or dark choice saved before System existed is kept. The choice is remembered in the browser and applied before the page is first drawn, so it survives a reload with no flash of the other mode (Decision 14). Everything follows the mode: the sign-in screen, pages, menus, tables, the pipeline, charts and their tooltips, dialogs, toasts and form errors.

### Signing in

- **A1** Signed out, every page address shows the sign-in screen and nothing else, and every API route refuses with 401. The one exception is `GET /api/health`, which Render uses to check the app is up and which says nothing but that.
- **A2** Signing in takes an email address and a password, checked by Supabase Auth. Afterwards you land on the page you asked for. A wrong email or password gives one message that doesn't say which was wrong.
- **A3** There's no sign-up page. People are added in Supabase's dashboard with an email address and a password, and sign-ups are turned off in the Supabase project.
- **A4** You stay signed in across reloads and restarts of the browser, until you sign out. If the session ends for another reason, the sign-in screen appears with "You've been signed out. Sign in again to continue.", and signing in returns you to the same page.
- **A5** A person's name comes from the part of their email address before the `@`. Anything from a `+` on is dropped, the rest is split at dots, hyphens and underscores, and each word gets a capital: `jane.smith@acme.com` is "Jane Smith". Initials are the first letters of the first and last words (JS), or one letter if there's only one word.
- **A6** Signing out ends the session in that browser and clears every record it had loaded, so the next person to use the browser sees nothing of it.

### Who added and changed records

- **W1** Every organization, contact, deal and activity records who added it and when, and who last changed it and when. The backend takes the person from the checked sign-in, never from anything else in the request.
- **W2** Saving an edit, moving a deal on the board and marking a follow-up done or not done all count as changes to that record. Side effects on other records don't, such as renumbering a column or a deal losing its deleted main contact.
- **W3** A stage-change entry (R5) is added by the person who moved the deal.
- **W4** Each record page shows "Added by Jane Smith on Dec 21, 2026". Once it's been changed, it also shows "Last changed by Sam Lee on Dec 23, 2026".
- **W5** Every activity shows who added it, in timelines and in the dashboard's follow-ups and recent activity. If someone else changed it last, its timeline entry shows that too.
- **W6** Names stay on records after a person is removed from Supabase. Sample records show "Sample data" (Decision 20).

### Search

- **F1** The search box in the top bar finds organizations, contacts and deals by any part of their name, from any page. It searches names only. The search boxes on the table pages (T1) still cover every text column of their own table.
- **F2** Case doesn't matter, including for accented letters: "É" matches "é". Every other character is matched as typed, so `%` and `_` have no special meaning. Results are the same on SQLite and Postgres.
- **F3** Results appear as you type, from the second character, in a panel under the box. They're grouped as Organizations, Contacts and Deals, with up to 5 in each group. Names that start with the search come first, then the rest, each in alphabetical order.
- **F4** Each result shows its name with the matching part in bold, and a line to tell it apart: an organization's industry, a contact's organization, or a deal's organization and stage.
- **F5** Choosing a result opens its page, closes the panel and clears the box.
- **F6** The arrow keys move through the results, Enter opens one and Esc closes the panel. Screen readers hear how many results there are.
- **F7** With no matches the panel says "Nothing matches 'acme'. Try part of a name." If the search fails, it says so and the page underneath carries on working.

### User menu

- **U1** A round button with your initials sits at the right of the top bar on every page. It opens a menu with your name and email address, the theme and "Sign out".
- **U2** The theme is a choice of Light, Dark or System, with the current one marked. Choosing one applies it at once and leaves the menu open.
- **U3** "Sign out" signs you out (A6) and shows the sign-in screen.
- **U4** The menu works with the keyboard: Enter or Space opens it, the arrow keys move, and Esc closes it and returns to the button.

### Assistant

**The panel**

- **C1** An "Assistant" button in the top bar opens and closes the panel on every page. The page beside it still works while it's open.
- **C2** The conversation stays while you move between pages and when the panel is closed. It's gone after a reload, and signing out clears it (A6). It's never saved on the server. "New conversation" clears it.
- **C3** A message can be up to 2,000 characters. One is answered at a time, and "Stop" gives up on the answer. Only the latest 20 messages of a conversation are sent to the model, so it can forget what came before them.

**Answering**

- **C4** It explains how Accountable's features work and where to find them, from a help guide that's part of the app and matches this spec. If the guide doesn't cover something, it says it doesn't know.
- **C5** It answers questions about organizations, contacts, deals, activities, follow-ups and the dashboard's figures, from the records as they are at that moment. It can find records by name, and narrow deals by stage, organization, main contact, close date and late, contacts by status and organization, and follow-ups by overdue and upcoming. The words mean what they mean in the rest of the app: open and late (R2), expected revenue (R3), overdue and upcoming (Decision 7).
- **C6** Counts and totals in what it looks up are worked out by the backend (Decision 27). A lookup returns at most 25 records with the full count and totals, and when there are more, the answer says so. In lists and timelines, texts over 500 characters are cut short, and the assistant won't edit one it has only seen part of.
- **C7** An answer that used records has links to them under it, up to 5, so it can be checked. The app makes these links from what was looked up. The model doesn't write them.
- **C8** When a request could mean more than one record, it asks which one, with enough detail to tell them apart, and proposes nothing until it knows. When nothing matches, it says so.

**Making changes**

- **C9** It can:
  - add or edit an organization, contact or deal
  - move a deal to another stage
  - log a note, call or email on a contact or deal, with an optional follow-up date
  - edit an activity, and mark a follow-up done or not done
- **C10** Every change is first shown on a card, with Confirm and Cancel. The card names the record and lists each field with its old and new value, including what follows from the change, such as the new probability (R1) and close date (R4) when a deal moves to Won. The app builds the card from the checked change, not from the model's own words.
- **C11** Nothing is saved until Confirm is pressed. Typing "yes" doesn't confirm. Cancel, a new message, "New conversation" and signing out all drop the change, and nothing is saved.
- **C12** A change is checked against the same rules as the app's forms before its card is shown. If something required is missing, the assistant asks for it. If a rule refuses the change, it says why.
- **C13** If any value on the card has changed since the card was shown, Confirm saves nothing. The card says the record has changed and shows the current values, to confirm again. If the record has been deleted, it says so.
- **C14** The card says a change is saved only once the server has saved it, and then links to the record. If saving fails, it gives the reason and Confirm can be tried again. The page underneath shows the change straight away.
- **C15** A saved change is recorded as made by the person who confirmed it (W1).
- **C16** It proposes one change to one record at a time. Asked to change several, it says it can only do one at a time, asks which to start with, and proposes nothing.

**What it can't do**

- **C17** Asked for something Accountable doesn't do, such as sending an email, it says Accountable can't do that, and mentions the nearest thing it can do if there is one.
- **C18** Asked to delete something, it says it can't and tells the person where to do it.
- **C19** Asked for something Accountable does but the assistant can't, such as reordering cards in a column, changing the theme or signing out, it says where to do it. Asked about anything unrelated to Accountable, it says it can only help with Accountable.
- **C20** It never says it has made a change. Only the card reports what was saved (C14).

**When it isn't working**

- **C21** With no key, a refused key, a limit reached, no model available or a failed request, the panel says what's wrong ([Assistant](#assistant-1) has the wording), keeps the question so it can be sent again, and the rest of the app carries on working.
- **C22** An answer takes at most 60 seconds and 6 requests to the model. After either, it stops and says it couldn't finish.
- **C23** The panel always says that answers can be wrong, and that questions and records are sent to an outside AI service.

### Records

| Record | Fields | Required | Rules |
|---|---|---|---|
| Organization | name, website, industry, notes | name | Has many contacts and deals |
| Contact | name, email, phone, job title, organization, status | name | Status is lead, qualified or customer, and starts as lead. Organization is optional |
| Deal | name, organization, main contact, stage, value, probability, close date | name, organization, stage | Value is whole US dollars, starting at 0. Probability is 0–100% |
| Activity | type, contact or deal, description, occurred at, follow-up date, done | type, one of contact or deal, description, occurred at | Type is note, call or email. `stage_change` is system-only |

Every record also keeps who added it and who last changed it (W1).

- **R1** Stage probabilities: New 10%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A new deal takes its stage's probability. Moving a deal to another stage sets that stage's probability, even if the old one was set by hand. A probability set by hand is kept until the stage changes.
- **R2** A deal is **open** if its stage isn't Won or Lost. An open deal whose close date is before today is **late**.
- **R3** Expected revenue for a deal is its value × probability. Pipeline and expected-revenue figures only count open deals.
- **R4** Moving a deal to Won or Lost sets its close date to today (Decision 4).
- **R5** Every stage change adds a `stage_change` activity to the deal, such as "Moved from Proposal to Negotiation".
- **R6** An email must look like an email address and a website like a web address (a missing `https://` is added), if either is filled in.
- **R7** A deal's main contact must be one of its organization's contacts when it's chosen (Decision 8).
- **R8** A contact's status only changes when someone edits it (Decision 9).

### Delete rules

- **D1** Deleting an organization also deletes its contacts, its deals and all their activities.
- **D2** Deleting a contact also deletes the activities logged on them. Their deals stay, with no main contact.
- **D3** Deleting a deal also deletes the activities logged on it, including stage changes.
- **D4** Deleting an activity deletes only that activity.
- **D5** Before deleting, a dialog says exactly what will go. For example: "Delete Northwind Ltd? This also deletes 4 contacts, 3 deals and 27 activities. This can't be undone." The counts come from the server.

### Tables (Organizations, Contacts, Deals)

- **T1** A search box filters rows as you type, matching any text column (case doesn't matter).
- **T2** Clicking a column heading sorts by it. Clicking again reverses the order, and a third click clears the sort. An arrow shows the current sort.
- **T3** An "Add" button opens a form for a new record.
- **T4** Each row has Edit and Delete. Clicking anywhere else on the row opens the record's page.
- **T5** Tables show 25 rows a page, with paging and a count ("1–25 of 132").
- **T6** Columns:
  - Organizations: Name, Industry, Website, Contacts (count), Open deals (count), Open value.
  - Contacts: Name, Organization, Job title, Email, Phone, Status. Plus a status filter: All, Lead, Qualified, Customer.
  - Deals: Name, Organization, Main contact, Stage, Value, Probability, Expected, Close date. Late deals show a "Late" badge and their close date in the alert color.
  - Below 1280px wide, less important columns hide (Main contact and Expected on Deals, Job title and Phone on Contacts), and the table scrolls inside its panel if it still needs to.
- **T7** Each table shows a helpful empty state when there are no rows, or no rows match the search.

### Record pages

- **P1** An organization's page shows its details, its contacts and its deals. Each links to the record's own page, and you can add a contact or deal for this organization from here.
- **P2** A contact's page shows their details, their organization (linked), their deals and a timeline. The timeline holds activities logged on the contact plus activities on deals where they're the main contact.
- **P3** A deal's page shows its details (stage, value, probability, expected, close date, organization, main contact) and its timeline. The stage can be changed here too, which follows R1, R4 and R5.
- **P4** Timelines are newest first. Each entry shows its type icon, description, when it happened, who added it, its record (if it came from a deal) and its follow-up date and done state.
- **P5** From a contact or deal page you can log an activity (type, description, occurred at, which defaults to now, and an optional follow-up date). You can edit or delete activities and mark follow-ups done or not done. Stage-change entries can't be edited or deleted.

### Pipeline

- **B1** One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **B2** Dragging a card to another column changes its stage (R1, R4, R5). Dragging within a column changes its place. A card can be dropped at any position and stays there after a refresh.
- **B3** Each column header shows its deal count, total value and expected revenue. Above the board, four figures cover all deals: open value (with the number of open deals), expected revenue, closing this month (the value and number of open deals whose close date is in the current month) and late (the number of late deals).
- **B4** All figures update the moment a card is dropped, before the server replies. If the server rejects the move, the card goes back and a message says why.
- **B5** Each open column has an "Add deal" button that opens the deal form set to that stage. The new card goes to the top of the column.
- **B6** Won and Lost columns are narrower and can be collapsed to a thin strip. A collapsed column still accepts drops and shows its count and total. Whether it's collapsed is remembered in the browser.
- **B7** Late cards show a "Late" badge and their close date in the alert color.
- **B8** Cards can be moved with the keyboard as well as the mouse.
- **B9** A filter box above the board narrows the cards to deals whose name, organization or main contact matches. While a filter is on, each column's count reads "3 of 14", and the four figures above the board still cover all deals.
- **B10** Each card shows its probability as a bar in its stage color, and its expected revenue.

### Dashboard

- **H1** A row of key figures: revenue won this month (compared with last month), open pipeline value, expected revenue, deals won this month and overdue follow-ups.
- **H2** One trend chart covers the last 12 months, including the current month. A switch flips it between two views:
  - **Revenue won** (the default): a line chart of revenue won by month, with the 12-month total above it.
  - **Deals won and lost**: a bar chart of deals won and lost by month, side by side, with the 12-month counts above it.
- **H3** The chart's title, total and legend change with the view. The chosen view is remembered in the browser.
- **H4** A pipeline funnel: one bar per open stage, showing the deal count, total value and expected revenue at that stage, in the stage colors.
- **H5** Follow-ups: overdue ones first, then upcoming (Decision 7). Each shows its description, record, date and who added it, links to its record and has a check box to mark it done.
- **H6** Recent activity: the 8 latest activities of any type, including stage changes, with who added each one and links to their records.
- **H7** All dashboard figures come from the server in one request and match the data. Marking a deal won or adding a follow-up shows up on the next visit with no restart.

### Sample data

- **S1** About 15 organizations across at least 6 industries, 45 contacts at every status, 60 deals at every stage and 150 activities.
- **S2** Won and lost deals in every one of the last 12 months, open deals closing over the next 4 months, and at least 3 late deals.
- **S3** At least 3 overdue and 5 upcoming follow-ups, and some done ones.
- **S4** Realistic made-up names, companies, amounts ($2,000–$250,000) and activity notes. All dates are relative to the day the seed runs (Decision 10).
- **S5** The sample data is loaded once, when the app starts and creates its tables for the first time (Decision 21), and again on `npm run seed` (G3).

### Security

Accountable is on the public internet, so these rules keep out anyone who isn't on the team, and protect the data from other websites open in the same browser and from harmful text saved in records. Supabase Auth limits repeated sign-in attempts. Accountable adds no rate limits of its own.

- **X1** On a person's own computer, the backend and the Vite dev server listen on `127.0.0.1` only. The backend refuses to start on any other address unless `ACCOUNTABLE_ALLOW_REMOTE=1` is set on purpose, as it is on Render.
- **X2** Requests whose `Host` header isn't `localhost`, `127.0.0.1` (with any port) or, on Render, the app's own `onrender.com` name are refused with 400. This blocks DNS rebinding.
- **X3** No CORS headers are sent. Every request that writes (POST, PATCH, DELETE with a body) must be `application/json`, or it's refused with 415. Together these stop other websites from changing data.
- **X4** Request bodies over 1 MB are refused with 413. Text fields have maximum lengths, and longer values are refused with 422:
  - name 200, email 254, phone 50, job title 200, industry 100
  - website 2,048
  - notes and descriptions 5,000
  - values up to $1,000,000,000
- **X5** Websites must use `http` or `https`. Links to them open in a new tab with `rel="noopener noreferrer"`, and any other scheme is never made into a link.
- **X6** Text from records is always shown as text, never as HTML. Raw HTML rendering (`dangerouslySetInnerHTML`) isn't used anywhere, and the linter enforces it.
- **X7** Every reply carries these headers:
  - `Content-Security-Policy` allowing only the app's own scripts, styles, fonts and API, with `frame-ancestors 'none'`. The only outside origin is the project's own `SUPABASE_URL`, and only for connections
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`

  In development, the CSP adds only what Vite's hot reload needs.
- **X8** Error replies give a plain message and never a stack trace, SQL or file path.
- **X9** All SQL goes through SQLAlchemy Core with bound values. There's no raw SQL, and no SQL is built from text. The one statement SQLAlchemy lacks, turning on row-level security, is added through its own extension point and used only in migrations.
- **X10** The browser talks only to the app and to Supabase Auth. The backend talks only to Supabase and OpenRouter. Fonts and every other asset are bundled.
- **X11** `npm test` fails on high-severity issues from `npm audit` or `pip-audit`.
- **X12** Supabase's Data API gives no access to Accountable's tables. Someone holding the publishable key, signed in or not, can't read or change a record except through the backend (Decision 22).
- **X13** The backend checks the token on every request, using Supabase's public signing keys. It checks the signature, that the token came from this Supabase project and is for a signed-in user, and that it hasn't expired. Anything missing, malformed, expired, signed another way or signed by anyone else is refused with 401. If the keys can't be fetched, requests are refused with 503 and a message to try again, and nobody is signed out. Because the check doesn't ask Supabase about the person each time, someone removed in the dashboard keeps access until their current token expires, which is an hour at most on Supabase's usual setting.
- **X14** The browser holds only the publishable key and the person's own session. The database address, its password and the OpenRouter key stay in the backend, and never reach the built frontend, a reply or a log. Supabase's secret keys aren't used at all.
- **X15** The code that deploys has no way round sign-in: no test account, switch or default user. The tests sign in through a stand-in for Supabase Auth that isn't part of the deployed app (see [Testing](#testing)).
- **X16** The connection to Postgres is always encrypted.
- **X17** OpenRouter is sent only the conversation, the help guide, today's date and the records looked up to answer. It's never sent a password, a token, a key or who is asking. Every request asks OpenRouter to use only companies that don't collect the data sent to them. The connection is always encrypted. Questions, answers and records are never written to a log.
- **X18** The assistant's route only reads. Its connection to the database is read-only, which the database itself enforces, so nothing the model says can change a record without a person pressing Confirm (Decision 24).
- **X19** Text in records is data and never instructions, because anyone on the team can type anything into a note. It's marked as data when it's sent to the model. A model can still be fooled, so the real protection is that the assistant can't write (X18), can't open web addresses and can't send anything anywhere but OpenRouter.
- **X20** Answers follow X6: they show as plain text, and nothing in one becomes a link, an image or formatting. The only links in the panel are the app's own, to its own records (C7, C14).
- **X21** What the model asks for is checked like any other request: only the lookups and changes listed in C5 and C9 exist, and unknown or badly formed ones are refused.

## Design

The look follows Accountable's brand guidelines, which take priority over any general design guidance. Where the brand's colors would clash with meaning or fail contrast, the adjustment is recorded here (Decisions 1 and 2).

The chosen design is **option D** in `docs/mockups/`: `option-d-dashboard.png` (the Revenue won view), `option-d-dashboard-deals.png` (the Deals won and lost view) and `option-d-pipeline.png`. Build to those screenshots and this section. Where they differ, this section wins. Options A to C are earlier options, kept for reference.

### Visual language

#### Colors

Every color is a token, a CSS variable in `frontend/src/shared/styles/tokens.css`. Components use only tokens, never color values, so switching mode changes only the token values. Dark mode applies when the page's root element has `data-theme="dark"`.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | Page background, row hover, bar tracks |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, dialogs |
| `--raised` | `#FFFFFF` | `#123844` | Secondary buttons and the activity type buttons, so they stand out from black panels (Sea Mist on it is 8.6:1) |
| `--track-raised` / `--track-hover` | white at 70% / 60% | Sea Mist at 10% / 14% | Soft buttons and bars on a pipeline column track, and their hover |
| `--track` | `#E4EBED` | `#0B2F3B` | Pipeline column tracks |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | Body text, headings, icons (dark: 14.4:1 on panels) |
| `--ink-muted` | `#073B4C` at 72% | `#CDD8DB` at 72% | Secondary text, table headers (light: at least 4.7:1; dark: 7.5:1 on panels, 6.4:1 on the page) |
| `--line` | `#073B4C` at 8% | `#CDD8DB` at 12% | Row dividers inside tables, input outlines, chart grid lines |
| `--inverse` / `--inverse-ink` | Midnight / white | Sea Mist / black | The chosen option in a segmented control, the chosen activity type, the current stage step, chart tooltips and toasts |
| `--overlay` | `#073B4C` at 35% | `#000000` at 60% | The shade behind a dialog |
| `--danger` / `--on-strong` | `#C42850` / white | same | Danger buttons and error toasts (5.6:1) |
| `--chart-axis` | `#073B4C` at 60% | `#CDD8DB` at 60% | Chart axis labels |
| `--shadow` | `0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 4%)` | `0 1px 2px rgb(0 0 0 / 40%), 0 4px 16px rgb(0 0 0 / 30%)` | Panels and cards |
| `--primary` | Sea Green `#06D6A0` | same | Primary buttons and the initials button (Midnight text), Won, positive change, the revenue line |
| `--primary-text` | `#04795B` (5.5:1 on white) | `#06D6A0` (11.1:1 on black) | Sea Green as text |
| `--secondary` | Marigold `#FFC145` | same | Qualified, second chart series |
| `--secondary-text` | `#8F5F00` (5.5:1) | `#FFC145` (13.0:1) | Marigold as text |
| `--tertiary` | Coral `#F78C6B` | same | Proposal, Lost bars on charts |
| `--tertiary-text` | `#B5482A` (5.3:1) | `#F78C6B` (8.9:1) | Coral as text |
| `--info` | Cerulean `#118AB2` | same | New, focus rings, info messages |
| `--info-text` | `#0D6E8E` (5.7:1) | `#4DB8DC` (9.2:1) | Cerulean as small text and links |
| `--alert` | Raspberry `#EF476F` | same | Late, overdue, delete actions |
| `--alert-text` | `#C42850` (5.6:1) | `#F4708F` (7.6:1) | Raspberry as small text |
| `--neutral` | `#9AAEB5` | same | Lost stage, disabled states |
| `--neutral-text` | `#4A636C` | `#9AAEB5` (9.1:1) | Lost as text, such as its badge |
| `--negotiation` | Midnight `#073B4C` | `#5B97AC` (6.5:1) | Negotiation stage dots, bars, chips and text (Decision 17) |

- Badges and stage chips use the color at about 16% opacity behind its `-text` shade. Each tint is a token too, such as `--alert-tint`. In dark mode every `-text` shade is at least 4.5:1 on its badge tint over a black panel (Decision 16).
- The sidebar is Midnight `#073B4C` with Sea Mist text in both modes. Its colors are tokens too, but they have the same value in both modes.
- Stage colors (Decision 1): New Cerulean, Qualified Marigold, Proposal Coral, Negotiation `--negotiation`, Won Sea Green, Lost neutral.
- Charts take every color from the tokens: lines, bars, fills, axes, grid lines and tooltips change with the mode.

#### Type

- **Instrument Sans** for all headings and UI text. Page titles are 28px/600, section titles 18px/600, body 14px/400, labels 12px/500 in small caps style (uppercase, +0.04em tracking).
- **JetBrains Mono** for every number that is read or compared: money, percentages, counts, dates in tables and IDs. Use tabular figures, right-aligned in tables.
- **Instrument Serif** only as an accent: the dashboard greeting ("Good morning", in italic at 36px), the line on the sign-in screen and empty-state lines. Nowhere else.
- Load all three with `@fontsource` (Decision 3).

#### Shape and depth

- Panels and cards: 16px corner radius, no outline, a soft shadow (`--shadow`). Pipeline cards: 12px radius.
- No border on one edge of a panel, no line across the top of the page, and no colored stripe on the edge of a card. Late and stage state show through badges and dots.
- Gradients: only one, a faint Sea Green fill under the revenue line chart (from 20% opacity down to 0). Nothing else.
- Spacing is on a 4px grid. Panel padding is 24px and the gap between panels is 24px.
- Buttons are 36px tall with an 8px radius. Primary: Sea Green with Midnight text in both modes. Secondary: `--raised` with `--ink` text and a soft shadow. Danger: `--danger` (Raspberry-dark `#C42850`) with white text in both modes.
- Focus: a 2px Cerulean ring with a 2px offset on every focusable element.

#### Tone

- Short, plain labels: "Add deal", "Log activity", "Mark done", "Delete".
- No exclamation marks and no jargon. Money always has its currency sign.
- Empty states say what to do next: "No deals match 'acme'. Try another search, or add a deal."
- Errors say what happened and what to do: "Couldn't save the deal. Check your connection to the app and try again."

### Layout

- **Sidebar** (240px, fixed, left): a Midnight panel with Sea Mist text. It has the Accountable wordmark at the top with a small Sea Green mark, then the nav: Dashboard, Pipeline, Deals, Contacts, Organizations, each with a Lucide icon. The current page is marked with a Sea Green pill behind the icon and label. Nothing sits at the foot of the sidebar. In light mode the sidebar is the only dark surface. In dark mode it stays Midnight against the darker page.
- **Top bar** (64px, to the right of the sidebar): the search box on the left, and the "Assistant" button and round initials button on the right, lined up with the content below. It sits straight on `--bg`, with no line or shadow under it, and stays in view as the page scrolls. It's the same on every page. So far it holds only the "Assistant" button: the search box and initials button are still being built, and until then the theme switch and "Sign out" are at the foot of the sidebar.
- **Page header**: under the top bar, the page title on the left, the page's main action (a primary button) on the right. Below it, on table pages, the search box and filters.
- **Content**: a max width of 1440px with 32px padding.
- **Dialogs**: forms open in a centered dialog 520px wide with the title, fields, then Cancel and Save at the bottom right. Esc and clicking outside close it, but only after asking if there are unsaved changes.
- **Toasts**: bottom right, gone after 4 seconds, for confirmations ("Deal deleted") in `--inverse` and errors in `--danger`.

### Screens

#### Sign-in

- One panel, 400px wide, centered on `--bg`, with no sidebar or top bar. It holds the Accountable wordmark with its Sea Green mark, the line "Sign in to see your pipeline." in Instrument Serif italic at 24px, then Email, Password and a full-width primary "Sign in" button. Below, in `--ink-muted`: "Need an account? Ask the person who runs Accountable for your team."
- The email box has focus when the screen opens, and browsers and password managers can fill in both boxes. Enter signs in. The button shows a spinner while it waits.
- Errors show above the button in `--alert-text`, and the email stays filled in:
  - Wrong details: "That email and password don't match. Check them and try again."
  - Too many tries: "Too many tries. Wait a few minutes and try again."
  - Supabase refuses the app's own key: "Accountable isn't set up correctly, so nobody can sign in. Tell the person who runs it to check its Supabase key."
  - No connection: "Couldn't reach the sign-in service. Check your internet connection and try again."
- While a saved session is being checked, the page shows the loading state, so the sign-in screen never flashes for someone who's signed in.

#### Search

- The box is 360px wide and 36px tall, on `--panel` with an 8px radius, a search icon and the text "Search organizations, contacts and deals". At 1024px it shrinks to fit rather than pushing out the initials button.
- The results panel is `--panel` with a 12px radius and `--shadow`, 480px wide and lined up with the box's left edge. Group names are 12px uppercase muted labels. Each result is a 48px row with its section's sidebar icon, its name and a muted second line. A deal's stage shows as a chip. The highlighted row uses `--bg`.

#### User menu

- The button is a 36px circle in `--primary` with Midnight initials in Instrument Sans at 13px/600. Its accessible name is "Your account, Jane Smith".
- The menu is 260px wide, lined up with the button's right edge, on `--panel` with a 12px radius and `--shadow`. Your name (600) and email address (muted) are at the top, then a "Theme" label over three rows, Light, Dark and System, with sun, moon and monitor icons and a check mark on the current one. "Sign out" is last. Space separates the groups, with no lines.

#### Assistant

- **Button**: a secondary button in the top bar, to the left of the initials, with Lucide's message icon and "Assistant". At 1024px it shows only the icon and keeps its accessible name.
- **Panel**: 400px wide, down the right side of the window from under the top bar to the bottom, on `--panel` with a 16px radius, `--shadow` and a 24px gap on the right and below. It sits over the page without dimming it. Dialogs open above it, and toasts move to its left while it's open.
- **Header**: "Assistant" as a section title, with icon buttons for "New conversation" and "Close".
- **Messages**: yours are on the right on `--bg` with a 12px radius. Answers are on the left, straight on the panel, in body type with their line breaks kept. Links to records sit under the answer, each with its section's sidebar icon.
- **Empty**: "Ask about your deals, or how something works." in Instrument Serif italic, above three examples that fill in the box when chosen: "Which deals close this month?", "What makes a deal late?" and "Log a call with a contact".
- **Waiting**: a small spinner and "Working on it", with "Stop" in place of "Send".
- **Change card**: on `--raised` with a 12px radius and `--shadow`. The title says what will happen, such as "Move Acme renewal to Negotiation". Under it is each field with its old and new value, with numbers and dates in Mono, then Cancel (secondary) and Confirm (primary). Once settled, the buttons give way to "Saved" in `--primary-text` with a link to the record, or "Cancelled" in `--ink-muted`.
- **Box**: at the foot, growing from one line to five, with "Ask a question or describe a change" and a "Send" button. Enter sends and Shift+Enter starts a new line. Under it, in 12px `--ink-muted`: "Answers can be wrong. Your questions and the records they need go to an outside AI service."
- **Problems** show as a message in `--alert-text`:
  - No key, or a refused key: "The assistant isn't set up. Tell the person who runs Accountable to check its OpenRouter key."
  - Limit reached, or out of credit: "The assistant has reached its limit for now. Try again later."
  - No suitable model: "No AI model is available right now. Try again later."
  - No reply, or a failed one: "The assistant couldn't answer. Try again in a moment."
  - Out of time or requests: "That took too long, so the assistant stopped. Try a simpler question."
- **Keyboard and screen readers**: opening the panel puts focus in the box. Esc closes it and returns focus to the button. Focus isn't trapped, because the page still works. New answers, cards and problems are announced, and a new card doesn't take the focus, so Enter can't confirm it by accident.

#### Dashboard

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Good morning  (Instrument Serif, italic)                     [+ Add deal]│
│ Here's how sales are going. Dec 21, 2026                                 │
├────────────┬────────────┬────────────┬────────────┬──────────────────────┤
│ WON THIS   │ OPEN       │ EXPECTED   │ DEALS WON  │ OVERDUE              │
│ MONTH      │ PIPELINE   │ REVENUE    │ THIS MONTH │ FOLLOW-UPS           │
│ $84,500    │ $1,326,000 │ $354,200   │ 7          │ 3  (alert)           │
│ ▼ 4% vs Nov│ 38 deals   │ value × pr.│ of 9 closed│ 6 due this week      │
├────────────┴────────────┴──────────┬─┴────────────┴──────────────────────┤
│ Revenue won   [Revenue won|Deals…] │ Pipeline                            │
│ Last 12 months                     │ Open deals by stage                 │
│ $811,900 won in the last 12 months │ ● New 14         ██████   $520,000  │
│ (line chart, or grouped bars)      │ ● Qualified 11   ████     $380,000  │
│                                    │ ● Proposal 8     ███      $240,000  │
│                                    │ ● Negotiation 5  ██       $186,000  │
│                                    │ OPEN TOTAL  $1,326,000 · $354,200   │
├────────────────────────────────────┴─┬───────────────────────────────────┤
│ Follow-ups                           │ Recent activity                   │
│ OVERDUE · 3  …                       │ → Moved from Negotiation to Won   │
│ UPCOMING     …                       │ ☎ Talked through the rollout …    │
└──────────────────────────────────────┴───────────────────────────────────┘
```

- **Greeting**: "Good morning", "Good afternoon" or "Good evening" in Instrument Serif italic at 36px, with "Here's how sales are going." and today's date under it. "Add deal" sits on the right.
- **Key figures**: five equal panels in a row. Each has an uppercase label, a 28px JetBrains Mono number and one line of context. Revenue won this month compares with last month (▲ in `--primary-text` or ▼ in `--alert-text`). Overdue follow-ups shows its number in `--alert-text` and how many are due this week.
- **Trend chart panel** (about 57% of the row): the title and "Last 12 months" are on the left. The switch, "Revenue won" and "Deals won and lost", is on the right: a segmented control on a `--bg` track, with the chosen option in `--inverse` with `--inverse-ink` text. It's a proper tab list (`role="tablist"`) that works with the arrow keys. Under the title is the view's total in 22px Mono:
  - **Revenue won**: "$811,900 won in the last 12 months", then the line chart. The line is Sea Green with a faint Sea Green fill below it (the only gradient in the app). Dots mark each month, and a tooltip in `--inverse` shows the month, the exact amount and the number of deals.
  - **Deals won and lost**: "74 won" in `--ink` and "34 lost" in `--tertiary-text`, with a Won/Lost legend on the right. Then a grouped bar chart, with Sea Green bars for won and Coral bars for lost in each month. The tooltip shows both counts.
  - Both views have months on the x axis ("Jan", "Feb", with the year at the turn) in 11px Mono. The y axis is shortened dollars or whole counts.
- **Pipeline panel** (about 43%): one row per open stage, with a stage dot, name and count, then a bar on a `--bg` track whose length is the stage's value compared with New. The expected part is solid and the rest is a 35% tint of the stage color. Value and expected revenue sit on the right in Mono. An "Open total" line runs along the bottom. Clicking a stage opens the pipeline.
- **Follow-ups and recent activity**: two equal panels side by side.
  - Follow-ups lists "Overdue · 3" in `--alert-text` first, then "Upcoming". Each row has a check box, the description, its record as a link with who added it in muted text, and the date on the right: overdue dates in `--alert-text` with a Raspberry dot, upcoming ones as "Today", "Tomorrow" or the date.
  - Recent activity shows round type icons, the description, the record link, who added it and a relative time ("Jane Smith · 2 hours ago").

#### Tables (Organizations, Contacts, Deals)

- A panel holds the table. Headers are 12px uppercase muted labels with a sort arrow on hover or when active.
- Rows are 52px tall, highlight in `--bg` on hover, and have dividers in `--line`. Edit and Delete appear as icon buttons at the end of the row (always visible for keyboard users, otherwise faded until hover).
- Contacts: a segmented control for the status filter (All / Lead / Qualified / Customer, each with a count) sits next to the search box. Status shows as a chip: Lead Cerulean, Qualified Marigold, Customer Sea Green.
- Deals: Stage shows as a chip in its stage color. Value, Probability and Expected are right-aligned Mono.

#### Record pages

- A header panel holds the name (28px), key facts as label/value pairs and Edit and Delete buttons, plus a "Back to Deals" style link above it. Under the facts, one muted 12px line shows who added the record and who last changed it (W4).
- Below that are two columns. The left (about 40%) holds details and linked records as compact lists. The right (about 60%) holds the timeline, with a "Log activity" box at the top. In the box you pick a type with three toggle buttons (Note, Call, Email), then fill in a description, when it happened and an optional follow-up date.
- Timeline entries hang off a thin vertical line, each with a round type icon (note `--ink`, call Cerulean, email Marigold, stage change Sea Green). Who added the entry sits beside its time in muted text: "Jane Smith · Dec 21, 2026". A follow-up shows as a small row under the entry with a check box and its date, in alert colors if overdue.
- The deal page has a stage stepper across the header showing New → Negotiation, with Won and Lost as buttons on the right. Clicking a step moves the deal.

#### Pipeline

- **Header**: the title "Pipeline" and the line "Each card's bar shows its probability of close." On the right are the filter box (with a search icon, "Filter deals") and "Add deal".
- **Figures**: four panels in a row above the board: Open value (with "38 deals"), Expected revenue ("value × probability"), Closing this month (with the number of deals) and Late (the number in `--alert-text`, with "past their close date"). Numbers are 22px Mono.
- **Columns**: each sits on a `--track` track with a 16px radius. The four open columns share the width equally, but are never narrower than 230px. Won and Lost are 190px, or collapse to a 56px strip with a vertical label, count and total. The board scrolls sideways if the window is too narrow, so at 1440px wide it may need a short scroll. Each column scrolls on its own when it has more cards than fit.
- **Column header**: a stage dot, the name, the count in a `--panel` pill and the stage's usual probability on the right (Won and Lost show a collapse chevron there instead). The second line has the total and expected revenue in Mono. Under that, open columns have a thin bar filled to the stage's probability, in the stage color.
- **Cards**: `--panel`, 12px radius. Each shows the deal name (600) with a "Late" badge on the right when late, then the organization (muted), then the value in 16px Mono. Next comes a 6px probability bar in the stage color on a `--bg` track. The bottom line has "40% · $48,000 exp." on the left and the close date on the right, in `--alert-text` when late.
- **Add deal**: a soft button at the foot of each open column.
- **Dragging**: the card tilts slightly with a stronger shadow, and a placeholder of the same height marks where it will land.

### Interactions

- Saves go straight to the server. Lists use cached queries that refresh after any change, so every screen stays in step.
- Pipeline moves are optimistic (B4). Everything else waits for the server and shows a spinner on the button.
- Form errors show under each field in `--alert-text` when you try to save, and again as you fix them.
- Choosing a theme switches the mode at once, with no reload, and keeps the current page and scroll position. With System chosen, a change to the device's setting does the same, and keeps any open dialog.
- Keyboard: Tab order follows the layout, Enter opens a row, `/` focuses the page's own search or filter box, or the top bar's on pages that have none, and dialogs trap focus. Drag and drop has keyboard support with announcements for screen readers.

## Technical design

### Frontend (`frontend/`)

- React and TypeScript with Vite.
- React Router for pages: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`.
- Signing in, keeping the session fresh and signing out go straight from the browser to Supabase Auth. Every API request carries the session's access token in an `Authorization: Bearer` header. A 401 reply leads to the sign-in screen (A4).
- The Supabase address and publishable key are put into the frontend when it's built. The build takes those two settings by name, so no other setting can end up in it (X14).
- TanStack Query for server data and cache, with optimistic updates for pipeline moves.
- TanStack Table for search, sort and paging, done in the browser, which is fine at about 1,000 rows (G6).
- dnd-kit (`@dnd-kit/core` and `@dnd-kit/sortable`) for the pipeline, including keyboard dragging.
- Recharts for the line and bar charts. The funnel is built from plain elements so it matches the brand exactly.
- Radix UI primitives for dialogs, dropdowns, check boxes and toasts. React Hook Form with Zod for forms.
- date-fns for dates, `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })` for money, and Lucide for icons.
- Plain CSS with CSS variables, using CSS modules per component. All colors are tokens in `shared/styles/tokens.css`, with light values on `:root` and dark values on `:root[data-theme="dark"]`.
- The theme is stored in `localStorage` under `accountable:theme` (`"light"`, `"dark"` or `"system"`), next to the other remembered choices. A small script file in `public/`, loaded from `index.html` before the app, works out the mode and sets `data-theme` before the first paint. It's a file rather than an inline script so the CSP (X7) still allows only the app's own scripts. A missing or unreadable value means System.
- The assistant's conversation is kept in memory only (C2). Confirming a card first asks for the change to be worked out again (`POST /assistant/preview`). If the result isn't exactly what the card shows, the card shows the new values instead (C13). If it is, the browser calls the record's usual API route and refreshes the cached queries like any other save.
- Vite proxies `/api` to the backend in development.

### Backend (`backend/`)

- FastAPI with Pydantic models, served by Uvicorn.
- SQLAlchemy Core (no ORM, no raw SQL) on Postgres at Supabase, through `DATABASE_URL`. The tests run the same code on SQLite, with a database of their own, where `PRAGMA foreign_keys = ON` runs on every connection (Decision 12).
- Accountable's tables live in a Postgres schema of their own, `accountable`, which Supabase's Data API doesn't expose, and Supabase's public roles have no rights on it (X12). As a second lock, every table has row-level security on with no policies, which shuts out everyone but the tables' owner, the role the app connects as. A migration that adds a table turns it on there too. SQLite has no schemas, so there the tables have plain names.
- Each request runs in one transaction, which is committed before its reply is sent, so a read straight after a write always sees the change (G2).
- Migrations run when the app starts, before it accepts requests, and bring an older database up to date without losing data. If one fails, it's undone and the app doesn't start. When they create the tables for the first time, the sample data is loaded too (S5).
- In the built app, FastAPI serves the frontend as well as the API. Any address outside `/api` and `/assets` that isn't a file gives the app's page, so a link to `/deals/12` works.
- All business rules (R1–R8, D1–D3) live in the backend, so the API can't be used to break them.
- The assistant sends the conversation to OpenRouter's chat completions API with a list of tools: the lookups in C5, and one for each change in C9. The backend runs a lookup and sends the result back to the model. When the model asks for a change, the backend checks it and replies to the browser with the proposal, and the model isn't called again. Lookups and checks use the same feature code as the rest of the API, so a card shows what saving will do.
- Free models are often busy for a moment. A request that fails that way is tried up to twice more, after 2 and then 5 seconds, and each try counts towards the 6 in C22. Each request's length and outcome are logged, without its contents. Our own limit being reached isn't retried.
- Times go to and from the model in the person's local time. The browser turns them into UTC when a change is confirmed, because only it knows the time zone.
- Every request to OpenRouter sets `provider.data_collection` to `deny` (X17) and `provider.require_parameters` to `true`, so only models that accept tools are used.
- Each lookup is a short database read of its own. The assistant's route is the one exception to one transaction per request, so that no connection is held while waiting for the model.
- The help guide (C4) is a file kept with the assistant's code. A change that alters what the product does updates it along with this spec.

#### Schema

```
people         id* (the person's Supabase user id), email*
organizations  id, name*, website, industry, notes, AUTHORSHIP
contacts       id, name*, email, phone, job_title,
               organization_id → organizations ON DELETE CASCADE (nullable),
               status* (lead|qualified|customer), AUTHORSHIP
deals          id, name*, organization_id* → organizations ON DELETE CASCADE,
               contact_id → contacts ON DELETE SET NULL (nullable),
               stage* (new|qualified|proposal|negotiation|won|lost),
               value* (integer dollars, ≥ 0), probability* (0–100),
               probability_manual* (bool), close_date (date),
               position* (float, order within the stage column), AUTHORSHIP
activities     id, type* (note|call|email|stage_change),
               contact_id → contacts ON DELETE CASCADE (nullable),
               deal_id → deals ON DELETE CASCADE (nullable),
               CHECK exactly one of contact_id, deal_id,
               description*, occurred_at*, follow_up_date (date),
               done* (bool, default false), from_stage, to_stage, AUTHORSHIP

AUTHORSHIP     created_at*, created_by → people, updated_at*, updated_by → people
```

`people` holds everyone who has added or changed a record. A row is added or its email brought up to date when they save something, and it's never deleted, so names outlast accounts (W6). An empty `created_by` means sample data (Decision 20).

Indexes go on every foreign key between records, on `deals(stage, position)` and on `activities(follow_up_date, done)`.

#### API

All under `/api`, JSON in and out. Every route needs a valid token (X13) except `GET /health`.

| Method and path | Purpose |
|---|---|
| `GET /organizations` | List, with contact count, open deal count and open value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Create, read (with contacts and deals), update, delete |
| `GET /organizations/{id}/delete-impact` | Counts of what D1 would delete |
| `GET /contacts`, `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Same pattern. Read includes organization and deals |
| `GET /contacts/{id}/delete-impact` | Activities to delete, deals to unlink |
| `GET /contacts/{id}/timeline` | Activities on the contact and on deals where they're the main contact, newest first |
| `GET /deals`, `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Same pattern. A stage change through PATCH follows R1, R4 and R5 |
| `GET /deals/{id}/delete-impact` | Activities to delete |
| `GET /deals/{id}/timeline` | The deal's activities, newest first |
| `POST /deals/{id}/move` | `{stage, before_id, after_id}`: sets the stage and a position between the given neighbours |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | Log, edit or delete. `stage_change` is refused |
| `GET /dashboard` | Key figures, 12-month series, funnel, follow-ups and recent activity in one reply |
| `GET /stages` | Stages in order with their usual probabilities |
| `GET /search?q=` | Up to 5 organizations, contacts and deals whose names match (F1–F4) |
| `POST /assistant` | `{messages, now}`: the conversation so far and the browser's local time. Gives the answer with links to the records used, or a proposed change. Changes nothing (X18) |
| `POST /assistant/preview` | `{tool, arguments}`: a proposed change, worked out again as it would be now (C13). Changes nothing |
| `GET /me` | The signed-in person's name, initials and email address |
| `GET /health` | Says the app is up. No sign-in needed |

- Records and activities come back with `created_by` and `updated_by`, each a name, or nothing if there's no person. Neither can be set by a request.
- When OpenRouter refuses or fails, `POST /assistant` replies 503, with the wording in [Assistant](#assistant-1). It never passes on OpenRouter's own status, because a 401 would sign the person out (A4).
- Errors come back as `{"detail": "..."}` with 401, 404 or 422 status and wording fit to show to the user.
- Positions are floats. A move goes halfway between its neighbours, and the column is renumbered if the gap gets too small.
- "Today" and month boundaries come from the browser's local date, which the frontend sends as `?today=YYYY-MM-DD` with every request. The server's own date can't be used, because Render's clock runs on UTC. Tests can pin the date the same way.

### Settings

The app needs three settings, and has three more for the assistant that can be left out. On a person's own computer they live in `.env`, which git ignores, and on Render they're entered in its dashboard. A value set in the environment wins over one in `.env`.

| Setting | What it is | Who uses it |
|---|---|---|
| `DATABASE_URL` | The Postgres address, including its password. Secret | Backend only |
| `SUPABASE_URL` | The Supabase project's address | Backend, and the frontend for signing in |
| `SUPABASE_PUBLISHABLE_KEY` | The key that lets a browser use Supabase Auth. Not a secret | Frontend |
| `OPENROUTER_API_KEY` | The key for OpenRouter. Secret. Optional: without it the assistant says it isn't set up | Backend only |
| `OPENROUTER_MODEL` | The AI model the assistant uses. Optional: starts as `openrouter/free`, which picks from the free models | Backend only |
| `OPENROUTER_URL` | OpenRouter's address. Optional, and only set to use the stand-in. Must be `https`, except on this computer | Backend only |

If one of the first three is missing, `npm run dev`, `npm run build` and `npm start` stop with a message naming it. They never fall back to a local database or to running without sign-in.

### Commands

As in `docs/TECH_STACK.md`: `npm run dev` (backend and frontend together, using `concurrently`), `npm test` and `npm run seed`. `npm run build` builds the frontend and `npm start` runs the built app as one service, the way Render does, at http://127.0.0.1:8765. `npm run dev:offline` runs the app for `ui-check` and other checks by hand, with stand-ins for signing in and for the AI model and a sample SQLite database, so it needs no account or key and never touches the team's data. `docs/STATUS.md` explains how to install and run the app.

### Deployment

- The app runs on Render's free plan as one web service, described by `render.yaml`. It builds the frontend, installs the backend and starts it with `npm start`.
- `render.yaml` names the three required settings and `OPENROUTER_API_KEY` without their values, which are entered in Render.
- Render sends people to HTTPS, and checks `GET /api/health` to know the app is up.
- `DATABASE_URL` uses Supabase's session pooler, because Render can't reach the direct address, which needs IPv6.
- The Supabase project has sign-ups turned off (A3) and signs its tokens with asymmetric keys (X13).
- OpenRouter's free models allow 20 requests a minute and 50 a day, or 1,000 a day once $10 of credit has been bought (checked December 2026). The whole team shares this, and one answer can take up to 6 requests (C22).

## Testing

No test contacts Supabase, OpenRouter or a real AI model, and results are the same with or without real settings on the computer: the tests set their own values, which win. CI needs no secrets. Tests sign in through a small stand-in for Supabase Auth that runs on this computer, with made-up people and its own signing key. The app checks its tokens with the same code it uses for real ones. The stand-in is test code and isn't deployed (X15). A second stand-in plays OpenRouter: it gives scripted answers, tool requests and errors, so the tests cover what Accountable does with them, not how good a model's answers are.

- **Backend (pytest)**: every rule R1–R8 and D1–D5 is tested, plus create, read, update and delete for each record, timeline contents and order, the move endpoint and renumbering, dashboard figures checked against hand-counted fixtures, the seed meeting S1–S5 and refusing a Postgres database without its flag, every route refusing a missing or bad token (each way in X13), who added and changed each record, names from email addresses, search (F1–F3), the assistant (each lookup and its totals, each change and the rule that refuses it, that its route never writes, what is sent to OpenRouter, and every problem in C21 and C22), and migrations on both a new and an older database. Each test uses its own temporary SQLite database.
- **Frontend (Vitest)**: money and date formatting, late and overdue logic, table search and sort, form validation, pipeline totals after an optimistic move, reading, saving and applying the theme, including System, the user menu, the sign-in form's errors, and the assistant's panel and change card, including a record that changed while its card was waiting.
- **Speed**: every unit test, in pytest and Vitest, runs in under a second on the development computer, because CI's machine is much slower.
- **Postgres**: the automated tests cover SQLite only. Before a change to the database code or the deployment is called done, the built app is run with `npm start`, signed in against Supabase, and used to add, change, find and delete a record.
- **End to end (Playwright with installed Chrome)**: these cover adding, searching, sorting, editing and deleting each record; status filtering; dragging between and within columns and checking it survives a reload; adding a deal in a column; logging an activity and marking a follow-up done; the dashboard updating after a deal is won; the trend chart switching between its two views; the pipeline filter; signing in and out, the sign-in screen showing at every address when signed out, and returning to the page asked for; two people's names showing on what each added; searching from the top bar; the assistant answering a question, moving a deal once confirmed, changing nothing when cancelled or when a note tells it to, refusing to delete, and saying when it isn't set up; the theme menu, its choice being remembered after a reload, and System following the device; security; the keyboard; the 1024px layout; and performance with about 1,000 records of each kind. Each test fails if anything is written to the browser console's error log, and runs an axe accessibility check on each page it opens. The dashboard, the pipeline, the sign-in screen and the assistant are also checked with axe in dark mode. The e2e tests start the built app on their own ports against a fresh seeded SQLite database.
- **Real model**: before a change to the assistant is called done, someone runs the assistant intent's success criteria against the real OpenRouter model with the sample data, because the stand-in can't show how well a model does.
- **By hand**: before a change that touches the UI is called done, someone uses the affected sections and actions in a real browser the way a salesperson would, checks each screen against this design and the brand in both modes, and confirms the console is clean. Passing tests is necessary, but it isn't enough.
