# Week 1 Day 3: the Accountable MVP

The documents I wrote while building the Accountable MVP, a sales CRM for one person, through Plan, Design, Build and Test.

- `intent.md`: what to build and why, updated from the interview
- `spec.md`: requirements, screens, design tokens, API, security and tests, using mockup 2 (the Rail)
- `plan.md`: the files, eight phases of work, risks, and the tests that prove each part
- `REVIEW.md`: the review policy each change is checked against

The build: React, Vite and TypeScript on a FastAPI and SQLite backend, with the Rail dashboard, a drag-and-drop pipeline, tables, record pages and timelines. Proof is green: 50 pytest, 12 Vitest and 15 Playwright. The review against `REVIEW.md` found one Important bug (creating a deal already in Won or Lost skipped the close date and Customer promotion), now fixed.

Code: [Faisal-hn/accountable](https://github.com/Faisal-hn/accountable)
