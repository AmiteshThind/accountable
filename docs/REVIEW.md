# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `docs/spec.md` and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Guards cover the whole rule:** where code or a test enforces a rule, list everything the rule names and check that each one is covered. A guard that checks only some of them passes when it shouldn't.
- **Coding standards:** the change follows `docs/STANDARD.md`.
- **Undescribed code:** flag any code that `docs/spec.md` doesn't describe, whether the change adds it or the spec wasn't updated to match.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.