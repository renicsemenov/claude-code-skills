# Mode: bug — a report a developer can act on without asking back

## Before writing

1. **Reproduce** it at least twice. Note if it's intermittent (x of y runs) and on which browsers/envs.
2. **Narrow it**: smallest steps, which input matters, does the API already return the wrong thing (→ backend)
   or only the UI shows it (→ frontend)?
3. **Check it's new**: search the tracker for duplicates; check it's not test/env flakiness (rerun, other env).
4. **Collect evidence**: screenshot / video / trace, the failing request + response (redacted), console errors.

## Template

```
Title: <where> — <what's wrong> (<when / condition>)
   e.g. "Exhibitor search — returns 0 results for any query after page reload"

Environment: env, build/version, browser + version, user role
Preconditions: data / settings needed
Steps:
  1. …
  2. …
Expected: …
Actual: …
Frequency: always / x of y
Evidence: screenshots, trace, request + response (no tokens)
Impact: who is affected, workaround if any
Severity: blocker / critical / major / minor — and why
Notes: suspected cause, related tickets, the failing test ID
```

## Rules

- One bug per report. Facts in Actual, guesses only in Notes and labelled as such.
- Show the draft and wait — never file or post it without an explicit go.
- If a test covers it, mark that test with the ticket link once the ticket exists.
