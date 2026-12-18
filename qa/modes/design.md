# Mode: design — risk-based test plan + self-review

## 1. Understand

- Read the ticket / spec / docs and the actual behaviour (code, API, the running app, read-only). Note every
  place where they disagree — that is a finding, not a test.
- List **requirements** as short, testable statements with IDs (`R-01 …`). Ask about anything ambiguous.

## 2. Rank by risk

For each requirement: **impact** (money, data loss, security, many users) × **likelihood** (new code, complex
logic, past bugs, integrations). Test the high-risk ones deepest. Say what you deliberately don't test.

## 3. Derive cases with techniques

| Technique | Use when | Example |
|---|---|---|
| **Equivalence classes (ECP)** | input ranges / categories | age: <18, 18–65, >65, empty, not a number |
| **Boundary values (BVA)** | ordered limits | 17, 18, 19 · 65, 66 · max length, max+1 |
| **State transitions** | statuses, flows, toggles | draft → published → archived; illegal: archived → draft |
| **Decision table** | rules combining several conditions | role × plan × feature flag |
| **Error guessing** | experience | double submit, back button, two tabs, slow network, expired session |

## 4. Pick the lowest level that proves each case

Unit → Component → Integration → API-E2E → E2E (UI). Push logic down; keep UI E2E for real user journeys and
wiring. A case can pair levels: thorough at API + one UI smoke for the wiring. Manual only for what can't be
automated sensibly — say why.

## 5. Write the plan

| ID | Requirement | Case (given / when / then) | Technique | Level | Priority | Data |
|---|---|---|---|---|---|---|

Plus: scope in/out, environments + browsers, test data, entry/exit criteria, open questions.

## 6. Self-review before sharing (fix, then report)

- Every requirement has ≥1 case; every case traces to a requirement.
- Boundaries on both sides; negative and error paths exist, not only the happy path.
- Each case has one clear expected result that could fail.
- Levels are the lowest that prove it; no duplicate coverage across levels without a reason.
- Open questions are listed, not guessed.

Verdict: **PASS / PASS WITH NITS / FAIL** with the fixes applied.
