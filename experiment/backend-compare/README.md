# Backend architecture comparison: Go stdlib vs Node stdlib (experiment)

**Status: non-production experiment.** Deliberately isolated, per the handoff on PR #21.
Two minimal servers expose **identical JSON contracts** with no database, auth, secrets,
or deployment. Nothing here is a migration proposal; Copilot reviews the evidence and
makes any architecture recommendation.

## Contracts (fixed, shared)
- `GET /health` → `200`, body exactly `{"status":"ok"}`
- `GET /api/sample-lesson` → `200`, body **byte-identical** to `contracts/sample-lesson.json`
- Unknown paths → `404` (bodies are candidate-specific; the contract does not fix them)

## Environment (pinned, this single run)
- Go `go1.27.4` linux/amd64; Node `v22.24.0` (same machine, same harness, sequential)
- 5 vCPU INTEL XEON PLATINUM 8581C @ 2.30GHz, 6064 MB RAM
- Shared virtualized sandbox — **absolute numbers are environment-bound**; only the
  same-run comparison is meaningful.

## Exact commands
```
cd experiment/backend-compare/go-server && go build -o server main.go
GO_VERSION=$(go version | awk '{print $3}') \
CPU_MODEL="..." CORES=$(nproc) MEM_MB=6064 \
node harness/run.mjs
```
Raw output: `results/results.json` (written by the harness, unedited).

## Method
- **Correctness first:** byte-equality of `/api/sample-lesson` against the contract file;
  exact `/health` body; 404 on an unknown path. All must pass before timing counts.
- **Cold starts:** 30 per candidate, unique ports, sequential. Readiness = spawn → first
  HTTP 200 on `/health`, 5 ms poll interval, 10 s timeout. p50/p95 = nearest-rank on the
  sorted 30. Peak RSS from `/proc/<pid>/status` `VmHWM` at first 200.
- **Load:** one fresh server per candidate, 100 sequential requests (50 `/health`,
  45 `/api/sample-lesson`, 5 unknown-path 404s), then `VmHWM` re-read for peak under load.
- `/usr/bin/time` unavailable in the sandbox; process memory comes from `/proc`, which is
  more precise for this purpose anyway.

## Results (this run, both candidates 0 failed starts)
| metric | Go `net/http` | Node `node:http` |
|---|---|---|
| contract byte-identical | ✅ | ✅ |
| readiness p50 (30 cold starts) | **12.3 ms** | 122.2 ms |
| readiness p95 | **13.6 ms** | 141.2 ms |
| 100 requests: status counts | 95×200, 5×404, 0 errors | 95×200, 5×404, 0 errors |
| 100 requests wall time | 48.6 ms | 46.4 ms |
| idle RSS | **7.0 MB** | 48.5 MB |
| peak RSS under load | **7.5 MB** | 55.5 MB |
| build artifact | 8.7 MB static binary | 802 B script, no build step |
| implementation size | 35 lines | 24 lines |

Raw numbers incl. all 60 individual cold starts: `results/results.json`.

## Not measured (no numbers invented)
- concurrent load (sequential only), TLS, HTTP/2, keep-alive pools
- Neon query paths, auth, sessions — neither server touches a database by design
- sustained-load memory behavior, GC pressure over minutes/hours
- Vercel/serverless cold starts — **these numbers are NOT Vercel numbers**
- any CI-runner environment (this is one sandbox, one run; no statistical significance claimed)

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
If forced to summarize: Go wins raw startup and memory by ~10×/7× in this environment;
Node wins ecosystem fit (Neon driver, Vercel hosting, existing toolchain) — which is a
platform decision, not a benchmark result.
