import test from 'node:test'
import assert from 'node:assert/strict'
import { handle } from '../src/server.js'

function call(url) {
  const res = { status: 0, headers: {}, body: '' }
  res.writeHead = (status, headers = {}) => { res.status = status; res.headers = headers }
  res.end = (body = '') => { res.body = body }
  handle({ url }, res)
  return res
}

test('returns a known user', () => {
  const res = call('/users/1')
  assert.equal(res.status, 200)
  assert.deepEqual(JSON.parse(res.body), { id: '1', name: 'Ada' })
})

test('returns 404 for an unknown user', () => {
  const res = call('/users/99')
  assert.equal(res.status, 404)
})

test('returns 404 for an unknown route', () => {
  assert.equal(call('/nope').status, 404)
})

const SEED = [{ id: '1', name: 'Ada' }, { id: '2', name: 'Linus' }]
const INVALID = { error: 'invalid limit' }

test('GET /users AC-1 AC-2 AC-3 returns every user as JSON', () => {
  const res = call('/users')
  assert.equal(res.status, 200)
  assert.equal(res.headers['content-type'], 'application/json')
  assert.deepEqual(JSON.parse(res.body), SEED)
})

test('GET /users AC-6 limit=1 and limit=01 return Ada only', () => {
  for (const q of ['1', '01']) {
    const res = call(`/users?limit=${q}`)
    assert.equal(res.status, 200, q)
    assert.deepEqual(JSON.parse(res.body), [SEED[0]], q)
  }
})

test('GET /users AC-7 limit 3, 100 and 99999999999999999999 return both users', () => {
  for (const q of ['3', '100', '99999999999999999999']) {
    const res = call(`/users?limit=${q}`)
    assert.equal(res.status, 200, q)
    assert.deepEqual(JSON.parse(res.body), SEED, q)
  }
})

test('GET /users AC-8 AC-10 rejects invalid limits with 400 JSON', () => {
  for (const q of ['0', '00', '-1', '1.5', '1e2', '%2B3', '%203', 'abc', '']) {
    const res = call(`/users?limit=${q}`)
    assert.equal(res.status, 400, q)
    assert.equal(res.headers['content-type'], 'application/json', q)
    assert.deepEqual(JSON.parse(res.body), INVALID, q)
  }
})

test('GET /users AC-9 rejects a repeated limit', () => {
  const res = call('/users?limit=1&limit=2')
  assert.equal(res.status, 400)
  assert.deepEqual(JSON.parse(res.body), INVALID)
})

test('GET /users AC-14 ignores unknown query parameters', () => {
  const plain = call('/users')
  const res = call('/users?foo=bar')
  assert.equal(res.status, 200)
  assert.deepEqual(JSON.parse(res.body), JSON.parse(plain.body))
})

test('GET /users AC-16 leaves the store unchanged', () => {
  const first = call('/users')
  const second = call('/users')
  assert.equal(first.status, 200)
  assert.equal(first.body, second.body)
  assert.deepEqual(JSON.parse(call('/users/1').body), { id: '1', name: 'Ada' })
})

test('AC-11 keeps GET /users/:id', () => {
  const ok = call('/users/1')
  assert.equal(ok.status, 200)
  assert.deepEqual(JSON.parse(ok.body), { id: '1', name: 'Ada' })
  const missing = call('/users/99')
  assert.equal(missing.status, 404)
  assert.deepEqual(JSON.parse(missing.body), { error: 'not found' })
})

test('AC-12 returns 404 for /nope and /users/', () => {
  assert.equal(call('/nope').status, 404)
  assert.equal(call('/users/').status, 404)
})
