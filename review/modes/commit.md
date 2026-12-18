# Mode: commit — local commit or uncommitted diff

Perform a deep forensic review of the specified commit (or current uncommitted changes if none specified).

## Process

1. **Read the project rules** — all `.claude/rules/` files and CLAUDE.md. Internalize every rule.
2. **Read the diff** — every changed file, line by line.
3. **Read existing patterns** — for each new/changed file, find 2+ existing examples of the same pattern and compare.
4. **Check the ticket** — if the commit message references a ticket ID, read it via Atlassian MCP for acceptance criteria.
5. **Verify tooling** — run `tsc --noEmit` and `lint`. Report results.

## What to check

- **Rule violations**: every project rule, one by one
- **Pattern consistency**: does new code match existing codebase conventions?
- **DRY violations**: duplicated logic, hardcoded values that should be dynamic
- **Type safety**: implicit `any`, missing generics, untyped JSON.parse
- **Error handling**: missing failure messages, swallowed errors, incomplete curl in error logs
- **Test isolation**: data created in beforeEach, cleaned in afterEach, guards with `if (id)`
- **Import conventions**: barrel usage, alias vs relative, base vs wildcard
- **Doc sync**: do existing docs still match the implementation?

## Output format

Present findings as a severity-ordered table:

| # | Severity | File:Line | Issue | Suggested fix |
|---|---|---|---|---|

Then provide an honest overall assessment — would you approve this PR?
