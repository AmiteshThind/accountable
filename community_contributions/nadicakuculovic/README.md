# Week 1 Day 3: the Accountable MVP

The documents I wrote while building the Accountable MVP, a sales CRM for one person on their own computer, through Plan, Design, Build and Test.

- `intent.md`: what to build and why, clarified after an interview
- `spec.md`: requirements, design, and the eleven decisions that settled its open concerns, with mockup 3 (Signal) as the chosen look
- `plan.md`: the files, nine phases of work, the risks, and the tests that prove each success criterion
- `REVIEW.md`: the review policy each change is checked against

The build: React, Vite and TypeScript on a FastAPI and SQLite backend, with the dashboard, tables for organizations, contacts and deals, record pages with timelines, and a drag-and-drop pipeline. `npm test` passes 150 backend, 81 frontend and 33 end-to-end tests. The review against `REVIEW.md` found two bugs, both fixed: deleting the last row on a table's last page left an empty page reading "76-75 of 75", and an organization's contacts list stopped at 100 without saying so.

Code: [nadicakuculovic/accountable](https://github.com/nadicakuculovic/accountable)
