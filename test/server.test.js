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
