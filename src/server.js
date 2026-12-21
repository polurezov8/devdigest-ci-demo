import http from 'node:http'

const users = new Map([
  ['1', { id: '1', name: 'Ada' }],
  ['2', { id: '2', name: 'Linus' }],
])

export function handle(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const match = url.pathname.match(/^\/users\/(\d+)$/)
  if (match) {
    const user = users.get(match[1])
    res.writeHead(user ? 200 : 404, { 'content-type': 'application/json' })
    res.end(JSON.stringify(user ?? { error: 'not found' }))
    return
  }
  res.writeHead(404)
  res.end()
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  http.createServer(handle).listen(3000)
}
