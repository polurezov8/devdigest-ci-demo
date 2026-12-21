# Insights: devdigest-ci-demo

## Decisions

- 2026-12-21 — Name order in `listUsers` is compared by Unicode code point on purpose, not with `<` or `localeCompare`: `<` on strings compares UTF-16 code units and puts an astral character such as U+1F600 before U+FF5E, while the spec (AC-4) wants code point order and no locale. Do not "simplify" the comparator. Evidence: `src/users.js:24`, `test/users.test.js:31`

## Recurring Errors & Fixes

- 2026-12-21 — A literal `+3` in a test URL reaches `parseLimit` as `" 3"` because `+` decodes to a space in a query string, so the test passes for the wrong reason. Send `%2B3` for a plus sign and `%203` for a leading space. Evidence: `test/server.test.js:55`

## Open Questions

- 2026-12-21 — The start guard compares `process.argv[1]` with the percent-encoded `new URL(import.meta.url).pathname`, so `npm start` from a path with spaces or non-ASCII characters exits silently without listening; `fileURLToPath(import.meta.url)` would fix it. Not fixed here (out of scope of the GET /users plan). Evidence: `src/server.js:33`
