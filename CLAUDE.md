# devdigest-ci-demo

A tiny Node.js users API used as a demo project.

## Commands
- Run the tests: `npm test` (Node's built-in test runner, no dependencies).
- Start the server: `npm start` (listens on port 3000).

## Conventions
- ES modules only (`"type": "module"`), no build step, no runtime dependencies.
- Plain functions that take the request and response objects, exported for tests.
- Every behaviour change comes with a test in `test/`.
- Docs and comments are in English.
