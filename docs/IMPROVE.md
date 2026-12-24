# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Check the review's findings are fixed. If any are still open, list them for the person before going on.
2. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught and any check that failed for the wrong reason.
3. Compare each mistake with "Seen once" below. For a mistake that has now happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARD.md for the person to make. If a tool can catch it, add it to the checks instead, and prove the check fails on the mistake. Then remove it from "Seen once".
4. Add each mistake that happened for the first time to "Seen once", in one line with the change it came from.
5. Fix a check that failed for the wrong reason, such as a hook run from the wrong folder, without weakening its rule.
6. Remove anything out of date, here and in the files above.
7. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes seen in one change so far. If one happens again, step 3 applies.

- A guard test that passes without checking anything when what it looks for is missing (dark-mode: `tokens.test.ts` finding the CSS blocks by their text).
- An end-to-end test tied to a library's own class names (dark-mode: Recharts selectors in `theme.spec.ts`).
- A count in `docs/STATUS.md` that didn't match the test run (dark-mode: new Vitest tests).
- An accessibility check that ran while colours were still mid-transition (dark-mode: fixed by checking after a reload).
- A button that a unit test said worked and real Chrome didn't: Stop turned into Send mid-click (aiassistant). Buttons that swap places need their own `key` and an end-to-end test.
- A limit chosen without measuring the real service (aiassistant: 60 seconds, when a free model takes up to 33 for one request).
- A failure the log didn't explain (aiassistant: only refusals were logged, not running out of time).
- A design that relied on a part of the spec that isn't built yet (aiassistant: the top bar).
- `ui-check` couldn't run because another session had the Playwright MCP browser open (aiassistant). Adding `--isolated` to its arguments in `.mcp.json` would let both run. That's for the person to decide.

## Done so far

- aiassistant: a guard narrower than its rule happened a second time (dark mode's colour check, then the change card, which missed renames and same-named records), so docs/REVIEW.md has a pass for it. The test that the server refuses a bad address sometimes failed for being slow, so the server now checks the address before loading its larger libraries.
- dark-mode: two mistakes had happened twice. The spec drifted from the code (the MVP, then dark mode's token names), so a test now fails if `docs/spec.md` names a token `tokens.css` doesn't define. "Done" was claimed with the check by hand outstanding (the MVP's Windows check, dark mode's browser check), so AGENTS.md now says to hand that check to the person. The stop hook ran `check:quick` from the shell's current folder, so it now uses the project root.
