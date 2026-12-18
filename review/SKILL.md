---
name: review
description: One entry point for reviewing — a PR/MR/diff against layered project rules, a local commit or uncommitted change, a security pass (exploitable vulns + leaked secrets), an independent judge that fact-checks claims/conclusions with a fresh agent, or an architecture audit for refactors that make code easier to test. Use when the user says review, check, audit, judge, "is this safe to merge", "review PR #N", "check against our rules", "fact-check this", "improve the architecture", or before creating a PR or shipping a load-bearing conclusion.
---

# review

A light router. Pick a mode, then load **only** that mode's file.

| Mode | Use for | File |
|---|---|---|
| **rules** | a PR / MR / branch diff against global + project + linked rules (GitHub or Bitbucket) | [modes/rules.md](modes/rules.md) |
| **commit** | a local commit or uncommitted changes, before a PR | [modes/commit.md](modes/commit.md) |
| **security** | exploitable vulnerabilities + leaked/misplaced secrets in a change | [modes/security.md](modes/security.md) |
| **judge** | fact-check claims or a conclusion with a fresh independent agent | [modes/judge.md](modes/judge.md) |
| **architecture** | read-only audit for refactors that make code easier to test and change (deep modules) | [modes/architecture.md](modes/architecture.md) |

## Picking the mode

- **Called bare (`/review`)** → ask with AskUserQuestion: the modes as options (max 4 per question — put architecture behind 'Other' unless likely), the most likely one first
  marked `(Recommended)` (open PR on this branch → rules; dirty tree → commit). Allow multi-select: modes can
  chain (e.g. commit + security).
- **Called with words or auto-triggered** → pick from context, say which in one line, go:
  PR number / link → rules · "my changes", "before PR" → commit · secrets, vuln, "safe to merge" → security ·
  "is this right", "verify", a conclusion about to ship → judge · refactor, "improve architecture", coupling → architecture.
- Other modes can call **judge** as their last step for a real gate.

## Always (every mode)

1. **Draft and hold.** Show the verdict and any text to post; post, merge, fix or delete only on an explicit go.
2. **Cite `file:line`** (or command + output) for every finding. No evidence → no finding.
3. **Introduced vs pre-existing.** Before blaming the change for a red, check the same gate on the base.
4. **Never print a secret's value** — cite location and kind only; a committed secret means rotate.
5. **Clean is a valid result.** Don't invent findings to look thorough. End with what was not covered.
