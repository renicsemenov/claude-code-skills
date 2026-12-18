# Mode: judge — independent fact-check of claims or a conclusion

Use before a load-bearing, contested or destructive conclusion ships: "this is a product bug", "safe to
delete", "the docs are wrong", a research doc, a report's findings, another agent's summary.

## Rules

1. **Fresh agent, never a fork.** Spawn `general-purpose` with an explicit prompt and no shared context —
   a fork inherits this chat and agrees with it instead of judging.
2. **Give evidence, not the conclusion.** Pass the claims as a numbered list plus where to look (repo
   paths, URLs, commands, live read-only endpoints). Do not pass your reasoning or your verdict.
3. **Read-only.** The judge never writes, posts, deletes or creates data.

## Judge prompt (template)

> You are an independent judge. For each numbered claim below, check it against the primary source
> yourself (open the file, run the read-only command, read the page). Do not trust any summary.
> Claims: <1..n>. Sources you may use: <paths / commands / URLs>.
> For each claim return: **CONFIRMED / REFUTED / PARTLY / UNVERIFIABLE**, the evidence you used
> (`file:line`, command + output excerpt, or URL), and one line on why. Then list anything you found
> that contradicts the claims but was not asked about.

## After the verdict

- Drop or rewrite every REFUTED claim; mark UNVERIFIABLE ones as such — never ship them as fact.
- Report as: *"claim → source A (ref) says X, source B (ref) says Y → verdict"*.
- If the judge and you disagree on something important, show both sides to the user — don't silently pick one.
