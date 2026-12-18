# Mode: e2e-api — headless API tests with Zod contracts

## Shape

- Use Playwright's `request` fixture (or an `APIRequestContext` from setup) — no browser.
- One **API client** per service/area: typed methods (`createVisitor(data)`, `getEvent(id)`) that build the
  request and return the parsed body. Specs never build URLs or headers by hand.
- One **Zod schema** per response shape, next to the client. Parse every response:
  `const body = EventSchema.parse(await res.json())` — a contract change fails loudly with the field path.
  Use `.strict()` where extra fields matter; reuse shared pieces (pagination, error envelope).
- Env (base URLs, keys) is validated once by a Zod env schema. Only put what the suite truly needs in it.

## What to assert

- **Status** with a message, then **contract** (schema parse), then **business rule** (the value that proves the
  behaviour: the created id is returned, the filter really filtered, the count went up by one).
- Negative cases: missing/invalid fields, wrong auth, other user's resource (expect 401/403/404, not 500).
- Async work: **poll** with `expect.poll(() => client.getStatus(id), { message, timeout }).toBe('done')` — never sleep.
- An oracle must be able to fail: `not.toContain('error')` on an empty body passes — assert the positive value.

## Debuggability

- On failure, log method, URL, status and a **redacted** body; offer a curl that matches the real request
  (including the real body type — multipart is not JSON).
- Never log tokens, cookies or passwords.

## Data

- Create through the API, unique values, delete in teardown (guarded). Note shared limits (rate limits, queues)
  and keep parallelism under them.

## Done when

- All new tests pass twice in a row; schemas fail when you break a field on purpose (try it once).
