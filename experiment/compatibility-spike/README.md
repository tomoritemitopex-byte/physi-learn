# Compatibility spike — Go vs Node, same API contract

Synthetic, self-contained experiment. No production code, no real users, no real
secrets: the HMAC key in `contracts/fixtures.json` is fake on purpose, passwords are
demo-grade `sha256(salt + ':' + password)` over fake passphrases, and every user is
invented.

## Contract

- `GET /health` -> 200 `{"status":"ok"}`
- `GET /api/sample-lesson` -> 200 lesson JSON from a **mocked repository interface**
- `POST /api/auth/login` -> 200 + `Set-Cookie` (`HttpOnly; SameSite=Lax; Max-Age=3600`)
  | 400 malformed json | 401 invalid credentials | 413 payload too large (>64 KiB)
- `GET /api/auth/session` -> 200 `{userId}` | 401 `{"error":"unauthorized"}`
  (HMAC-SHA256 signed `userId.expiresAt.mac` cookie; empty userId rejected; expiry
  inclusive at `expiresAt`)
- `POST /api/auth/logout` -> 200 + clearing cookie (stateless demo, no revocation)
- Wrong method -> 405 + `Allow`; unknown route -> 404 `{"error":"not found"}`

## Security boundaries — read before borrowing any of this

This is a **fake experiment, not auth**. Explicitly NOT production-safe:

- The committed HMAC key means **anyone can forge valid session tokens**. It exists
  so the harness can build expired/tampered cases deterministically. Never commit a
  real signing key.
- `sha256(salt + ':' + password)` is **not password hashing** (no KDF, no work
  factor). Production needs bcrypt/argon2/scrypt.
- The cookie has **no `Secure` flag** (deliberate: this runs on localhost over HTTP).
- **Stateless logout does not revoke** a stolen token — it only clears the cookie on
  the client. A future-dated forged token stays valid until expiry (the matrix
  asserts this honestly, case 22).

## Run (copy-paste from a clean checkout)

```sh
cd "$(git rev-parse --show-toplevel)/experiment/compatibility-spike"
(go build -C go-server -o /tmp/spike-go-server .)
node harness/run.mjs go 18601 "/tmp/spike-go-server -fixtures contracts/fixtures.json -addr 127.0.0.1:18601"
node harness/run.mjs node 18602 "node node-server/server.mjs contracts/fixtures.json 18602"
```

The harness resolves fixture/result paths from the spike root (cwd-independent),
spawns the server, **aborts if the port already answers /health** (stale-listener
guard), runs the same 27-case black-box matrix, kills the process group, and writes
`results/matrix-<name>.json` with **token values redacted**. It forges
expired/tampered tokens because the key is deliberately committed.

## Results

- go: 27/27 · node: 27/27 — see `results/matrix-go.json`, `matrix-node.json`.
- The matrix caught real contract bugs on both sides at different times (Go: raw
  string vs hex-decoded HMAC key, non-JSON 404 body; both: empty-userId acceptance,
  no body-size limit). That is the spike doing its job.

Hosting research and integration matrix: `hosting/README.md` (doc-based, no platform
was actually deployed to — unverified claims are marked there).
