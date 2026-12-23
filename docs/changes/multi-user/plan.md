# Plan: sign-in, search and a user menu

How to build `intent.md`. `docs/spec.md` already describes the finished product, and the IDs below (A1, X13 and so on) are its requirements. Each phase fits one session, ends with `npm run check` passing and leaves the app usable.

## Files that change

### Backend

- `backend/core/config.py`: the three settings, read from the environment first and then `.env`. A missing one stops the app with its name. `ACCOUNTABLE_DB` goes, and Render's `PORT` and `RENDER_EXTERNAL_HOSTNAME` are read.
- `backend/core/db.py`: an engine for Postgres or SQLite. Postgres always uses encryption, a small connection pool that checks a connection before using it, and the `accountable` schema, through SQLAlchemy's schema translation. SQLite keeps its foreign key setting.
- `backend/core/schema.py`: the `people` table, and who added and last changed each record.
- `backend/migrations/` (new): Alembic, with revision 1 as today's four tables and revision 2 adding authorship.
- `backend/core/auth.py` (new): checks the token and works out who is asking.
- `backend/core/security.py`: the `onrender.com` host name and the Supabase address in the Content-Security-Policy.
- `backend/app.py`: migrate, seed once, sign-in check, then serve the built frontend.
- `backend/domain/people.py` (new): name and initials from an email address (A5).
- `backend/features/people/` (new): `GET /me`, and saving a person when they change something.
- `backend/features/search/` (new): `GET /search`.
- `backend/features/{organizations,contacts,deals,activities,dashboard}/`: record and return who added and changed things.
- `backend/seed/`: the safeguard flag, no author, and Postgres's ID counters.

### Frontend

- `src/features/auth/` (new): the session, the sign-in screen and the gate in front of every page.
- `src/app/TopBar.tsx`, `UserMenu.tsx` and `GlobalSearch.tsx` (new), with `Layout.tsx`, `Sidebar.tsx` and `shortcuts.ts` changed to fit. `ThemeToggle` and its test go, and so does the sidebar's "Sample data · local" line.
- `src/shared/api/`: the token on every request, what happens on a 401, and the new fields.
- `src/shared/lib/theme.ts` and `public/theme.js`: System.
- `src/shared/ui/Authorship.tsx` (new), used by the three record pages. `Timeline.tsx`, `FollowUps.tsx` and `RecentActivity.tsx` show names.
- `vite.config.ts`: takes the two public settings by name.

### Tests, deployment and docs

- `e2e/auth-stand-in/` (new): a small local server that signs in made-up people, using Node's own crypto and a key made fresh each time it starts.
- `e2e/`: one built app on one port instead of two servers, sign-in before the tests, and new specs.
- `backend/tests/`: a signed-in client, a second person, and a guard that refuses any connection off this computer.
- `render.yaml`, `.env.example` and `.python-version` (new), and `package.json` with `build`, `start` and `dev:offline`.
- `.claude/agents/ui-check.md`, `docs/TECH_STACK.md` and `docs/STATUS.md`. `docs/spec.md` changes only if building proves it wrong.

### New dependencies, and the case for each

- **psycopg** (backend): SQLAlchemy can't talk to Postgres without a driver.
- **Alembic** (backend): migrations, from SQLAlchemy's own authors. Writing our own risks the team's data.
- **PyJWT with its crypto extra** (backend): Supabase advises a proven library for checking tokens.
- **python-dotenv** (backend): reads `.env`. It's already installed through uvicorn, so this only makes it official.
- **@supabase/auth-js** (frontend): signs in and keeps the session fresh. It's the sign-in part of `supabase-js`, without the database client we don't use.
- **@radix-ui/react-dropdown-menu** (frontend): keyboard and screen reader behavior for the user menu, from the family already in use.

The search box needs none. It's one input and one list, following the standard combobox pattern.

## Order of work

### Before phase 1 (you)

- Finish the dark mode check by hand and merge it. Then start `multi-user` from `main` and bring over the uncommitted intent, spec and plan.
- In Supabase: turn off sign-ups, and create two users with passwords, not invitations.
- Put the three settings in `.env`. `DATABASE_URL` is the **session pooler** address. I can't read or edit that file.

### The database

**Phase 1: migrations, on SQLite only** (done 2026-12-23)
1. Add Alembic with both revisions. Existing rows keep an empty author, and activities get a changed date from their added date.
2. Replace `create_all` with migrations at startup. Load the sample data only when revision 1 has just run, in the same transaction (S5).
3. Migrate one template database per test run and copy it for each test, so tests stay quick.
4. Fail any unit test over 1 second on this computer. CI is exempt, because it's slower.

Done when: every existing test passes on a migrated database.

Also built: a local database from before migrations is recognized and brought up to date with its data kept. Once phase 2 retires the local file, that code can go. (It went in phase 2.)

**Phase 2: Postgres** (done 2026-12-23)
1. Replace `ACCOUNTABLE_DB` with the new settings, and make tests set their own.
2. Add the Postgres engine and the `accountable` schema (X12, X16).
3. Fix what SQLite forgives: see "Postgres is stricter" under Risks.
4. Add the seed safeguard (G3).
5. Run it once against Supabase. It should create the tables, load the sample data, and save and delete a record. Check with the read-only Supabase tools that the Data API can't see the tables.

Done when: the app runs locally on Supabase data, still without sign-in and only on `127.0.0.1`.

### Sign-in

**Phase 3: the sign-in screen** (done 2026-12-23)
1. Build the stand-in server and `npm run dev:offline`.
2. Build the session, the sign-in screen and the gate, and send the token with every request. The backend doesn't check it yet.
3. Return to the page asked for, handle an ended session, and clear loaded records on signing out (A2, A4, A6).
4. Switch the end-to-end tests to the stand-in, signing in once and reusing the session.

Done when: signed out, every address shows the sign-in screen.

Also built: a plain "Sign out" button at the foot of the sidebar, because signing out couldn't be used or tested without one. Phase 6's user menu replaces it.

**Phase 4: the backend refuses strangers** (built 2026-12-23, except that a real person hasn't signed in against Supabase yet)
1. Check the token in front of every `/api` address, before the body is read, so a new route is protected without anyone remembering to do it. Only `/api/health` is exempt (A1, X13).
2. Add `people`, names from email addresses and `GET /me`.
3. Record who added and changed everything (W1–W3), so records made after the deploy have an author. Showing it waits for phase 7.
4. Sign the test client in.

Done when: every route refuses a missing or bad token, and a real person can sign in locally against Supabase.

### The deploy

**Phase 5: Render** (steps 1 to 4 done 2026-12-23; step 5, connecting Render, waits on you)
1. Serve the built frontend from FastAPI, and add `npm run build` and `npm start`. Point the end-to-end tests at that one server.
2. Accept Render's host name and port (X1, X2).
3. Write `render.yaml`: free plan, the region nearest the Supabase project, pinned Python 3.12 and Node, `/api/health`, settings left blank, and deploys only when CI passes.
4. Run `npm start` here against Supabase first (success criterion 6).
5. You connect the repo in Render and enter the settings. I'll ask before pushing anything.

Done when: you can sign in at the `onrender.com` address, and every API route there refuses without a token.

Also built: migration 3 turns on row-level security for every table, as a second lock behind X12.

### The rest of the product

**Phase 6: the top bar and user menu.** The bar, the initials button, the menu, System as a theme, and signing out (U1–U4, G8). The dark mode button goes. It replaces the plain "Sign out" button from phase 3.

**Phase 7: who added what.** Names on record pages, timelines and the dashboard (W4–W6).

**Phase 8: search.** Fetch IDs and names, match and rank them in Python, then load details for the few shown. Lowercasing differs between SQLite and Postgres for letters like "É", so doing it in Python makes results the same on both. At about 3,000 names this is quick (F1–F7).

**Phase 9: prove it.** Run everything under Proof, `ui-check` and the reviewer. Update the docs, follow `docs/IMPROVE.md`, then hand you the checks by hand.

## Risks

- **Working on this app changes the team's data.** `npm run dev` uses the same database as the deployed app, and it restarts on every save, so a half-written migration could run on live data. Build with `npm run dev:offline`, and use Supabase only at the points above. A second free Supabase project for development would remove the risk.
- **There may be no backups.** I don't believe Supabase's free plan includes them. Take a copy before any later migration once real data is in.
- **Postgres is stricter than SQLite.** From reading the code:
  - The seed sets its own IDs, so Postgres's counters stay at 1 and the first new record would fail. The seed must move them on.
  - The dashboard multiplies value by probability, which overflows a Postgres integer for deals above about $21 million. It needs a larger number type, turned back into a whole number for the reply.
  - Text holding a null character saves in SQLite and fails in Postgres. Refuse it with 422.
  - Renumbering a pipeline column sends one update per card, which is slow over a network. Send them together.
- **Automated tests never touch Postgres**, and neither Postgres nor Docker is installed here. The checks by hand in phases 2, 5 and 9 are the only cover.
- **Two copies may start at once**, during a deploy or beside a laptop. A Postgres lock lets one migrate while the other waits. The old version also runs briefly on the new tables, so migrations only add things.
- **Forged tokens could flood Supabase.** An unknown key ID triggers a fresh fetch of the signing keys, so limit how often that happens.
- **A Supabase outage could sign everyone out.** If the keys can't be fetched, reply 503 with "try again", not 401. The spec says only that requests are refused, so add this to it in phase 4.
- **The stand-in could become a back door.** It lives in `e2e/`, the backend never imports it, and the app has no test mode: it only trusts whatever `SUPABASE_URL` names (X15).
- **The database password could leak into the frontend.** The build takes two settings by name, and a test searches the built files for the others.
- **The free plans are slow to wake.** Render sleeps after 15 minutes without visits and takes about a minute to wake. Supabase pauses unused projects.

## Proof

### Automated, in `npm run check`

**Backend (pytest)**
- `unit/test_people.py`: names and initials, including one word, `+` tags, hyphens and underscores.
- `unit/test_config.py`: each missing setting is named, and the environment wins over `.env`.
- `api/test_migrations.py`: a new database, an older one with rows that all survive, a failed migration undone, and tables that match `schema.py`.
- `api/test_seed.py`: loads once, stays empty after everything is deleted, and refuses Postgres without the flag, before connecting.
- `security/test_auth.py`: every route the app has, listed from the app itself, refuses a token that is missing, malformed, expired, from another project, for the wrong audience, unsigned, signed with the public key as a shared secret, or signed by another key. Health is the only exception. Keys that can't be fetched give 503.
- `security/test_host_and_origin.py`, `test_bind.py` and `test_headers.py`: Render's host name is accepted and lookalikes refused, and the policy names only the Supabase address.
- `api/test_authorship.py`: for each kind of record, who added it, who changed it, stage changes, side effects that don't count, and an author in the request having no effect.
- `api/test_search.py`: each kind, any case, "É" and "é", `%` and `_`, order, and the limit of 5.
- `api/test_static.py`: deep links give the page, unknown `/api` addresses don't, and paths can't escape the built folder.
- `api/test_dashboard.py`: a pipeline worth more than $21 million adds up. This passes on SQLite either way, so the Postgres check repeats it.

**Frontend (Vitest)**
- The sign-in form's three errors, the gate, a 401 leading to the sign-in screen, and signing out clearing loaded records.
- The theme: System by default, an old light or dark choice kept, and following a change on the device.
- The user menu, search by keyboard, and the authorship line.

**End to end (Playwright)**
- `auth.spec.ts`: every address signed out, a wrong password, returning to the page asked for, staying signed in after a reload, and signing out.
- `authorship.spec.ts`: two people each add a record and an activity, and the right names show.
- `search.spec.ts`: finds an organization, a contact and a deal by part of a name in the wrong case, from any page.
- `theme.spec.ts`: rewritten for the menu, with System, a reload with no flash, and accessibility in both modes.
- `security.spec.ts`: requests go only to the app and the stand-in, and the built files hold no database address.
- Every existing spec still passes, signed in.

**The checks themselves**
- `npm run check` passes with real settings in `.env`, and again in a copy of the repo without them. The connection guard fails any backend test that reaches outside this computer.
- No unit test takes over a second. Today's slowest is 0.29 seconds in pytest and 0.24 in Vitest.

### By hand

1. **Postgres** (phases 2, 5 and 9): with `npm start` against Supabase, add, change, find and delete a record, open the dashboard with a $1,000,000,000 deal, restart, and check nothing was reseeded. Delete the test records afterwards.
2. **Shut out** (phase 5): with only the publishable key, Supabase's Data API shows no Accountable tables, and signing up is refused.
3. **Render** (phases 5 and 9): sign in at the `onrender.com` address, open a deep link, and come back after it has slept.
4. **You, in a browser** (phase 9): two people on two browsers, every screen in light, dark and System, the sign-in screen, and the menu and search by keyboard.
