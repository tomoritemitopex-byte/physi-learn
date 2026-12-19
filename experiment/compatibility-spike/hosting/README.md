# Hosting research — where can each spike stack run?

Research from official docs only. **Status: desk research. Nothing was deployed to
any platform, no real Neon query was made — every claim below is documentation-based,
and the ones we could not verify from docs are marked UNVERIFIED.**

## Vercel

- **Node.js runtime**: first-class per docs. "The Node.js runtime offers access to
  all Node.js APIs" and functions are created per source file in `api/`.
  https://vercel.com/docs/functions/runtimes/node-js
  Caveat: server.mjs is a long-lived `http.createServer` process — Vercel functions
  are request-driven; the handler logic (routing, HMAC, cookie) ports directly, the
  `listen()` call does not. **(Logic-port claim UNVERIFIED — no deployment tried.)**
- **Go runtime**: supported per docs. "Each file that exports an `http.HandlerFunc`
  becomes a separate Vercel Function" — main.go is `net/http`-shaped already, so the
  handler logic ports; `ListenAndServe` is replaced by the platform.
  https://vercel.com/docs/functions/runtimes/go
  **(UNVERIFIED — no deployment tried.)**

## Cloudflare Workers

- Workers are V8 isolates, not processes: neither `http.createServer` (Node) nor
  `ListenAndServe` (Go, no sockets) runs as-is. Both stacks need a refactor to the
  fetch-handler model. **Relative effort between the two: UNVERIFIED — do not treat
  the two stacks as equal-cost here; docs describe the model, not migration cost.**
- Outbound TCP exists (`connect()`) but the docs steer Postgres access to Hyperdrive
  or HTTP drivers: "Connecting to a PostgreSQL database? You should use Hyperdrive".
  https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
- Crypto: Node and Go crypto do not exist in Workers; the WebCrypto assumption for
  **Go is UNVERIFIED** (a Go-to-Workers story means Go compiled to WASM, which is a
  materially different path than the JS side and is not assessed here).

## Neon (database connectivity — the deciding constraint)

- Neon's decision guide: "TCP with pg or postgres.js suits long-lived servers.
  @neondatabase/serverless over HTTP or WebSocket suits Cloudflare Workers, Netlify,
  and Deno Deploy." https://neon.com/docs/connect/choose-connection
- The serverless driver is JavaScript/TypeScript only ("queries Neon over HTTP or
  WebSockets instead of TCP"). https://neon.com/docs/serverless/serverless-driver
  We found no HTTP-transport driver for Go in the official docs; a Go function
  would talk to Neon over plain TCP (lib/pq, pgx). **(UNVERIFIED at runtime —
  no connection was made.)**

## Integration matrix (contract as implemented in this spike; doc-based only)

| Concern                  | Node on Vercel        | Go on Vercel          | Either on CF Workers |
|--------------------------|-----------------------|-----------------------|----------------------|
| Handler logic ports      | yes (docs)            | yes (docs)            | refactor to fetch handler, effort UNVERIFIED |
| Long-lived listener      | drop `listen()`       | drop `ListenAndServe` | N/A (no sockets)     |
| Neon access              | TCP or HTTP driver    | TCP only              | HTTP driver (JS only)|
| Cookie/HMAC/crypto       | node:crypto           | stdlib crypto/hmac    | WebCrypto (Go path UNVERIFIED) |
| Existing physi-learn CI  | node toolchain reuse  | adds Go toolchain     | adds wrangler toolchain |

## Recommendation (no stack winner)

- If PHYSI Learn stays on Vercel + Neon: per official docs **both** stacks satisfy
  this contract with handler-level ports; the difference is operational, not
  correctness — Node can additionally use the Neon HTTP driver, Go uses TCP.
- Cloudflare Workers is a larger unknown for both stacks and only frees the DB
  constraint on the JavaScript side.
- Confidence: **medium-high** on the doc-sourced Vercel/Neon statements (stable
  official pages); **low** on anything touching actual deployment, Workers effort,
  or the Go-on-Workers crypto path — none of it was executed.
- The honest next check before any stack decision is a real deploy of one handler to
  Vercel and one real Neon query — until then this is a feasibility read, not proof.
