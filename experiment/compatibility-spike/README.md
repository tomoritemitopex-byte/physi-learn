# Compatibility spike — Go vs Node, same API contract

Synthetic, self-contained experiment. No production code, no real users, no real
secrets: the HMAC key in `contracts/fixtures.json` is fake on purpose, passwords are
demo-grade `sha256(salt + ':' + password)` over fake passphrases, and every user is
invented.

## Contract

- `GET /health` -> 200 `{"status":"ok"}`
- `GET /api/sample-lesson` -> 200 lesson JSON from a **mocked repository interface**
- `POST /api/auth/login` -> 200 + `Set-Cookie` (`HttpOnly; SameSite=Lax; Max-Age=3600`)
  | 400 malformed json | 401 invalid credentials
- `GET /api/auth/session` -> 200 `{userId}` | 401 `{"error":"unauthorized"}`
  (HMAC-SHA256 signed `userId.expiresAt.mac` cookie, expiry checked)
- `POST /api/auth/logout` -> 200 + clearing cookie (stateless demo, no revocation)
- Wrong method -> 405 + `Allow`; unknown route -> 404 `{"error":"not found"}`

## Run

```sh
cd go-server && go build -o /tmp/spike-go-server .
node harness/run.mjs go 18601 "/tmp/spike-go-server -fixtures $PWD/contracts/fixtures.json -addr 127.0.0.1:18601"
node harness/run.mjs node 18602 "node node-server/server.mjs $PWD/contracts/fixtures.json 18602"
```

The harness spawns the server, waits for /health, runs the same 20-case black-box
matrix (valid/invalid/expired/tampered sessions, malformed cookies and JSON, method
and route errors), kills the process group, and writes `results/matrix-<name>.json`.
It can forge expired/tampered tokens because the key is deliberately committed.

## Results (this branch)

- go: 20/20 · node: 20/20 — see `results/matrix-go.json`, `matrix-node.json`.
- `node-server/server.mjs` passed first try; the matrix caught two real Go
  contract-parity bugs (HMAC key used as raw string instead of hex-decoded; default
  mux 404 body not JSON). That is the spike doing its job.

Hosting research and integration matrix: `hosting/README.md`.
