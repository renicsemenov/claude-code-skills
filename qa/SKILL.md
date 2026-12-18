---
name: qa
description: One entry point for QA work — write Playwright + TypeScript E2E tests (UI in a browser, or API-only with Zod contract checks), design a risk-based test plan and review it, write a bug report with evidence, or turn screenshots into a clickable HTML evidence gallery. Use when the user asks to write, fix or review tests, plan test coverage, design test cases, report a bug, or share test evidence/screenshots, or says /qa.
---

# qa

A light router. Pick a mode, then load **only** that mode's file.

| Mode | Use for | File |
|---|---|---|
| **e2e-ui** | Playwright tests that drive a real browser | [modes/e2e-ui.md](modes/e2e-ui.md) |
| **e2e-api** | headless API tests with Playwright `request` + Zod response contracts | [modes/e2e-api.md](modes/e2e-api.md) |
| **design** | a risk-based test plan (BVA, ECP, state transitions) + its self-review | [modes/design.md](modes/design.md) |
| **bug** | a bug report a developer can act on without asking back | [modes/bug.md](modes/bug.md) |
| **gallery** | screenshots folder → one self-contained HTML gallery with slideshow | [modes/gallery.md](modes/gallery.md) |

## Picking the mode

- **Called bare (`/qa`)** → AskUserQuestion with the 5 modes, the most likely first marked `(Recommended)`.
- **Called with words or auto-triggered** → pick from context, say which in one line, go.
- Usual chain for a new feature: **design → e2e-api → e2e-ui** (lowest level that proves the behaviour first).

## Always (every mode)

1. **Read the project first** — its test rules, config, fixtures, page objects, helpers and 2+ existing tests of
   the same kind. Match them; the project's conventions beat this skill's defaults.
2. **Never put secrets in code, test names, logs, reports or screenshots.** Credentials come from env; reports
   that capture pages must mask or filter them.
3. **Prove it ran.** Run what you wrote — on **every** configured browser/project, not only Chromium — and show
   the result. If you ran only part, say exactly which part.
4. **A failing test for a known bug** stays visible: mark it (`test.fail` / `fixme`) with the ticket link and
   what's wrong, never delete or silently skip it.
