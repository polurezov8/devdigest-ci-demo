import test from 'node:test'
import assert from 'node:assert/strict'
import { listUsers, parseLimit } from '../src/users.js'

const ids = (list) => list.map((u) => u.id)

test('listUsers AC-2 returns items with exactly id and name', () => {
  const out = listUsers([{ id: '1', name: 'Ada', email: 'ada@example.com' }], undefined)
  assert.deepEqual(out, [{ id: '1', name: 'Ada' }])
  assert.deepEqual(Object.keys(out[0]).sort(), ['id', 'name'])
})

test('listUsers AC-4 orders bob, Alice, carol as Alice, bob, carol', () => {
  const out = listUsers(
    [
      { id: '1', name: 'bob' },
      { id: '2', name: 'Alice' },
      { id: '3', name: 'carol' },
    ],
    undefined,
  )
  assert.deepEqual(out.map((u) => u.name), ['Alice', 'bob', 'carol'])
})

test('listUsers AC-4 compares by code point, not UTF-16 code unit', () => {
  // U+FF5E is one UTF-16 unit (0xFF5E); U+1F600 is a surrogate pair (0xD83D 0xDE00).
  // By code unit the emoji sorts first; by code point U+FF5E sorts first.
  const out = listUsers(
    [
      { id: '1', name: '\u{1F600}' },
      { id: '2', name: '\uFF5E' },
    ],
    undefined,
  )
  assert.deepEqual(ids(out), ['2', '1'])
})

test('listUsers AC-5 orders equal names by numeric id', () => {
  const out = listUsers(
    [
      { id: '10', name: 'Sam' },
      { id: '9', name: 'sam' },
    ],
    undefined,
  )
  assert.deepEqual(ids(out), ['9', '10'])
})

test('listUsers AC-15 places missing and empty names last by numeric id', () => {
  const out = listUsers(
    [{ id: '1', name: '' }, { id: '2', name: 'Zed' }, { id: '3' }],
    undefined,
  )
  assert.deepEqual(ids(out), ['2', '1', '3'])
})

test('listUsers AC-6 caps to the first N', () => {
  const users = [
    { id: '1', name: 'Ada' },
    { id: '2', name: 'Linus' },
    { id: '3', name: 'Zed' },
  ]
  assert.deepEqual(listUsers(users, 1), [{ id: '1', name: 'Ada' }])
  assert.deepEqual(ids(listUsers(users, 2)), ['1', '2'])
})

test('listUsers AC-7 returns all when limit exceeds the count', () => {
  const users = [
    { id: '1', name: 'Ada' },
    { id: '2', name: 'Linus' },
  ]
  for (const limit of [3, 100, Number('99999999999999999999')]) {
    assert.deepEqual(ids(listUsers(users, limit)), ['1', '2'])
  }
})

test('listUsers AC-13 returns [] for an empty store', () => {
  assert.deepEqual(listUsers([], undefined), [])
  assert.deepEqual(listUsers([], 5), [])
})

test('listUsers AC-16 does not mutate its input', () => {
  const input = Object.freeze([
    Object.freeze({ id: '2', name: 'bob' }),
    Object.freeze({ id: '1', name: 'Alice' }),
  ])
  const out = listUsers(input, undefined)
  assert.deepEqual(ids(input), ['2', '1'])
  assert.notEqual(out, input)
  assert.deepEqual(ids(out), ['1', '2'])
})

test('parseLimit AC-6 accepts plain digits with leading zeros', () => {
  const none = parseLimit([])
  assert.equal(none.ok, true)
  assert.equal(none.limit, undefined)
  for (const [raw, expected] of [['1', 1], ['01', 1], ['05', 5]]) {
    const res = parseLimit([raw])
    assert.equal(res.ok, true, raw)
    assert.equal(res.limit, expected, raw)
  }
})

test('parseLimit AC-8 rejects 0, 00, -1, 1.5, 1e2, +3, space-padded, abc and empty', () => {
  for (const raw of ['0', '00', '-1', '1.5', '1e2', '+3', ' 3', 'abc', '']) {
    assert.deepEqual(parseLimit([raw]), { ok: false }, JSON.stringify(raw))
  }
})

test('parseLimit AC-9 rejects a repeated limit', () => {
  assert.deepEqual(parseLimit(['1', '2']), { ok: false })
})
