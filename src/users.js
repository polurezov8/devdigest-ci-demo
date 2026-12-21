// Pure listing logic for GET /users: validate the raw `limit` query values and
// build the sorted, capped list of { id, name }. Must not do I/O, read the
// request, or mutate its input.

/**
 * Validate the raw `limit` query values.
 * @param {readonly string[]} values every `limit` value from the query string
 * @returns {{ ok: true, limit: number | undefined } | { ok: false }}
 */
export function parseLimit(values) {
  if (values.length === 0) return { ok: true, limit: undefined }
  if (values.length > 1) return { ok: false }
  const raw = values[0]
  if (!/^\d+$/.test(raw) || /^0+$/.test(raw)) return { ok: false }
  return { ok: true, limit: Number(raw) }
}

/**
 * Compare two strings by Unicode code point (not UTF-16 code unit).
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareCodePoints(a, b) {
  const x = Array.from(a)
  const y = Array.from(b)
  const n = Math.min(x.length, y.length)
  for (let i = 0; i < n; i++) {
    const d = x[i].codePointAt(0) - y[i].codePointAt(0)
    if (d !== 0) return d
  }
  return x.length - y.length
}

/**
 * @param {{ id: string, name?: string }} u
 * @returns {boolean}
 */
const hasName = (u) => typeof u.name === 'string' && u.name !== ''

/**
 * Project, sort and cap users. Never mutates `users`.
 * @param {readonly { id: string, name?: string }[]} users
 * @param {number | undefined} limit
 * @returns {{ id: string, name?: string }[]}
 */
export function listUsers(users, limit) {
  const sorted = users
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => {
      const an = hasName(a)
      const bn = hasName(b)
      if (an !== bn) return an ? -1 : 1
      if (an) {
        const c = compareCodePoints(a.name.toLowerCase(), b.name.toLowerCase())
        if (c !== 0) return c
      }
      return Number(a.id) - Number(b.id)
    })
  return limit === undefined ? sorted : sorted.slice(0, limit)
}
