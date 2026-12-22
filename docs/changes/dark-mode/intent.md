# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

Agreed on 2026-12-22.

1. **The toggle.** A sun/moon icon button labelled "Dark mode" sits at the foot of the sidebar, under the nav, so it's on every page.
2. **Remembering the choice.** It's kept in the browser (localStorage), like the chart view and collapsed columns, and applied before the first paint so a reload never flashes light mode.
3. **Surfaces.** Dark mode uses the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist `#CDD8DB` ink. The sidebar stays Midnight with Sea Mist text.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
