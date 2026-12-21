# Implementation plan: List users (GET /users)

Spec: docs/specs/2026-12-21-get-users/spec.md (SPEC-2026-12-21-get-users)

## Overview
Add `GET /users` with an optional `limit` to the demo users API. The listing logic is a new pure module `src/users.js` exporting `listUsers(users, limit)` (sort, cap, project to `{ id, name }`) and `parseLimit(values)` (validate the raw `limit` values from the query string). `handle()` in `src/server.js` stays thin: it matches the path, reads `url.searchParams.getAll('limit')`, calls `parseLimit`, then `listUsers`, and writes the status and JSON body. The main decision (owner, 2026-12-21): the pure `listUsers` is tested directly; `handle()` only parses the request and calls it. Tests come first, pure-module tests and HTTP-level tests in separate files.

## Execution mode
single (chosen by the caller; one linear pass, tasks run in order)

## Commands
- Test: `npm test` (found in `package.json:8`, `"test": "node --test"`, and in `CLAUDE.md` > Commands). Targeted per task: `node --test test/users.test.js` and `node --test test/server.test.js` (the same runner, scoped to one file).
- Typecheck: not applicable (plain JavaScript ES modules, no build step, no TypeScript; `CLAUDE.md` > Conventions).
- Lint: not found (no lint script in `package.json:6-9`, none in `CLAUDE.md` or `README.md`); see Not found / gaps.

## Requirements restated by AC
| AC-ID | Restated in one line | Tasks |
|---|---|---|
| AC-1 | `GET /users` without `limit` gives 200 and every user | 1.2, 2.2 |
| AC-2 | Items carry exactly `id` and `name` | 1.1, 1.2, 2.1, 2.2 |
| AC-3 | Success content type is `application/json` | 1.2, 2.2 |
| AC-4 | Order by lower-cased name, code point order | 1.1, 2.1 |
| AC-5 | Equal names tie-break by numeric `id` | 1.1, 2.1 |
| AC-6 | Valid `limit` not above the count gives the first N | 1.1, 1.2, 2.1, 2.2 |
| AC-7 | Valid `limit` above the count gives all users | 1.1, 1.2, 2.1, 2.2 |
| AC-8 | Invalid `limit` values give 400 `{ "error": "invalid limit" }` | 1.1, 1.2, 2.1, 2.2 |
| AC-9 | Repeated `limit` gives 400 | 1.1, 1.2, 2.1, 2.2 |
| AC-10 | The 400 is `application/json` | 1.2, 2.2 |
| AC-11 | `GET /users/:id` unchanged | 1.2, 2.2 |
| AC-12 | Other paths, including `/users/`, stay 404 | 1.2, 2.2 |
| AC-13 | Empty store gives 200 and `[]` | 1.1, 2.1 |
| AC-14 | Unknown query parameters are ignored | 1.2, 2.2 |
| AC-15 | Missing or empty names sort last, by numeric `id` | 1.1, 2.1 |
| AC-16 | `GET /users` leaves the store unchanged | 1.1, 1.2, 2.1, 2.2 |

## Affected modules and contracts
- One package, `devdigest-ci-demo` (root `package.json`). Files: `src/server.js` (changed), `src/users.js` (new), `test/server.test.js` (changed), `test/users.test.js` (new).
- HTTP contract: `GET /users` request, 200 and 400 responses exactly as spec.md > Contracts. No mirror elsewhere: the host's docs name no mirrored contract.
- Module contract (internal, new): the signatures of `listUsers` and `parseLimit` in Types and invariants below. They are owned by task 2.1 and used only by `src/server.js` (task 2.2), which runs after it; no separate contract task is needed in a single-agent linear pass, and the failing tests of 1.1 pin the signatures first.

## Reuse
- The in-memory store `users` (`src/server.js:3-6`): `handle()` passes `[...users.values()]` to `listUsers`; the store itself is not moved or exported.
- URL parsing in `handle()` (`src/server.js:9`): the same `url` object gives `url.pathname` for the new exact match and `url.searchParams.getAll('limit')` for `parseLimit`.
- Error body shape `{ error: '<message>' }` and JSON header (`src/server.js:13-14`): the 400 reuses the shape with `'invalid limit'`.
- Test helper `call(url)` (`test/server.test.js:5-11`): the new HTTP tests reuse it unchanged; it fakes `res.writeHead` and `res.end` and calls `handle({ url }, res)`.

## Architecture changes
`handle()` gains one branch for the exact path `/users`, placed before the existing `/users/:id` match; all logic beyond reading the request lives in `src/users.js`.

```mermaid
sequenceDiagram
  participant C as Client
  participant H as handle() src/server.js
  participant P as parseLimit() src/users.js
  participant L as listUsers() src/users.js
  C->>H: GET /users?limit=...
  H->>H: url.pathname === '/users'
  H->>P: url.searchParams.getAll('limit')
  alt invalid or repeated
    P-->>H: { ok: false }
    H-->>C: 400 application/json {"error":"invalid limit"}
  else valid or absent
    P-->>H: { ok: true, limit }
    H->>L: listUsers([...users.values()], limit)
    L-->>H: new array of { id, name }
    H-->>C: 200 application/json [...]
  end
```

## Layers
| Change | Layer (per the host's standards) | Depends on |
|---|---|---|
| `handle()` branch for `/users` in `src/server.js` | Inbound edge: plain function taking request and response (`CLAUDE.md` > Conventions) | `src/users.js` |
| `parseLimit(values)` in `src/users.js` | Pure rule (domain): input validation of the raw query values | nothing |
| `listUsers(users, limit)` in `src/users.js` | Pure rule (domain): sort, cap, project | nothing |

The host documents no layering beyond `CLAUDE.md` > Conventions; the mapping above is inferred (onion-architecture skill, "a separate package with the same rings"). `src/users.js` imports nothing from `src/server.js` and has no I/O.

## Types and invariants
JavaScript, no type checker; the shapes are documented in JSDoc in `src/users.js` and pinned by tests.
- `parseLimit(values: readonly string[]) -> { ok: true, limit: number | undefined } | { ok: false }`: one case per state. `values.length === 0` gives `{ ok: true, limit: undefined }`; `values.length > 1` gives `{ ok: false }` (AC-9); one value is valid only when it matches `/^\d+$/` (ASCII digits, no `u` flag) and is not all zeros, giving `{ ok: true, limit: Number(value) }` (AC-6, AC-8). (Test: test/users.test.js > "parseLimit AC-8 rejects 0, 00, -1, 1.5, 1e2, +3, space-padded, abc and empty", "parseLimit AC-9 rejects a repeated limit", "parseLimit AC-6 accepts plain digits with leading zeros")
- `listUsers(users: Iterable<{ id: string, name?: string }>, limit: number | undefined) -> Array<{ id, name }>`: returns a new array; never mutates its input (AC-16); each item is a fresh `{ id, name }` projection (AC-2); sorted per AC-4, AC-5, AC-15; capped to `limit` when given (AC-6, AC-7). (Test: test/users.test.js > titles in task 1.1)
- Raw input becomes these types in one place: `handle()` turns `req.url` into `url.searchParams.getAll('limit')` and hands it to `parseLimit`; nothing downstream re-checks `limit`.

## Null against zero
- `limit`: `undefined` means "absent, return all"; `0` is never a valid limit (rejected as AC-8), so `0` never stands in for "absent".

## Decisions
- Where the listing logic lives: chosen a pure exported `listUsers(users, limit)` in `src/users.js`, tested directly, with a thin `handle()` (owner decision, 2026-12-21); rejected sorting and slicing inline in `handle()`.
- Where `limit` validation lives: chosen a pure exported `parseLimit(values)` in `src/users.js` that `handle()` calls, so `handle()` only reads the request and maps the result to a status; rejected inline regex in `handle()`. Assumption (non-interactive run): this follows the owner's "keep handle() thin"; it adds no choice of storage, contract or migration.
- Input to `parseLimit`: chosen the array from `url.searchParams.getAll('limit')`, so the repeated case (AC-9) is a pure check; rejected `searchParams.get`, which hides repeats.
- Name comparison: chosen code-point comparison of `name.toLowerCase()` (iterate with `for...of` or `codePointAt`), because the spec says Unicode code point and JavaScript's `<` on strings compares UTF-16 code units; rejected `localeCompare` (locale-aware, a non-goal) and plain `<` (wrong for astral characters).
- Id tie-break: chosen `Number(a.id) - Number(b.id)`; ids are digit strings (`src/server.js:4-5`). Assumption: ids stay below 2^53, true for the seed and no route creates users.
- Huge `limit` (`99999999999999999999`): `Number()` gives `1e20`, which `Array.prototype.slice(0, 1e20)` clamps to the length, so AC-7 holds without BigInt.

## Phased tasks
### Phase 1: failing tests
- [ ] 1.1 Write failing unit tests for `listUsers` and `parseLimit`
  - AC-ID: AC-2, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-13, AC-15, AC-16
  - Test: test/users.test.js > "listUsers AC-4 orders bob, Alice, carol as Alice, bob, carol"
  - Action: Create `test/users.test.js` (node:test and node:assert/strict, like `test/server.test.js:1-2`) importing `{ listUsers, parseLimit }` from `../src/users.js`. One `test()` per title, each title naming its AC: "listUsers AC-2 returns items with exactly id and name" (input carries an extra field, output drops it); "listUsers AC-4 orders bob, Alice, carol as Alice, bob, carol"; "listUsers AC-4 compares by code point, not UTF-16 code unit" (names `"\uFF5E"` and `"\u{1F600}"`: U+FF5E first); "listUsers AC-5 orders equal names by numeric id" (`{ id: "10", name: "Sam" }`, `{ id: "9", name: "sam" }`: 9 first); "listUsers AC-15 places missing and empty names last by numeric id" (`{ id: "1", name: "" }`, `{ id: "2", name: "Zed" }`, `{ id: "3" }`: order 2, 1, 3); "listUsers AC-6 caps to the first N"; "listUsers AC-7 returns all when limit exceeds the count" (limits 3, 100, `Number("99999999999999999999")`); "listUsers AC-13 returns [] for an empty store" (with and without a limit); "listUsers AC-16 does not mutate its input" (pass a frozen array of frozen users; assert input order unchanged and output is a different array); "parseLimit AC-6 accepts plain digits with leading zeros" (`[]` gives limit undefined, `["1"]` 1, `["01"]` 1, `["05"]` 5); "parseLimit AC-8 rejects 0, 00, -1, 1.5, 1e2, +3, space-padded, abc and empty"; "parseLimit AC-9 rejects a repeated limit" (`["1", "2"]`). Run it and confirm it fails because `src/users.js` does not exist.
  - Module: devdigest-ci-demo (root)
  - Type: test
  - Skills: engineering-paved-path:type-driven-design
  - Owned paths: `test/users.test.js`
  - Depends-on: none
  - Risk: none
  - Known gotchas: tests must live in `test/` (`CLAUDE.md` > Conventions); `node --test` with no arguments (`package.json:8`) picks up `test/*.test.js` by default, so the new file name must end in `.test.js`.
  - Acceptance: `node --test test/users.test.js` fails (red) before 2.1 and passes after it.
- [ ] 1.2 Write failing HTTP-level tests for `GET /users` and the existing routes
  - AC-ID: AC-1, AC-2, AC-3, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-14, AC-16
  - Test: test/server.test.js > "GET /users AC-1 AC-2 AC-3 returns every user as JSON"
  - Action: Append tests to `test/server.test.js`, reusing `call(url)` (`test/server.test.js:5-11`), on the seed data: "GET /users AC-1 AC-2 AC-3 returns every user as JSON" (200, `content-type` `application/json`, body equals `[{ id: "1", name: "Ada" }, { id: "2", name: "Linus" }]`); "GET /users AC-6 limit=1 and limit=01 return Ada only"; "GET /users AC-7 limit 3, 100 and 99999999999999999999 return both users"; "GET /users AC-8 AC-10 rejects invalid limits with 400 JSON" (values `0`, `00`, `-1`, `1.5`, `1e2`, `%2B3`, `%203`, `abc` and empty `limit=`; each 400, `content-type` `application/json`, body `{ error: "invalid limit" }`); "GET /users AC-9 rejects a repeated limit"; "GET /users AC-14 ignores unknown query parameters" (`/users?foo=bar` deep-equals `/users`); "GET /users AC-16 leaves the store unchanged" (two calls give identical bodies, `/users/1` still Ada); "AC-11 keeps GET /users/:id" (`/users/1` 200 Ada, `/users/99` 404 `{ error: "not found" }`); "AC-12 returns 404 for /nope and /users/". Keep the three existing tests (`test/server.test.js:13-26`) as they are. Confirm the new `/users` tests fail (today `/users` returns 404, `src/server.js:17`).
  - Module: devdigest-ci-demo (root)
  - Type: test
  - Skills: none
  - Owned paths: `test/server.test.js`
  - Depends-on: 1.1
  - Risk: AC-11 and AC-12 tests pass before the change (they pin existing behaviour); that is expected, only the `/users` tests must be red.
  - Known gotchas: in a query string `+` decodes to a space, so a literal `+3` must be sent as `%2B3` and a leading space as `%203` (both reach `parseLimit` as `"+3"` and `" 3"`); `call()` replaces `res.headers` with the object given to `writeHead` (`test/server.test.js:7`), so the header key must be exactly `content-type`.
  - Acceptance: `node --test test/server.test.js`: the new `GET /users` tests fail before 2.2; all pass after it.

### Phase 2: implementation
- [ ] 2.1 Implement `src/users.js` with `listUsers` and `parseLimit`
  - AC-ID: AC-2, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-13, AC-15, AC-16
  - Test: test/users.test.js > "listUsers AC-4 orders bob, Alice, carol as Alice, bob, carol"
  - Action: Create `src/users.js` (ES module, no imports, English JSDoc) exporting `parseLimit(values)` and `listUsers(users, limit)` with the shapes in Types and invariants: copy the input to a new array, project each to `{ id, name }`, sort with a comparator (named users before unnamed; among named, lower-cased names by code point; ties and unnamed by `Number(id)`), then `slice(0, limit)` when `limit` is defined.
  - Module: devdigest-ci-demo (root)
  - Type: code
  - Skills: engineering-paved-path:type-driven-design, engineering-paved-path:onion-architecture
  - Owned paths: `src/users.js`
  - Depends-on: 1.1, 1.2
  - Risk: a comparator using `<` on strings passes the ASCII tests but fails the code-point test; the 1.1 test catches it.
  - Known gotchas: use `toLowerCase()`, not `toLocaleLowerCase()` (no locale-aware behaviour, spec non-goal); `/^\d+$/` without the `u` flag matches ASCII digits only, which is intended; no runtime dependency may be added (`CLAUDE.md` > Conventions, spec Non-goals).
  - Acceptance: `node --test test/users.test.js`
- [ ] 2.2 Route `GET /users` in `handle()`
  - AC-ID: AC-1, AC-2, AC-3, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-14, AC-16
  - Test: test/server.test.js > "GET /users AC-1 AC-2 AC-3 returns every user as JSON"
  - Action: In `src/server.js`, import `{ listUsers, parseLimit }` from `./users.js`; in `handle()` after `const url` (`src/server.js:9`) add a branch for `url.pathname === '/users'`: call `parseLimit(url.searchParams.getAll('limit'))`; on `{ ok: false }` write 400 with `{ 'content-type': 'application/json' }` and `{ error: 'invalid limit' }`; otherwise write 200 with the same header and `JSON.stringify(listUsers([...users.values()], limit))`; `return`. Leave the `/users/:id` branch (`src/server.js:10-16`), the fallback 404 (`src/server.js:17-18`) and the start guard (`src/server.js:21-23`) unchanged. No method check (spec Edge cases).
  - Module: devdigest-ci-demo (root)
  - Type: code
  - Skills: engineering-paved-path:onion-architecture
  - Owned paths: `src/server.js`
  - Depends-on: 2.1
  - Risk: none
  - Known gotchas: the existing regex `^\/users\/(\d+)$` (`src/server.js:10`) already makes `/users/` a 404; match `/users` by exact equality, not by a prefix or a regex with an optional slash.
  - Acceptance: `node --test test/server.test.js`

## Testing strategy
- Per AC: AC-4, AC-5, AC-13, AC-15 are unit tests of `listUsers` (the seed data cannot express them and the store is module-private); AC-8 and AC-9 are unit-tested on `parseLimit` and again end-to-end through `handle()` for status and body; AC-1, AC-2, AC-3, AC-6, AC-7, AC-10, AC-11, AC-12, AC-14, AC-16 are tested through `handle()` with the fake response of `call()`, as the existing tests do.
- Manual checks: none required. Optional: `npm start` and `curl -i 'localhost:3000/users?limit=1'`.
- End-to-end decision: none. `handle()` is tested as a plain function, which is the project's convention (`CLAUDE.md` > Conventions); there is no network layer of our own beyond `http.createServer(handle)` (`src/server.js:22`).
- Hermetic split: every test is hermetic (no model, no network, no listening socket); there is no model-dependent behaviour.

## Codebase verification
- The store is an in-memory map seeded with Ada (id 1) and Linus (id 2): confirmed at `src/server.js:3-6`.
- `GET /users/:id` returns 200 with the user or 404 `{ "error": "not found" }`, JSON content type: confirmed at `src/server.js:10-15`.
- Any other path returns 404 with an empty body: confirmed at `src/server.js:17-18`.
- `/users/` is a 404 today: confirmed, the regex at `src/server.js:10` requires one or more digits.
- The router does not check the method: confirmed, `handle()` never reads `req.method` (`src/server.js:8-19`).
- No dependencies today: confirmed, `package.json:1-10` has no `dependencies` or `devDependencies`.
- Tests use node's built-in runner: confirmed at `package.json:8` and `test/server.test.js:1-2`.

## Risks and mitigations
- JavaScript string `<` compares UTF-16 code units, not code points (affects AC-4 for characters above U+FFFF): a dedicated code-point test in 1.1 and the comparator rule in 2.1.
- `+` in a query string decodes to a space: the HTTP tests send `%2B3`; `parseLimit` rejects both `"+3"` and `" 3"`.
- A change to `package.json` would breach "no new dependencies": no task owns `package.json`; V.3 checks it is unchanged.
- Protected files not touched by any task: `package.json`, `.github/workflows/devdigest-review.yml`, `.devdigest/**`, `.claude/settings.json`, `CLAUDE.md`, `docs/specs/2026-12-21-get-users/spec.md`. No lock file and no migrations exist.

## Out of scope
- The start guard compares `process.argv[1]` with `new URL(import.meta.url).pathname` (`src/server.js:21`), which is percent-encoded and fails for a path with spaces or non-ASCII characters: follow-up, use `fileURLToPath(import.meta.url)` from `node:url`.
- `README.md:1-3` documents no routes: follow-up, add a short route list when the demo needs one.

## Red-flags check
- AC-1 to AC-16: each has a task and a named test (see Requirements restated by AC); AC-13 is covered at the unit level only, because the server's store is module-private and seeded; the spec's check (body `[]`) is asserted on `listUsers([])`, which is exactly what `handle()` serialises.
- Every behaviour task's `Test:` names a file and a title with its AC id; every verification task uses `Test: command:`: passed.
- Failing-test tasks come first (1.1, 1.2); single mode, so tasks run in sequence; shared file `src/server.js` is owned by one task: passed.
- Contracts first: the internal module signatures are pinned by the 1.1 tests before 2.1 and 2.2; no shared wire contract or mirror exists: passed.
- Every acceptance line is a `node --test <file>` command derived from `npm test` (`package.json:8`): passed. No typecheck or lint command exists: stated, none invented.
- No task edits a lock file, migration or protected file; no generator applies: passed.
- No task edits `spec.md`, starts the build or runs a manual review gate: passed.

## Row table
| Row of the original requirement | AC-ID | Tasks |
|---|---|---|
| GET /users returns all users as a JSON array | AC-1, AC-2, AC-3, AC-13, AC-16 | 1.1, 1.2, 2.1, 2.2 |
| sorted by name | AC-4, AC-5, AC-15 | 1.1, 2.1 |
| with an optional ?limit=N | AC-6, AC-7, AC-8, AC-9, AC-10, AC-14 | 1.1, 1.2, 2.1, 2.2 |
| existing routes unchanged | AC-11, AC-12 | 1.2, 2.2 |

## Open questions and recommendations
No open design choice arose. The one design question (where the listing logic lives) was settled by the owner: a pure `listUsers(users, limit)` in `src/users.js`, tested directly, with a thin `handle()`.

Non-blocking recommendations on the spec (suggestions only):
- AC-13's check cannot be reached through `GET /users` without making the store injectable; the plan asserts it on `listUsers([])`. If an HTTP-level check is wanted, the spec could say so and the store would need an injection seam (a design change).
- AC-2 with a user whose `name` is missing: `JSON.stringify` drops an `undefined` field, so that item would carry only `id`. The case cannot occur today (spec Edge cases); the spec could state whether such an item shows `name: ""`, `name: null` or no `name`.

## Verification tasks
- [ ] V.1 Every touched suite with its executed count
  - AC-ID: AC-1 to AC-16
  - Test: command: npm test
- [ ] V.2 Typecheck or lint per touched module, where the host has one
  - AC-ID: AC-1 to AC-16
  - Test: command: none (no typecheck or lint command in the host; reported, not invented)
- [ ] V.3 No new dependencies: the package manifest is unchanged
  - AC-ID: AC-1 to AC-16
  - Test: command: git diff --exit-code main -- package.json
- [ ] V.4 `/sdd-engineering:engineering-insights` for every touched module
  - AC-ID: AC-1 to AC-16
  - Test: command: /sdd-engineering:engineering-insights
