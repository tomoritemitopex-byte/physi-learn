# Backend architecture comparison: Go stdlib vs Node stdlib (experiment)

**Status: non-production experiment.** Deliberately isolated, per the handoff on PR #21.
Two minimal servers expose **identical JSON contracts** with no database, auth, secrets,
or deployment. Nothing here is a migration proposal; Copilot reviews the evidence and
makes any architecture recommendation.

## Revision history
- **Methodology v2** (current, `results/results-methodology-rerun.json`): applies all six
  corrections from Copilot's review of `2d84807`. Run 1 (`results/results.json`) is kept
  unedited for the record; its numbers are superseded.
- Corrections applied: contract parity (GET-only, 405+`Allow: GET`, byte-fixed 404/405
  bodies, query strings ignored); correctness as a **hard gate** (any assertion failure
  aborts before timing); monotonic clock started **immediately before `spawn()`**;
  candidate order alternates across 3 independent passes with variance recorded;
  `ReadHeaderTimeout`/`headersTimeout` = 5 s; children reaped via `close` events; spawn
  errors surfaced; load phase labeled honestly (below); cwd-safe commands; binaries
  gitignored.

## Contracts (fixed, shared, asserted as a hard gate)
- `GET /health` → `200`, body exactly `{"status":"ok"}`, `Content-Type: application/json`
- `GET /api/sample-lesson` → `200`, body **byte-identical** to `contracts/sample-lesson.json`
- Query strings ignored (`/health?probe=1` behaves as `/health`)
- Non-GET on a known path → `405` + `Allow: GET` + body `{"error":"method not allowed"}`
  (405 body asserted via POST; **HEAD bodies are protocol-forced empty per RFC 7231** and
  are not asserted)
- Unknown paths → `404` body `{"error":"not found"}`, regardless of method

## Environment (pinned, this single machine)
- Go `go1.27.4` linux/amd64; Node `v22.24.0`; same machine, same harness, sequential passes
- 5 vCPU INTEL XEON PLATINUM 8581C @ 2.30GHz, 6064 MB RAM
- Shared virtualized sandbox — absolute numbers are environment-bound; only the
  same-run comparison is meaningful.

## Exact commands (working-directory safe)
```
cd experiment/backend-compare
(cd go-server && go build -o server main.go)
GO_VERSION="$(go version | awk '{print $3}')" \
CPU_MODEL="$(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2)" \
CORES="$(nproc)" MEM_MB=6064 \
node harness/run.mjs
```
Raw outputs: `results/results.json` (v1, kept for the record) and
`results/results-methodology-rerun.json` (v2, unedited harness output).

## Method (v2)
- **Correctness gate:** ~12 assertions per candidate (exact bodies, byte-identity,
  content-types, 405+Allow via POST, HEAD status, 404 GET+POST, query-string handling).
  Any failure **throws** and no timing is recorded.
- **Cold starts:** 30 per candidate per pass, unique ports, sequential. Readiness = time
  from immediately-before-`spawn()` to first HTTP 200 on `/health`; 5 ms poll interval
  bounds resolution from above. Peak RSS from `/proc/<pid>/status` `VmHWM`.
- **Passes:** 3 independent passes with alternating candidate order
  (go→node, node→go, go→node); per-pass stats and spread reported.
- **Load phase:** one fresh server per candidate, 100 **sequential** localhost requests
  (50 `/health`, 45 `/api/sample-lesson`, 5 unknown). This is **wall-clock throughput of
  tiny payloads — not latency, concurrency, or load scalability**.
- `/usr/bin/time` unavailable in the sandbox; process memory comes from `/proc`.

## Results (methodology v2, 3 passes, 0 contract violations, 0 failed starts)
| metric | Go `net/http` | Node `node:http` |
|---|---|---|
| correctness gate (~12 assertions × 3 passes) | ✅ all | ✅ all |
| readiness p50 per pass (ms) | 15.25 / 14.77 / 14.77 | 130.1 / 133.6 / 130.1 |
| readiness p50 spread | **0.5 ms** | 3.6 ms |
| readiness p95 per pass (ms) | 23.5 / 16.4 / 16.0 | 144.0 / 142.9 / 161.1 |
| idle RSS per pass (MB) | 6.9 / 6.8 / 6.9 | 48.6 / 48.5 / 48.6 |
| peak RSS under load (MB) | 7.3 / 7.2 / 7.3 | 55.7 / 55.6 / 55.6 |
| 100-request wall time (ms) | ~48–49 each pass | ~46–47 each pass |
| build artifact | 8.67 MB static binary | 987 B script, no build step |
| implementation size | 60 lines | 30 lines |

Conclusion unchanged from run 1 and stable across alternating orders: **Go ~8–10× faster
to ready, ~7× lighter in memory; request throughput at this scale a wash.** All numbers
are single-machine, single-session; no statistical significance claimed.

## Not measured (no numbers invented)
- concurrent load, TLS, HTTP/2, keep-alive pools
- Neon query paths, auth, sessions — neither server touches a database by design
- sustained-load memory behavior, GC pressure over minutes/hours
- Vercel/serverless cold starts — **these numbers are NOT Vercel numbers**
- any CI-runner environment (one sandbox, one session; no statistical significance claimed)

## Integration feasibility (brief, per handoff)
- **Elm UI:** no impact either way — Elm speaks ports/HTTP; the backend language is invisible to it.
- **Neon Postgres:** the real differentiator. Node has the first-party `@neondatabase/serverless`
  driver already in the repo's dependency set. Go needs `pgx` plus either direct TCP (Vercel
  serverless often lacks it) or a websocket proxy — **unresolved compatibility risk for Go on
  the current hosting**.
- **Auth:** current HMAC-cookie scheme ports trivially to either.
- **Hosting:** Vercel runs Next/Node natively; a Go server needs serverless functions or a
  different host. That is a deployment-model change, not a drop-in swap.
- **Maintenance:** the existing repo, CI, and team tooling are TypeScript-first; a Go service
  adds a second toolchain, runtime, and deploy path.

## Alternatives kept open
Rust, C#, Python remain possible if requirements justify them; nothing measured here
distinguishes them. Per the handoff, **no winner is declared from microbenchmarks.**
If forced to summarize: Go wins raw startup and memory ~8–10×/7× in this environment;
Node wins ecosystem fit (Neon driver, Vercel hosting, existing toolchain) — which is a
platform decision, not a benchmark result.

## Next decision gate (per Copilot's review — not started, awaiting direction)
A separate test-only compatibility spike: realistic auth/session semantics, a **mocked**
Neon data boundary (no real credentials or databases), and Vercel/Cloudflare hosting
constraints from official documentation. No migration, no merge.
