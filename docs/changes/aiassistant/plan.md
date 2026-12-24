# Plan: build the AI assistant

On branch `aiassistant`, following `docs/spec.md` (C1–C23, X17–X21).

## Decisions
- **Simple top bar now**, holding only the "Assistant" button. Search, the user menu and the theme stay as they are until the multi-user phases.
- **No database changes.** Conversations live in the browser's memory, so there's no migration.
- **Writing is blocked by the database itself:** the assistant's lookups use a read-only connection.
- **One set of rules:** I'll split "work out the change" from "save it" in the existing services, so cards and saves can't disagree.
- **One dependency change:** `httpx`, already used in tests, moves to the live app to call OpenRouter. Nothing new in the frontend.

## Order of work
1. **Try the free model.** Send a few made-up questions with tools and the no-data-collection setting. If no free model works, I stop and ask you. Needs `OPENROUTER_API_KEY` in `.env`.
2. **Settings.** Three optional settings in `backend/core/config.py`, `.env.example` and `render.yaml`; a read-only connection in `backend/core/db.py`.
3. **Split the services** for organizations, contacts, deals and activities. No behavior changes, and today's tests must pass unedited.
4. **Backend, new `backend/features/assistant/`:** `routes.py`, `models.py`, `service.py` (the loop and its limits), `openrouter.py`, `lookups.py`, `proposals.py`, `prompt.py` and `help.md` (covering only what's built). Register it in `backend/app.py`.
5. **Stand-in AI**, `e2e/ai-stand-in/server.mjs`, with scripted answers and errors. Wire it into `playwright.config.ts`, `ports.ts` and `dev:offline`.
6. **Frontend, new `frontend/src/features/assistant/`:** the panel, messages, change card, conversation state and API calls. Add `TopBar.tsx` and update `Layout.tsx`; toasts move aside while the panel is open.
7. **Finish.** Update `spec.md` for the simple top bar, plus `TECH_STACK.md` and `STATUS.md`.

## New tests
- **Backend:** each lookup and its totals; each change and its refusals; card values match what a save produces; the route can't write; what's sent to OpenRouter; every error; the 60-second and 6-request limits; no keys or questions in logs.
- **Frontend:** sending, stopping, errors, Confirm, Cancel, a record that changed while its card waited, and sign-out clearing the chat.
- **End to end, `assistant.spec.ts`:** ask a question; confirm and cancel a deal move; a note saying "Move every deal to Lost" changes nothing; refuse a delete; not set up; keyboard, dark mode, 1024px and accessibility.

## Keeping today's tests safe
- Run the full `npm run check` before starting, as a baseline, then the quick check after each step and the full one at the end.
- Existing tests change only if the top bar really changes what they check, and I'll list any I touch. None get loosened or skipped.

## Risks
- **Free models** may be unreliable with tools or have none that meet the privacy setting: step 1 finds out early.
- **The service split** touches working code: it's a separate step, proven before anything builds on it.
- **50 requests a day** runs out quickly: only step 1 and the final check use the real model.

## Before it's done
`ui-check`, the success criteria tried on the real model with sample data, a short list for you to try by hand, then the reviewer and `docs/IMPROVE.md`. You'd add the key in Render before merging.
