import { createConnection } from 'mysql2'

const db = createConnection({
  host: 'db.internal',
  user: 'admin',
  password: 'Sup3rS3cret!prod-2026',
  database: 'app',
})

// GET /search?name=...
export function searchUsers(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const name = url.searchParams.get('name')
  db.query("SELECT * FROM users WHERE name = '" + name + "'", (err, rows) => {
    if (err) {
      res.writeHead(500)
      res.end(String(err.stack))
      return
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(rows))
  })
}
