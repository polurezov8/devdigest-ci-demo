# Verification: List users (GET /users)

## Stamp
- Spec: `docs/specs/2026-12-21-get-users/spec.md` (SPEC-2026-12-21-get-users)
- Plan: `docs/specs/2026-12-21-get-users/plan.md`
- Models: Sonnet 5.5 (claude-sonnet-5-5) for the main session, implementers, architecture reviewer and plan-verifier
- Head SHA: 1e88fe72f4c2d3def14e846acc671f0f204fda8f
- Pasted: `npm test` full-suite output (run at d4e4e0b, no code changed since), `git log 807f52a..HEAD`, the red-step evidence, the V.3 note, the V.4 note and the architecture-review result. Files from: the caller's list (src/server.js, src/users.js, test/server.test.js, test/users.test.js, INSIGHTS.md).
- Re-read this pass: every source, test and doc file listed above, plus `package.json`. The only file changed since the gate is `INSIGHTS.md`. Test and source rows were re-read anyway and match the gate.

## Matrix
Commit key: 83eceff = T1.1 red tests; b80361c = T1.2 red tests; 92c1b09 = T2.1; d4e4e0b = T2.2.

| AC-ID | Requirement | Task | Test | Commit | Evidence | Status | Notes |
|---|---|---|---|---|---|---|---|
| AC-1 | `GET /users` with no limit gives 200 and every user | 1.2, 2.2 | `test/server.test.js` > "GET /users AC-1 AC-2 AC-3 returns every user as JSON" | b80361c, d4e4e0b | `src/server.js:11-20` exact `/users` branch, 200, `listUsers([...users.values()], parsed.limit)`; `test/server.test.js:31-36` asserts status 200 and body equals SEED (length 2); pasted 24 pass 0 fail | done | |
| AC-2 | Items have exactly `id` and `name`, same values as the single-user route | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "listUsers AC-2 returns items with exactly id and name"; `test/server.test.js` AC-1 AC-2 AC-3 test | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:49` projects `{ id, name }`; `test/users.test.js:7-11` asserts an extra field is dropped and the keys are `['id','name']`; `test/server.test.js:35` deep-equals SEED | done | |
| AC-3 | Success content type is `application/json` | 1.2, 2.2 | `test/server.test.js` > "GET /users AC-1 AC-2 AC-3 ..." | b80361c, d4e4e0b | `src/server.js:18`; `test/server.test.js:34` asserts the `content-type` header | done | |
| AC-4 | Order by name ascending, case-insensitive, by code point | 1.1, 2.1 | `test/users.test.js` > "listUsers AC-4 orders bob, Alice, carol as Alice, bob, carol"; "listUsers AC-4 compares by code point, not UTF-16 code unit" | 83eceff, 92c1b09 | `src/users.js:24-33` `compareCodePoints`; `src/users.js:55` lower-cases with `toLowerCase()`; `test/users.test.js:13-36` asserts both the ASCII order and the astral-vs-BMP order | done | |
| AC-5 | Equal names tie-break by numeric id | 1.1, 2.1 | `test/users.test.js` > "listUsers AC-5 orders equal names by numeric id" | 83eceff, 92c1b09 | `src/users.js:58` `Number(a.id) - Number(b.id)`; `test/users.test.js:38-47` asserts ids 9 then 10 for "sam" and "Sam" | done | |
| AC-6 | Valid limit not above the count gives the first N (`01` is valid) | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "listUsers AC-6 caps to the first N", "parseLimit AC-6 accepts plain digits with leading zeros"; `test/server.test.js` > "GET /users AC-6 limit=1 and limit=01 return Ada only" | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:14-15, 60`; `test/server.test.js:38-44` asserts 200 and `[Ada]` for `1` and `01`; `test/users.test.js:57-65, 93-102` | done | |
| AC-7 | Valid limit above the count gives all users (including 99999999999999999999) | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "listUsers AC-7 ..."; `test/server.test.js` > "GET /users AC-7 limit 3, 100 and 99999999999999999999 ..." | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:60` `slice(0, limit)`; `test/server.test.js:46-52` asserts both users for each value; `test/users.test.js:67-75` | done | |
| AC-8 | Invalid limit gives 400 `{ error: "invalid limit" }` | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "parseLimit AC-8 rejects ..."; `test/server.test.js` > "GET /users AC-8 AC-10 rejects invalid limits with 400 JSON" | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:14` rejects non-`/^\d+$/` and all-zero values; `src/server.js:13-16`; `test/server.test.js:54-61` covers `0, 00, -1, 1.5, 1e2, %2B3, %203, abc` and empty, asserting status and body | done | |
| AC-9 | Repeated limit gives 400 with the same body | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "parseLimit AC-9 rejects a repeated limit"; `test/server.test.js` > "GET /users AC-9 rejects a repeated limit" | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:12`; `src/server.js:12` uses `getAll`; `test/server.test.js:63-67` asserts 400 and body | done | |
| AC-10 | The 400 is `application/json` | 1.2, 2.2 | `test/server.test.js` > "GET /users AC-8 AC-10 ..." | b80361c, d4e4e0b | `src/server.js:14`; `test/server.test.js:58` asserts the header on every invalid value | done | |
| AC-11 | `GET /users/:id` unchanged (200 for a known id, 404 `{error:"not found"}` for an unknown id) | 1.2, 2.2 | `test/server.test.js` > "AC-11 keeps GET /users/:id" | b80361c, d4e4e0b | `src/server.js:22-28` unchanged branch; `test/server.test.js:84-91` | done | The test passed before the change by design (plan 1.2 Risk). |
| AC-12 | `/nope` and `/users/` return 404 | 1.2, 2.2 | `test/server.test.js` > "AC-12 returns 404 for /nope and /users/" | b80361c, d4e4e0b | `src/server.js:11` exact equality; `src/server.js:22` regex needs digits; `test/server.test.js:93-96` | done | The test passed before the change by design (plan 1.2 Risk). |
| AC-13 | An empty store gives 200 and `[]`, with or without a limit | 1.1, 2.1 | `test/users.test.js` > "listUsers AC-13 returns [] for an empty store" | 83eceff, 92c1b09 | `test/users.test.js:77-80` asserts `[]` with and without a limit; `src/server.js:19` serialises the `listUsers` result with status 200 | done | The assertion is at unit level only. The server store is module-private, so there is no HTTP-level empty-store test. This is the plan's accepted decision (plan Red-flags check and Open questions). |
| AC-14 | Unknown query parameters are ignored | 1.2, 2.2 | `test/server.test.js` > "GET /users AC-14 ignores unknown query parameters" | b80361c, d4e4e0b | `src/server.js:12` reads only `limit`; `test/server.test.js:69-74` | done | |
| AC-15 | Missing or empty names sort last, by numeric id | 1.1, 2.1 | `test/users.test.js` > "listUsers AC-15 places missing and empty names last by numeric id" | 83eceff, 92c1b09 | `src/users.js:39, 53, 58`; `test/users.test.js:49-55` asserts order 2, 1, 3 | done | |
| AC-16 | A GET leaves the store unchanged | 1.1, 1.2, 2.1, 2.2 | `test/users.test.js` > "listUsers AC-16 does not mutate its input"; `test/server.test.js` > "GET /users AC-16 leaves the store unchanged" | 83eceff, b80361c, 92c1b09, d4e4e0b | `src/users.js:48-49` maps into a new array before the sort; `test/users.test.js:82-91` uses frozen input; `test/server.test.js:76-82` | done | |

## By task
| Task | AC-ID | Evidence | Status |
|---|---|---|---|
| 1.1 | AC-2, 4, 5, 6, 7, 8, 9, 13, 15, 16 | `test/users.test.js` holds all 12 planned titles. Commit 83eceff. Pasted red evidence: before 2.1 it failed with ERR_MODULE_NOT_FOUND. Pasted full suite: 12 tests in this file pass. | done |
| 1.2 | AC-1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 14, 16 | `test/server.test.js:28-96` holds the planned titles. The three original tests at lines 13-26 are kept. Commit b80361c. Pasted red evidence: 5 pass 7 fail before 2.2, the 7 failing being the GET /users tests. The AC-11 and AC-12 tests passing early is expected. | done |
| 2.1 | AC-2, 4, 5, 6, 7, 8, 9, 13, 15, 16 | `src/users.js:10-61` exports `parseLimit` and `listUsers`, has no imports and no I/O, and uses `toLowerCase`, not the locale variant. Commit 92c1b09. Pasted suite: 24 pass 0 fail. | done |
| 2.2 | AC-1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 14, 16 | `src/server.js:2, 11-21` matches `/users` by exact equality before the `:id` branch. The `:id` branch, the fallback 404 and the start guard are unchanged. Commit d4e4e0b. Pasted suite: 24 pass 0 fail. | done |
| V.1 | AC-1 to AC-16 | Pasted `npm test`: tests 24, pass 24, fail 0, cancelled 0, skipped 0, todo 0. The 12 + 12 split matches the 12 tests I counted in `test/users.test.js:7-112` and the 12 in `test/server.test.js` (3 original plus 9 new). The caller states no code changed after d4e4e0b and the log shows only the INSIGHTS.md commit after it. | done |
| V.2 | AC-1 to AC-16 | The plan's own `Test: command: none`. No typecheck or lint exists in the host, so there was nothing to run. | done (not applicable, as planned) |
| V.3 | AC-1 to AC-16 | `package.json:1-10` has no `dependencies` or `devDependencies`. The pasted `git diff --stat 807f52a..HEAD -- package.json` is empty, so the file is unchanged since the plan. The literal plan command `git diff --exit-code main -- package.json` exits 1 because the earlier commit 2e6e5c0 added the `test` script. | done |
| V.4 | AC-1 to AC-16 | The pasted note says `/sdd-engineering:engineering-insights` ran and wrote INSIGHTS.md, committed alone as 1e88fe7. I read `INSIGHTS.md:1-13`: 3 entries, with citations that resolve. `src/users.js:24` is `compareCodePoints`. `test/users.test.js:31` is in the code-point test at lines 25-36. `test/server.test.js:55` is the `%2B3` list. `src/server.js:33` is the start guard. | done |

Plan defect: the V.3 command in `plan.md` (`git diff --exit-code main -- package.json`) cannot pass on this branch, because the manifest legitimately differs from main by the `test` script. It should compare against the plan's base commit, or inspect only the dependency sections. This is a plan defect, not an implementation defect.

## Implicit requirements
| Check | Finding | Evidence | Impact |
|---|---|---|---|
| Error handling | The 400 uses the existing `{ error: '<message>' }` shape. The only unknown measure is `limit`, and it is `undefined` for absent, never a fake `0`. `0` is rejected. | `src/server.js:13-16`; `src/users.js:11, 14` | none |
| Auth and tenancy | No host rule found. The new entry point adds no bypass: the API has no auth today and the spec states none. | `spec.md` Non-functional requirements (Security) | note |
| Idempotency | A GET only reads. `listUsers` builds a new array and does not mutate its input (frozen-input test). | `src/users.js:48-49`; `test/users.test.js:82-91` | none |
| Test coverage | Every AC links to a test through its task. The red step came first: the log shows 83eceff and b80361c before 92c1b09 and d4e4e0b, and the pasted red output matches. | pasted `git log`; pasted red evidence | none |
| Type escapes | The code is JavaScript, so TypeScript escapes do not apply. A Grep for `as any`, `@ts-`, `as unknown` and `!` assertions was not needed. The code has no casts. | `src/users.js`, `src/server.js` | none |
| Contract mirror | The host names no mirrored contract. | `plan.md` > Affected modules and contracts | none |
| Type-driven design (applied to the seams touched) | Rule 3 (parse at the boundary): `req.url` is parsed once in `handle()` and `limit` once in `parseLimit`, with no re-checks downstream. Rule 4 (one case per state): `parseLimit` returns a tagged `{ok}` union. Rule 8 (null against zero): `undefined` for absent and `0` rejected. Rule 9 (read-only): the JSDoc parameters are `readonly` and the input is not mutated. Rule 11 (names): no role-name types. | `src/users.js:5-16, 41-47` | none |
| JSDoc looseness (carried from the gate) | The `listUsers` return type is `{ id, name?: string }[]`, while the plan says `Array<{ id, name }>`. It is cosmetic in a JavaScript module with no type checker. | `src/users.js:45` | minor |
| AC-13 coverage level | The empty-store case is asserted only on `listUsers([])`, not through `handle()`. The plan records this decision and flags it as a non-blocking spec recommendation. | `plan.md` > Open questions and recommendations | note |
| Missing-name serialisation | An item with no `name` serialises without the field, because `JSON.stringify` drops `undefined`. This conflicts with the spec's "exactly `id` and `name`" wording. The spec says the case cannot occur today, and the plan raised it. | `src/users.js:49`; `plan.md` recommendations | note |

## Verdict
N of M explicit requirements verified: 16 of 16 ACs, and 4 of 4 tasks plus V.1 to V.4.
- Missing: none
- Partial: none
- Cannot-verify: none
Gate: pass

## To settle cannot-verify
- None. V.3 and V.4 were `cannot-verify` at the gate. They are now settled by the pasted notes plus my reads of `package.json` and `INSIGHTS.md`.

## Not found / gaps
- I cannot run commands. The test counts (24 pass, 0 skipped), the red-step outputs, the V.3 `git diff --stat` result and the exit status of the plan's V.3 command come from the caller's pasted output. I did not check them independently. My own count of 12 tests in each file agrees with the paste.
- The plan's V.3 command (`git diff --exit-code main -- package.json`) fails on this branch because of commit 2e6e5c0. That commit is not in the pasted log range and I did not see it, so this is the caller's statement. I judged V.3 on the empty `git diff --stat 807f52a..HEAD -- package.json` and on `package.json` itself, which has no dependency sections. I cannot show the file's state before 2e6e5c0.
- No lint or typecheck exists in the host, and none was run or invented.
- No host rules were found for auth or tenancy, error envelopes or mirrored contracts beyond `CLAUDE.md` > Conventions, which the plan quotes. I did not Read that `CLAUDE.md` myself in this pass. The plan quotes it, and the rows above rest on the spec, the plan and the code.
- AC-13 is verified at unit level only, and the missing-name item shape is not pinned at the HTTP level. Both are accepted plan decisions, recorded as notes above.
- The architecture-review result (PASS, 1 info: verification.md not yet written) is taken from the caller. Saving this report as `verification.md` settles that info item.
