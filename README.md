# Claude Code skills

Six agent skills for [Claude Code](https://claude.com/claude-code).

## Skills

Each skill is a **light router**: call it bare (`/review`) and it offers a menu of modes; call it with words or
let it trigger from the conversation and it picks the mode itself. Only the chosen mode's file is loaded, so
the always-loaded part stays small.

### `grill-me`
Interviews you through a plan or decision one branch at a time, with a recommended answer for each, until
there is a shared understanding. Three fidelities, cheapest first:

1. **Plain** 💲 — options with ✓/✕ pros/cons and a `(Recommended)` default.
2. **Illustrated** 💲 — the same, plus an ASCII sketch / side-by-side / before-after in each option.
3. **Web mockup** 💰💰 — a clickable Artifact in your project's real design tokens. Costs many tokens, so it is
   never started without saying so; it self-checks fidelity (real tokens, real data, no CSP errors) first.

### `review`
One entry point for reviewing, five modes:
- **rules** — a PR / MR / diff against layered rules (global + project `.claude/rules` + linked), on GitHub or
  Bitbucket; reviewer + a **fresh independent judge** for a real gate; proves every red is PR-introduced vs
  pre-existing.
- **commit** — a local commit or uncommitted change, before a PR.
- **security** — exploitable vulnerabilities + leaked or misplaced secrets (gitleaks if installed), ranked with
  an exploit path and a fix. Credential-safety first.
- **judge** — fact-check claims or a conclusion with a fresh agent against primary sources.
- **architecture** — read-only audit for "deep module" refactors that make code easier to test and change.

Always draft-and-hold: it never posts, merges or fixes without an explicit go.

### `qa`
One entry point for QA work, five modes:
- **e2e-ui** — Playwright + TypeScript browser tests: page objects, fixtures, role-first locators, web-first
  assertions with messages, no sleeps.
- **e2e-api** — headless API tests with typed clients and **Zod** response contracts, polling for async work.
- **design** — a risk-based test plan (ECP, BVA, state transitions, decision tables), lowest level that proves
  each case, plus a self-review.
- **bug** — a bug report a developer can act on without asking back.
- **gallery** — a screenshots folder → one self-contained HTML gallery with a slideshow.

### `cleanup-scan`
One cleanup entry point. It asks **what** to clean, then handles any of:

- **Code** — dead / superseded / duplicate / unreachable code, each *verified* against real usage before it's
  ever suggested (guilty-until-proven-dead).
- **Files & scratch** — stale docs, planning notes, session summaries, web mockups, screenshots, temp scripts,
  `/tmp` clones.
- **Branches** — merged or gone-on-origin **local** branches (handles the squash-merge "looks-unmerged-but-isn't"
  case).
- **Build / cache artifacts** — `.next`, `dist`, `coverage`, `.turbo`, test caches, `.DS_Store`.

Every removal is gated behind a per-item / per-group grill — **it never deletes anything unconfirmed**, never
touches a remote branch without asking, and won't clear a build cache while a dev server is running.

### `worklog`
A head-skill that keeps parallel work from going untracked and drives per-project coverage reports. Bare
`worklog` asks what you want with a menu; a clear request acts straight away. The moves:

- **start / continue** — recall the plan + clock in, or **focus the session on one project** and render its
  sharp status (artifact link · status-by-track · Active→Next).
- **status / map** — a cheap "where am I right now" one-liner, or a map of the whole system and where each
  project's data is linked (📁 local vs 🔗 shared in a repo).
- **switch / wrap** — log the hop between tasks, or at wrap propose hours per ticket and (on your OK) log them
  delta-only, never double-logging.
- **overview / report / retro** — a read-only table of everything; a proof-of-work split of tracked vs
  reads-as-zero output; or reconstruct a past period into sized workstreams + draft the missing tickets.
- **new project / log side-work / tidy** — scaffold a coverage-report project, capture a PR-review/quick-fix so
  it doesn't read as zero, or archive stale plan files.

Identity + config live in one local file (`~/.claude/worklog.config.json`), discovered at runtime; **nothing
personal lives in the skill**, and **every Jira write is drafted and waits for your explicit go**. A
SessionStart hook nudges you at the top of each chat. Its coverage-report mechanics come from the
`coverage-research-report` skill (below) — install both.

### `coverage-research-report`
Produces the house-style **honest-researcher** coverage report: a tabbed HTML artifact built from versioned
markdown section folders (one folder per tab), re-renderable to the **same shareable URL** any time (never a
throwaway chat artifact). Stats are tallied from the prose so they can't drift; every load-bearing finding is
verified by a **fresh independent judge** before it ships; findings are bucketed honestly (drift / gap / bug /
retracted) and routed to an owner. A `Plan` tab tracks status-by-track + who's-in-parallel with direct ticket
links. Uses a vendored [`marked`](https://www.npmjs.com/package/marked) (run `npm i` in the skill dir after a
clone). `worklog` drives it; it also works standalone.

## Install

Clone and **symlink** the skills into `~/.claude/skills/` (recommended — a `git pull` then keeps them current,
and `worklog`'s SessionStart hook can auto-update):

```bash
git clone https://github.com/renicsemenov/claude-code-skills.git
cd claude-code-skills
for s in grill-me review qa cleanup-scan worklog coverage-research-report; do
  ln -s "$PWD/$s" ~/.claude/skills/"$s"
done
chmod +x cleanup-scan/scripts/scan.sh
( cd coverage-research-report && npm i )   # vendors `marked` for the report builder
```

(Or `cp -R <skill> ~/.claude/skills/` to copy instead of symlink.)

Restart Claude Code (or start a new session). The skills auto-register — Claude picks them up from their
description when a matching request comes in. You can also invoke them directly, e.g. `/worklog`,
`/cleanup-scan`, `/grill-me`, `/review`, `/qa`.

**`worklog` needs two one-time steps** (see `worklog/references/setup.md`): register the SessionStart nudge with
`bash ~/.claude/skills/worklog/scripts/install-hook.sh`, then run `/worklog` once to self-configure your Jira
identity into `~/.claude/worklog.config.json` (kept local — never committed). It uses the Atlassian MCP for Jira
access. `worklog` + `coverage-research-report` are a pair — install both.

Requires Claude Code. Portable POSIX shell + `git`; `worklog` also uses `python3`; `coverage-research-report`
uses Node + `marked`.

## License

[MIT](LICENSE).
