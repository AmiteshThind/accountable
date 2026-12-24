This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres at Supabase, using SQLAlchemy Core with no raw SQL and Alembic for migrations, and fills it with the sample data when the database is new. The tests and `npm run dev:offline` use SQLite instead.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The assistant's AI model comes from OpenRouter, called from the backend with `httpx`. The tests and `npm run dev:offline` use a stand-in for it in `e2e/ai-stand-in/`.

Supabase provides sign-in and the database. The app is deployed to Render as one service, described by `render.yaml`.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, on the team's live data
- `npm run dev:offline` does the same with sample data and a stand-in for signing in
- `npm run build` builds the frontend, and `npm start` runs the built app as one service
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
