# Plan: dark mode

How the change in `intent.md` gets built. The target is the spec as already updated: G8, Decisions 13–17, the Colors table and the Technical design notes on the mode.

## Files that change

**Tokens and styles**

- `frontend/src/shared/styles/tokens.css`: add the new tokens (`--raised`, `--selected`, `--selected-ink`, `--overlay`, `--negotiation`, chart and sidebar tokens) and a `:root[data-theme="dark"]` block with every dark value from the spec.
- CSS modules that hold colour values today: `app/Layout.module.css`, `activities/activities.module.css`, `dashboard/dashboard.module.css`, `deals/StageStepper.module.css`, `pipeline/pipeline.module.css`, `shared/ui/Badge.module.css`, `Button.module.css`, `Dialog.module.css` and `Field.module.css`. Each value becomes a token.
- `SegmentedControl.module.css`, `DataTable.module.css`, `Toast.module.css`, `SearchBox.module.css`, `PageHeader.module.css`, `RecordPage.module.css` and `EmptyState.module.css`: check that they use only tokens, and fix any that don't.

**Components with colours in TypeScript**

- `features/dashboard/TrendChart.tsx`: axis, line, fill, dots, bars, grid lines and tooltip take `var(--…)` tokens, not values.
- `features/activities/ActivityIcon.tsx`: the icon tints become tokens.
- `features/deals/StageStepper.tsx`: the inline `#fff` becomes a token.
- `domain/stages.ts`: Negotiation points at `--negotiation`, if stage colours are mapped there.

**The mode itself**

- `frontend/public/theme.js` (new): reads `accountable:theme` from localStorage and sets `data-theme` on `<html>` before the first paint. It's a file, not an inline script, so the CSP (`script-src 'self'`) still holds.
- `frontend/index.html`: loads `/theme.js` in `<head>`, before the app script.
- `frontend/src/shared/lib/theme.ts` (new): `readTheme`, `applyTheme` and `useTheme`, built on `readStored` and `writeStored` with `isOneOf("light", "dark")`.
- `frontend/src/app/ThemeToggle.tsx` and `ThemeToggle.module.css` (new): the sun/moon "Dark mode" switch.
- `frontend/src/app/Sidebar.tsx` and `Layout.module.css`: put the toggle at the foot of the sidebar.

**Tests and docs**

- New: `shared/lib/theme.test.ts`, `app/ThemeToggle.test.tsx`, `shared/styles/tokens.test.ts`, `e2e/specs/theme.spec.ts`.
- Changed: `frontend/eslint.config.js`, which gives `public/` scripts the browser globals.
- `docs/changes/dark-mode/`: four screenshots.
- `docs/STATUS.md`: updated when the work is done.

No new dependencies, and no backend changes.

## Order of work

**Phase 1: light-mode baseline**

1. Seed the test database, pin the date and take full-page light-mode screenshots of every section at 1440px: dashboard (both chart views), pipeline, the three tables, one record page of each kind, an open dialog and a toast. Keep them in the scratchpad, not the repo, to compare against in phase 2.

**Phase 2: every colour becomes a token, with light mode unchanged**

2. Add the new tokens to `tokens.css` with their light values.
3. Replace every colour value in the CSS modules and the TypeScript files listed above with a token. The light value of each token must equal the value it replaces.
4. Add `tokens.test.ts`, which fails if a colour value appears anywhere outside `tokens.css`.
5. Take the phase 1 screenshots again and compare them pixel by pixel. Any difference is fixed before going on.
6. Run `npm run check:quick`.

**Phase 3: dark values**

7. Add the `:root[data-theme="dark"]` block with the values from the spec's Colors table.
8. Set `data-theme="dark"` by hand in dev tools and go through every section, fixing anything that stays light or loses contrast. Check badges, chips, the Negotiation colour, chart tooltips, dialogs, toasts, form errors and focus rings.

**Phase 4: the toggle and remembering the mode**

9. Write `theme.ts` and its unit tests.
10. Write `public/theme.js`, load it from `index.html`, and confirm the CSP gives no console error in dev or build.
11. Build `ThemeToggle`, put it in the sidebar, and write its unit tests.

**Phase 5: proof and docs**

12. Write `e2e/specs/theme.spec.ts` and the axe checks in dark mode.
13. Save the screenshots of the dashboard and the pipeline in both modes to `docs/changes/dark-mode/`.
14. Check by hand in a real browser, in both modes, as the spec's Testing section asks.
15. Run `npm run check`, fix everything it finds, and update `docs/STATUS.md`.

## Risks

- **Light mode drifts while colours move into tokens.** About 60 colour values move. A token whose light value differs even slightly from the value it replaces changes light mode, which the intent forbids. The phase 1 baseline and the pixel comparison in phase 2 catch it.
- **Chart colours from CSS variables.** Recharts writes colours as SVG attributes. If an attribute doesn't resolve `var(--…)`, pass the colour through `style`, or read it with `getComputedStyle` and render again when the mode changes. Prove it in phase 3 before moving on.
- **A flash of light mode on reload.** If `theme.js` loads late or is deferred, the page shows light for a moment. It must be a plain blocking script in `<head>`. The e2e test checks `data-theme` at the first paint.
- **CSP.** An inline script would be blocked in production. `theme.js` is an ordinary file from the app's own origin, so `script-src 'self'` allows it. Check that the production build copies it into `dist`.
- **Storage format.** `writeStored` saves JSON, so the value is stored as `"dark"` with the quotes. `theme.js` must parse it the same way and fall back to light on anything else.
- **Contrast in dark mode.** The new shades were checked by hand. axe on the dashboard and the pipeline in dark mode backs that up, but axe doesn't check everything, such as text over the chart or the badge tints, so the check by hand still matters.
- **Negotiation and Lost look alike.** `#5B97AC` and `#9AAEB5` differ mostly in hue. If they're hard to tell apart on the board, raise it before going on, rather than changing the spec on the quiet.
- **Too subtle against the page.** Black panels and the Midnight sidebar are only about 1.3:1 against the page in dark mode. It's what the brand asks for, but check it in the screenshots.

## Proof

**Unit tests (Vitest)**

- `theme.test.ts`:
  - Reads light when nothing is stored, when the value is something other than light or dark, and when storage can't be read.
  - Reads dark when dark is stored.
  - `applyTheme` sets `data-theme="dark"` on `<html>` for dark and removes it for light.
  - Saving writes `accountable:theme`.
- `ThemeToggle.test.tsx`:
  - It's a switch labelled "Dark mode" and starts unchecked.
  - A click or Space turns on dark mode, sets `aria-checked`, saves the choice and switches the icon.
  - Another click goes back to light.
  - It starts checked when dark is stored.
- `tokens.test.ts`:
  - No hex, `rgb()` or named colour appears in any `.css`, `.ts` or `.tsx` file under `frontend/src` except `tokens.css` and the tests.
  - Every token in the light `:root` block has a dark value or is meant to stay the same in both modes, such as the sidebar and the base brand colours.
- Chart colours: Recharts draws nothing in jsdom, so this moved to the end-to-end test, which checks the chart's dot and axis colours change with the mode in a real browser. `tokens.test.ts` already keeps colour values out of `TrendChart.tsx`.

**End-to-end tests (Playwright), in `e2e/specs/theme.spec.ts`**

- The app opens in light mode on a fresh browser, with no `data-theme` and the page background `#F0F4F5`.
- The "Dark mode" toggle in the sidebar switches the page to dark: `data-theme="dark"`, background `#04232E`, black panels and Sea Mist text.
- The mode is remembered after a reload. `data-theme` is already dark when the document first loads, before the app renders, so there's no flash.
- The mode carries across pages: switch on the dashboard, go to Pipeline, Deals, Contacts and Organizations, and it stays dark.
- Switching back to light is remembered after a reload too.
- The toggle works with the keyboard (Tab to it, then Space).
- In dark mode, an open dialog and a toast use the dark panel colour, and the chart tooltip uses `--selected`.
- axe finds no violations on the dashboard and the pipeline in dark mode.
- As in every e2e test, there are no browser console errors in either mode, which covers CSP errors from `theme.js`.
- The test saves the four screenshots for success criterion 3 (dashboard and pipeline, each in light and dark) to `test-results/`, which is git-ignored, so `npm run check` doesn't change tracked files. They were copied to `docs/changes/dark-mode/` once.

**Also**

- The light-mode pixel comparison in phase 2 shows light mode unchanged.
- The existing e2e tests still pass in light mode.
- `npm run check` passes.
- A check by hand in both modes.
