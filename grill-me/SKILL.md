---
name: grill-me
description: Interview the user relentlessly about a plan, design or decision until reaching shared understanding — one branch at a time, a recommended answer for each. Three fidelities, cheapest first — plain questions, illustrated options (ASCII sketches, side-by-side, before/after), or an expensive interactive web mockup. Use when the user says "grill me", wants to stress-test a plan, clarify requirements, see options or variants ("show me"), or when a task is ambiguous or large.
---

# grill-me

Interview until there is a shared understanding. Then summarise the decisions and confirm before acting.

## Rules

- Walk the decision tree **one branch at a time**; resolve dependencies in order.
- Every question comes with your **recommended answer**, marked `(Recommended)` and listed first, so a bare
  "go" or "no option selected" means: take it.
- **Don't ask what you can find** — read the code, rules, docs or files yourself first.
- **Challenge assumptions**; say plainly when something sounds wrong or risky.
- Separate **fixes** (just do them, say so) from **real choices** (ask).
- Bundle tightly coupled questions into one AskUserQuestion call (≤4); keep independent ones apart.
- Read every answer for what it really says — a free-text answer can change the plan or ask a question back.
  Answer it before moving on.
- End with a numbered **summary of decisions** and confirm before implementing.

Probe: scope (and what's out) · existing patterns · edge cases · dependencies · how it will be verified · risks
and what's hard to undo.

## Fidelity — pick the cheapest that decides it

| Tier | Cost | How | Use for |
|---|---|---|---|
| **1 · plain** | 💲 | AskUserQuestion, options with ✓/✕ pros/cons | logic, naming, data model, sequencing, preferences |
| **2 · illustrated** | 💲 | same, plus an ASCII sketch in each option's `preview` (layout boxes, schema shape, side-by-side, before/after) | structure or layout that needs showing, not pixels |
| **3 · web mockup** | 💰💰 many tokens | clickable Artifact in the project's real design tokens → [tiers/web.md](tiers/web.md) | look, spacing, density, hover, real rendered comparison |

- Obvious tier → just use it. User said "show me / render it / let me see it" → tier 3.
- Toss-up between 2 and 3 → ask once: *Illustrated in terminal (Recommended)* · *Interactive web mockup 💰💰*
  · *Just recommend and go*. Keep the answer for the follow-up questions on that decision.
- **Never start tier 3 unasked** without saying it costs many tokens.
