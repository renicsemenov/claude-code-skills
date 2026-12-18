# Mode: e2e-ui — Playwright browser tests

## Before writing

- Find the page objects, fixtures, auth setup, data helpers and an existing spec for a similar page. Reuse them.
- Decide the **business assertion** first: what must be true for a user. A test that only checks "page loads"
  is not a test.
- Can a lower level prove it (API, component)? Then this UI test is only the **wiring** check for that flow.

## Structure

- **Page objects** hold locators + actions for one page/component; specs hold the scenario and assertions.
  No raw selectors in specs.
- **Fixtures** give each test what it needs (logged-in page, page objects, created data) — prefer
  `test.extend` over `beforeEach` chains.
- **Auth once**: log in during global setup / a setup project, reuse the storage state or token. Don't log in
  per test (slow, and many apps rate-limit logins).
- **Own your data**: create it through the API in setup, use unique values (faker / timestamp), clean it up in
  teardown, guarded (`if (id)`) so a failed create doesn't break cleanup.
- **Read the environment, don't assume it**: when features are config-driven, fetch the config at runtime and
  skip or adapt with a clear reason.

## Locators — in this order

1. `getByRole(role, { name })`
2. `getByTestId()`
3. `getByLabel()` / `getByPlaceholder()` / `getByText()`
4. `locator(css)` — last resort, scoped to a parent

## Waiting and assertions

- **Web-first assertions only**: `await expect(locator).toBeVisible()`, `toHaveText`, `toHaveURL`… They retry.
- **Banned**: `waitForTimeout`, bare sleeps, `networkidle`, reading a value then asserting on the snapshot
  (`expect(await el.textContent()).toContain(…)` — it doesn't retry → flaky).
- Wait for a **signal**: a response (`page.waitForResponse`), a visible state, a URL. Use `expect(…).toPass()`
  only when no deterministic signal exists, and comment why.
- **Every assertion has a message** describing the expectation:
  `await expect(card, 'exhibitor card is shown after search').toBeVisible()`.

## Naming and tags

- Test title = the behaviour: `visitor can save an exhibitor to favourites`, with an ID if the project uses one.
- Tag by feature / level if the project has a tag catalogue; don't invent new tags.

## Done when

- Passes on every configured browser, 3 runs in a row locally (`--repeat-each=3`) for anything timing-related.
- No new lint/tsc errors. Failure output (message + trace/screenshot) explains the failure without opening code.
