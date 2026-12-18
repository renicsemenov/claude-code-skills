# Mode: architecture — find refactors that make the code easier to test and change

Read-only audit of a codebase or one area. Goal: **deep modules** — a lot of behaviour behind a small interface.

## Words (use them consistently)

- **Module** — anything with an interface + implementation (function, class, package, folder).
- **Interface** — all a caller must know: types, rules, errors, order, config.
- **Deep** — small interface, much behaviour. **Shallow** — interface about as complex as the code inside.
- **Seam** — where behaviour can be swapped without editing in place. One adapter = hypothetical seam; two = real.

## 1. Explore

- Read the project's glossary / domain docs and ADRs first — don't re-propose what an ADR already decided,
  unless the pain is real; then say it contradicts the ADR and why it's worth reopening.
- Walk the area (an `Explore` subagent for big repos) and note friction:
  - one concept spread over many tiny modules;
  - shallow wrappers and pass-throughs;
  - logic pulled out "for tests" while the bugs live in how it's called;
  - modules leaking into each other; code that's hard to test through its interface.
- **Deletion test** each suspect: delete it in your head — complexity disappears (pass-through) or reappears in
  N callers (earning its keep)?

## 2. Report candidates (don't design interfaces yet)

| # | Files | Problem | Proposed change | Benefit (locality, testability) | Strength |
|---|---|---|---|---|---|

Strength = **Strong / Worth exploring / Speculative**. Add a small before/after ASCII sketch for the top ones.
End with the **one** you'd do first and why, then ask which to explore.

## 3. On a pick

Switch to `grill-me` for that candidate (shape of the module, what sits behind the seam, which tests survive).
If the user rejects one for a lasting reason, offer to record it as an ADR so it isn't suggested again.
