# Hosting research — where can each spike stack run?

Research from official docs only (citations inline). Question: can the Go and Node
implementations of the same API contract be hosted where PHYSI Learn already runs
(Vercel) and what changes for the database connection (Neon)?

## Vercel

- **Node.js runtime**: first-class. "The Node.js runtime offers access to all
  Node.js APIs" and functions are created per source file in `api/`.
  https://vercel.com/docs/functions/runtimes/node-js
  Caveat: server.mjs is a long-lived `http.createServer` process — Vercel functions
  are request-driven; the handler logic (routing, HMAC, cookie) ports directly, the
  `listen()` call does not.
- **Go runtime**: supported. "Each file that exports an `http.HandlerFunc` becomes a
  separate Vercel Function" — our main.go is `net/http`-shaped already, so the
  handler logic ports; the `ListenAndServe` call is replaced by the platform.
  https://vercel.com/docs/functions/runtimes/go

## Cloudflare Workers

- Workers are V8 isolates, not processes: neither an `http.createServer` (Node) nor
  a `ListenAndServe` (Go, no sockets) runs as-is. Code must be refactored to the
  fetch-handler model on both stacks — equal refactoring cost.
- Outbound TCP exists (`connect()`) but the docs steer Postgres access to Hyperdrive
  or HTTP drivers: "Connecting to a PostgreSQL database? You should use Hyperdrive".
  https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/

## Neon (database connectivity — the deciding constraint)

- Neon's decision guide: "TCP with pg or postgres.js suits long-lived servers.
  @neondatabase/serverless over HTTP or WebSocket suits Cloudflare Workers, Netlify,
  and Deno Deploy." https://neon.com/docs/connect/choose-connection
- The serverless driver is JavaScript/TypeScript only ("queries Neon over HTTP or
  WebSockets instead of TCP"). https://neon.com/docs/serverless/serverless-driver
  There is no equivalent HTTP-transport driver for Go; a Go function talks to Neon
  over plain TCP (lib/pq, pgx), which works on Vercel functions but has no pooling
  story outside Vercel Fluid keeping instances warm (same choose-connection page).

## Integration matrix (contract as implemented in this spike)

| Concern                  | Node on Vercel        | Go on Vercel          | Either on CF Workers |
|--------------------------|-----------------------|-----------------------|----------------------|
| Handler logic ports      | yes (direct)          | yes (direct)          | refactor to fetch handler |
| Long-lived listener      | drop `listen()`       | drop `ListenAndServe` | N/A (no sockets)     |
| Neon access              | TCP or HTTP driver    | TCP only              | HTTP driver (JS only) |
| Cookie/HMAC/crypto       | node:crypto           | stdlib crypto/hmac    | WebCrypto both       |
| Existing physi-learn CI  | node toolchain reuse  | adds Go toolchain     | adds wrangler toolchain |

## Recommendation (no stack winner)

- If PHYSI Learn stays on Vercel + Neon: **both** stacks satisfy the API contract in
  this spike with handler-level ports; the difference is operational, not
  correctness: Node can additionally use the Neon HTTP driver, Go uses TCP.
- Cloudflare Workers is a larger refactor for both and only frees the DB constraint
  for the JavaScript side.
- Confidence: **medium-high** on the Vercel/Neon statements (official docs, stable
  for years); **medium** on exact Worker-refactoring effort (docs describe the model,
  not the migration cost).
