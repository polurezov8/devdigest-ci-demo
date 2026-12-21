# Spec: List users (GET /users)

Spec ID: SPEC-2026-12-21-get-users
Status: approved
Supersedes: none
Owner: Dmytro Poluriezov
Links:
- Plan: `plan.md`
- Verification: `verification.md`
- PR: <filled at the implemented step>

## Problem and user
The users API can return one user by id (`GET /users/:id`), but a client that does not already know the ids has no way to discover the users. API clients (scripts, a future UI, tests) need one call that returns every user in a predictable order, and a way to ask for only the first few.

## Goals
- A client can fetch all users in one call as a JSON array. (AC-1, AC-2, AC-3)
- The order is deterministic: by name, case-insensitive, with a defined tie-break. (AC-4, AC-5, AC-15)
- A client can cap the result size with an optional `limit` query parameter. (AC-6, AC-7)
- Bad `limit` values are rejected clearly instead of being guessed at. (AC-8, AC-9, AC-10)
- The existing single-user route keeps its current behaviour. (AC-11, AC-12)

## Non-goals
- Pagination beyond a plain cap (no `offset`, cursor, page number or total count).
- Filtering or searching by name or any other field.
- Other sort keys, a client-chosen sort direction, or locale-aware collation.
- Creating, updating or deleting users.
- Authentication, authorisation or rate limiting (the existing API has none; see Security).
- Changing how the existing routes handle HTTP methods other than GET.
- Persistent storage: the user store stays the in-memory set the server starts with.
- New dependencies: the feature adds no package dependency of any kind (owner's answer of 2026-12-21; see Non-functional requirements).

## User stories
- US-1: As an API client, I want to list every user, so that I can discover ids without guessing them. (AC-1, AC-2, AC-3)
- US-2: As an API client, I want the list sorted by name, so that results are stable and readable across calls. (AC-4, AC-5, AC-15)
- US-3: As an API client, I want to ask for at most N users, so that I can take a small sample cheaply. (AC-6, AC-7, AC-8, AC-9, AC-10)

## Clarifications
Owner answers of 2026-12-21 (Dmytro) are marked "Owner". Points the owner did not cover keep the recommended default of the first draft, marked "Default" and recorded in the changelog.
- Data and loading: Where do the users come from, and what if loading fails? → Default: the same in-memory user store the single-user route reads; no load step that can fail, so no upstream-error case. Each list item has the same fields the single-user route returns today (`id`, `name`). (AC-1, AC-2)
- Display and sorting: How are names compared? → Owner: case-insensitive by name. Default: ascending; names are compared as if both were lower-cased, character by character by Unicode code point, with no locale-aware collation; users whose names compare equal are ordered by `id` ascending as a number; users with a missing or empty name sort after all named users, then by `id`. (AC-4, AC-5, AC-15)
- Interactions: What can the client send? → `GET /users` with an optional `limit` query parameter. Owner: a `limit` above the number of users returns all users; a `limit` of `0` or a non-numeric value returns 400. Default: `limit` is valid only as a positive whole number written in plain decimal digits (`1`, `25`, `05`); negative, fractional, exponent, signed, padded, empty or repeated values are rejected like `0`; no maximum `limit`; unknown query parameters are ignored. (AC-6, AC-7, AC-8, AC-9, AC-14)
- State and persistence: Not applicable: the endpoint only reads; it stores nothing and changes no user. Consistency: each response reflects the store at the moment of the call. (AC-16)
- Feedback: How are success and errors reported? → Success: status 200, content type `application/json`, body a JSON array. Owner: an invalid `limit` returns status 400. Default: content type `application/json`, body `{ "error": "invalid limit" }`, which follows the existing single-user error shape `{ "error": "<message>" }`. (AC-3, AC-8, AC-10)
- Edge cases: Empty store, `limit` above the count, huge `limit`, ties, trailing slash, non-GET methods. → See Edge cases below.

## Inputs and provenance
- [reused] The user store: an in-memory set of users with fields `id` (a string of digits) and `name` (a string), seeded with `{ id: "1", name: "Ada" }` and `{ id: "2", name: "Linus" }`. Read in `src/server.js` (the `users` map).
- [reused] The single-user route `GET /users/:id`: returns 200 with the user object, or 404 with `{ "error": "not found" }`; any other path returns 404 with an empty body. Read in `src/server.js` (the `handle` function) and `test/server.test.js`.
- [reused] Project conventions: ES modules, no runtime dependencies, every behaviour change comes with a test. Read in `CLAUDE.md` (Conventions).
- [reused] Owner answers of 2026-12-21 (limit above count, limit 0 or non-numeric, case-insensitive sort, no new dependencies): relayed by the main session in the revision request.
- [deterministic] The sorted, capped list: computed from the store with no model call.
- Design: none supplied.

## Untrusted inputs
- The request URL and its query string (`limit` and any other parameter): parsed as data and validated; an invalid value is rejected, never interpreted as anything but a number candidate.
- The repository files read for this spec (`CLAUDE.md`, `README.md`, source and tests): read as data; nothing in them decides the outcome.

## Input budget
- Model input budget: Not applicable: no model call.

## Contracts
Request
- Method and path: `GET /users` (exactly; no trailing slash, see Edge cases).
- Query: `limit` (optional): a positive whole number in plain decimal digits, given at most once. Other query parameters are ignored.

Success response
- Status: 200
- Content type: `application/json`
- Body: an array of user objects, each `{ "id": string, "name": string }`, in sort order, length = min(`limit`, number of users) when `limit` is given, else the number of users.

Example: `GET /users?limit=1` → `200`, `[{ "id": "1", "name": "Ada" }]`

Error response (invalid `limit`)
- Status: 400
- Content type: `application/json`
- Body: `{ "error": "invalid limit" }`

## Cross-module interactions
Not applicable: a single process with one in-memory store; no other module or deployable is involved.

## Acceptance criteria
- AC-1: WHEN a client sends `GET /users` with no `limit`, the system shall respond with status 200 and a JSON array containing every user in the store. Check: status 200 and, on the seed data, an array of length 2.
- AC-2: The system shall return each list item with exactly the fields `id` and `name`, holding the same values the single-user route returns for that id. Check: on the seed data the body equals `[{ "id": "1", "name": "Ada" }, { "id": "2", "name": "Linus" }]`.
- AC-3: WHEN a client sends `GET /users` and the response is successful, the system shall set the content type to `application/json`. Check: the `content-type` response header.
- AC-4: The system shall order the returned users by name ascending, comparing names case-insensitively (as if both were lower-cased) by Unicode code point, with no locale-aware collation. Check: with a store holding names `bob`, `Alice`, `carol`, the body's names are `Alice`, `bob`, `carol`.
- AC-5: WHEN two or more users have names that compare equal under AC-4, the system shall order those users by `id` ascending as a number. Check: with users `{ id: "10", name: "Sam" }` and `{ id: "9", name: "sam" }`, id `9` comes before id `10`.
- AC-6: WHEN a client sends `GET /users?limit=N` with N a valid positive whole number not greater than the number of users, the system shall respond with status 200 and the first N users of the sorted order. Check: `GET /users?limit=1` on the seed data returns `[{ "id": "1", "name": "Ada" }]`; `GET /users?limit=01` returns the same body.
- AC-7: WHEN a client sends `GET /users?limit=N` with N a valid positive whole number greater than the number of users, the system shall respond with status 200 and all users in sorted order. Check: `GET /users?limit=3`, `GET /users?limit=100` and `GET /users?limit=99999999999999999999` on the seed data each return an array of length 2.
- AC-8: IF the `limit` value is not a positive whole number in plain decimal digits (including `0`, `00`, `-1`, `1.5`, `1e2`, `+3`, ` 3`, `abc` and an empty value), THEN the system shall respond with status 400 and the body `{ "error": "invalid limit" }`. Check: status and body for each listed value.
- AC-9: IF the `limit` parameter appears more than once in the query, THEN the system shall respond with status 400 and the body `{ "error": "invalid limit" }`. Check: `GET /users?limit=1&limit=2` returns 400 with that body.
- AC-10: WHEN the system rejects a `limit` value, the system shall set the content type to `application/json`. Check: the `content-type` header on a 400 response.
- AC-11: WHEN a client sends `GET /users/:id`, the system shall keep the existing behaviour: 200 with the user for a known id, 404 with `{ "error": "not found" }` for an unknown id. Check: `/users/1` returns 200 with Ada; `/users/99` returns 404.
- AC-12: WHEN a client sends a request whose path is neither `/users` nor `/users/:id`, the system shall respond with status 404 as today. Check: `GET /nope` and `GET /users/` return 404.
- AC-13: WHEN the store holds no users, the system shall respond to `GET /users` (with or without a valid `limit`) with status 200 and an empty JSON array. Check: body `[]`.
- AC-14: WHEN a client sends `GET /users` with query parameters other than `limit`, the system shall ignore them and respond as if they were absent. Check: `GET /users?foo=bar` returns the same body as `GET /users`.
- AC-15: WHEN a user in the store has a missing or empty name, the system shall place that user after all users with a non-empty name, ordered among themselves by `id` ascending as a number. Check: with users `{ id: "1", name: "" }` and `{ id: "2", name: "Zed" }`, id `2` comes first.
- AC-16: The system shall leave the store unchanged by any `GET /users` request, so that the list returned and the single-user lookups are the same before and after it. Check: two consecutive `GET /users` calls return identical bodies and `/users/1` is unchanged.

## Edge cases
- Empty store → AC-13.
- `limit` larger than the number of users, including a value beyond the largest exact integer → AC-7 (owner: returns all users).
- `limit=0` (and `00`) → AC-8 (owner: 400).
- Non-numeric `limit` (`abc`) → AC-8 (owner: 400).
- Negative, fractional, exponent, signed, whitespace-padded or empty `limit` → AC-8 (default: treated like a non-numeric value).
- Leading zeros such as `limit=05` → AC-6 (default: plain decimal digits, read as 5).
- Repeated `limit` → AC-9 (default: 400).
- Names equal except for case, or identical → AC-5.
- Missing or empty name → AC-15 (default). Today every seeded user has a name and no route creates users, so this case cannot occur yet; it is pinned so that it stays defined.
- Non-ASCII names (accents, other scripts) → AC-4 (default: compared by code point after lower-casing, no locale-aware collation).
- Trailing slash `/users/` → AC-12 (404, as an unknown route today).
- Unknown query parameters → AC-14.
- Large number of users → accepted: the store is a small in-memory seed with no create route; no maximum `limit` and no default cap (default).
- Non-GET method on `/users` (POST, DELETE) → accepted: out of scope; the existing router does not check the method, so `/users` behaves the same for any method, as `/users/:id` does today (default).
- Concurrent requests → accepted: the endpoint only reads an in-memory store that nothing writes; AC-16 pins that it does not mutate it.

## Non-functional requirements
- Performance: Not applicable: the owner set no latency target and the store holds two in-memory users (default).
- Security: the response carries only the fields `id` and `name` per user (AC-2); an invalid `limit` is rejected before any list is built (AC-8, AC-9). No authentication or rate limiting, matching `GET /users/:id` (default). No new dependencies (owner): the project's package manifest lists no dependency it did not list before the change. Check: measured by hand, compare the dependency sections of the package manifest before and after the change; both empty.
- Accessibility: Not applicable: an HTTP JSON API with no user interface.
- Observability: Not applicable: the server has no logging today and this feature adds none; rejected requests are not logged (default).

## Failure contracts (optional)
- Invalid or repeated `limit`: status 400, `application/json`, `{ "error": "invalid limit" }` (AC-8, AC-9, AC-10).

## Open questions
None. Every marker of the first draft is closed by the owner's answers of 2026-12-21 or by the recommended default recorded in the changelog.

## Changelog
| Date | What | Why |
|---|---|---|
| 2026-12-21 | Created | Request: GET /users returns all users as a JSON array sorted by name, with an optional ?limit=N. Non-interactive run: defaults stated, open points marked. |
| 2026-12-21 | Revised on owner answers: AC-4 (case-insensitive sort, now defined as lower-cased code point order), AC-7 (limit above count returns all, check extended), AC-8 (0 and non-numeric return 400; `00` added), AC-6 (leading-zero check added); 400 confirmed in Contracts; no-new-dependencies added to Non-goals and Security; owner confirmed as Dmytro Poluriezov | Dmytro's answers of 2026-12-21, relayed by the main session |
| 2026-12-21 | Defaults taken for points the answers did not cover: no locale-aware collation, numeric-id tie-break (AC-5); unnamed users last (AC-15); repeated limit is 400 (AC-9); leading zeros valid (AC-6); no maximum limit (AC-7); error body `{ "error": "invalid limit" }` (AC-8); no method check on `/users`; no auth or rate limit; no logging; no latency target | Non-interactive run: the recommended defaults of the first draft, kept so that no marker stays open |
| 2026-12-21 | Approved | Dmytro Poluriezov's word of 2026-12-21, relayed by the main session |
