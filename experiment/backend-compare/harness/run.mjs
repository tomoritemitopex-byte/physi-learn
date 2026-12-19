import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTRACT = readFileSync(`${ROOT}contracts/sample-lesson.json`);
const CONTRACT_PATH = `${ROOT}contracts/sample-lesson.json`;
const GO_BIN = process.env.GO_BIN ?? `${ROOT}go-server/server`;
const NODE_SRV = `${ROOT}node-server/server.mjs`;
const COLD_STARTS = 30;
const PASSES = 3;
const LOAD_REQUESTS = { health: 50, lesson: 45, missing: 5 };
const READY_TIMEOUT_MS = 10_000;
const POLL_MS = 5;
const HEALTH_BODY = '{"status":"ok"}';

const spawnError = new Map();

function start(candidate, port) {
  let child;
  if (candidate === "go") {
    child = spawn(GO_BIN, ["-data", CONTRACT_PATH, "-addr", `127.0.0.1:${port}`], { stdio: "ignore" });
  } else {
    child = spawn(process.execPath, [NODE_SRV], {
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_PATH: CONTRACT_PATH },
      stdio: "ignore",
    });
  }
  child.on("error", (e) => spawnError.set(child.pid, e));
  return child;
}

async function killAndWait(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 2000);
    child.once("close", () => { clearTimeout(timer); resolve(); });
    child.kill("SIGKILL");
  });
}

function readMem(pid) {
  try {
    const s = readFileSync(`/proc/${pid}/status`, "utf8");
    return {
      peakKB: Number(/VmHWM:\s+(\d+)/.exec(s)?.[1]) || null,
      rssKB: Number(/VmRSS:\s+(\d+)/.exec(s)?.[1]) || null,
    };
  } catch {
    return { peakKB: null, rssKB: null };
  }
}

async function waitReady(candidate, pid, port, t0, deadline) {
  while (Date.now() < deadline) {
    const err = spawnError.get(pid);
    if (err) throw new Error(`${candidate}: spawn failed: ${err.message}`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(500) });
      if (r.ok) return { readyMs: performance.now() - t0, health: await r.text() };
    } catch {}
    await sleep(POLL_MS);
  }
  throw new Error(`${candidate}: not ready within ${READY_TIMEOUT_MS} ms (poll ${POLL_MS} ms)`);
}

const assert = (cond, label, candidate) => {
  if (!cond) throw new Error(`contract violation [${candidate}]: ${label}`);
};

async function correctnessGate(candidate, port) {
  const t0 = performance.now();
  const child = start(candidate, port);
  try {
    const { health } = await waitReady(candidate, child.pid, port, t0, Date.now() + READY_TIMEOUT_MS);
    assert(health === HEALTH_BODY, "/health body exact", candidate);

    const h = await fetch(`http://127.0.0.1:${port}/health`);
    assert(h.status === 200, "/health 200", candidate);
    assert((h.headers.get("content-type") ?? "").includes("application/json"), "/health content-type", candidate);

    const l = await fetch(`http://127.0.0.1:${port}/api/sample-lesson`);
    assert((l.headers.get("content-type") ?? "").includes("application/json"), "lesson content-type", candidate);
    assert(Buffer.compare(Buffer.from(await l.arrayBuffer()), CONTRACT) === 0, "lesson byte-identical", candidate);

    const q = await fetch(`http://127.0.0.1:${port}/health?probe=1&x=y`);
    assert(q.status === 200 && (await q.text()) === HEALTH_BODY, "query string ignored on /health", candidate);

    for (const [path, method] of [["/health", "POST"], ["/api/sample-lesson", "POST"]]) {
      const m = await fetch(`http://127.0.0.1:${port}${path}`, { method });
      assert(m.status === 405, `${method} ${path} -> 405`, candidate);
      assert(m.headers.get("allow") === "GET", `${method} ${path} Allow: GET`, candidate);
      assert((await m.text()) === '{"error":"method not allowed"}', `${method} ${path} body`, candidate);
    }
    const hd = await fetch(`http://127.0.0.1:${port}/api/sample-lesson`, { method: "HEAD" });
    assert(hd.status === 405 && hd.headers.get("allow") === "GET", "HEAD -> 405 + Allow (body unchecked: RFC 7231 forbids HEAD bodies)", candidate);

    const nf = await fetch(`http://127.0.0.1:${port}/nope`);
    assert(nf.status === 404 && (await nf.text()) === '{"error":"not found"}', "unknown GET path 404", candidate);
    const nfp = await fetch(`http://127.0.0.1:${port}/nope`, { method: "POST" });
    assert(nfp.status === 404, "unknown POST path 404", candidate);
  } finally {
    await killAndWait(child);
  }
  return { candidate, allContractAssertionsPassed: true };
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1))];
}

async function coldStarts(candidate, passIndex) {
  const runs = [];
  for (let i = 0; i < COLD_STARTS; i++) {
    const port = 21000 + passIndex * 1000 + i + (candidate === "go" ? 0 : 500);
    const t0 = performance.now();
    const child = start(candidate, port);
    let mem = { peakKB: null, rssKB: null };
    try {
      await waitReady(candidate, child.pid, port, t0, Date.now() + READY_TIMEOUT_MS);
      mem = readMem(child.pid);
    } finally {
      await killAndWait(child);
    }
    runs.push({ readyMs: Math.round((performance.now() - t0) * 1000) / 1000, peakRSS_KB: mem.peakKB });
    await sleep(20);
  }
  return runs;
}

async function loadPhase(candidate, port) {
  const t0 = performance.now();
  const child = start(candidate, port);
  await waitReady(candidate, child.pid, port, t0, Date.now() + READY_TIMEOUT_MS);
  const idle = readMem(child.pid);
  const statuses = [];
  const plan = [
    ...Array(LOAD_REQUESTS.health).fill("/health"),
    ...Array(LOAD_REQUESTS.lesson).fill("/api/sample-lesson"),
    ...Array(LOAD_REQUESTS.missing).fill("/definitely-not-here"),
  ];
  for (const path of plan) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(2000) });
      statuses.push(r.status);
      if (path === "/api/sample-lesson") await r.arrayBuffer();
    } catch {
      statuses.push(0);
    }
  }
  const wallMs = performance.now() - t0;
  const peak = readMem(child.pid);
  await killAndWait(child);
  const count = (s) => statuses.filter((x) => x === s).length;
  return {
    label: "sequential localhost wall-clock throughput of tiny payloads; NOT latency or load scalability",
    requests: statuses.length,
    http200: count(200),
    http404: count(404),
    transportErrors: count(0),
    wallMs: Math.round(wallMs * 1000) / 1000,
    idleRSS_KB: idle.rssKB,
    postLoadPeakRSS_KB: peak.peakKB,
  };
}

async function measureCandidate(candidate, passIndex, basePort) {
  const correctness = await correctnessGate(candidate, basePort);
  const coldStartsRuns = await coldStarts(candidate, passIndex);
  const ready = coldStartsRuns.map((r) => r.readyMs).sort((a, b) => a - b);
  const readiness = {
    n: COLD_STARTS,
    minMs: ready[0], p50Ms: percentile(ready, 50), p95Ms: percentile(ready, 95), maxMs: ready[ready.length - 1],
    method: "monotonic clock started immediately before spawn(); spawn-to-first-200; 5 ms poll interval bounds resolution",
  };
  const load = await loadPhase(candidate, basePort + 900);
  return { correctness, readiness, coldStarts: coldStartsRuns, load };
}

const environment = {
  go: process.env.GO_VERSION, node: process.version,
  platform: `${process.platform} ${process.arch}`,
  cpu: process.env.CPU_MODEL, cores: process.env.CORES, memoryMB: process.env.MEM_MB,
  sandbox: "shared virtualized sandbox; absolute numbers environment-bound; only same-run comparisons meaningful",
  contract: "GET-only routes; non-GET on known paths -> 405 + Allow: GET; unknown paths -> 404; query strings ignored; bodies byte-fixed",
};

const passes = [];
for (let p = 0; p < PASSES; p++) {
  const order = p % 2 === 0 ? ["go", "node"] : ["node", "go"];
  const basePort = 22000 + p * 5000;
  const passResults = {};
  for (const candidate of order) {
    passResults[candidate] = await measureCandidate(candidate, p, basePort);
  }
  passes.push({ passIndex: p, order, candidates: passResults });
  console.error(`pass ${p + 1}/${PASSES} done (order: ${order.join(" -> ")})`);
}

const summarize = (key) => ({
  go: passes.map((p) => p.candidates.go[key]),
  node: passes.map((p) => p.candidates.node[key]),
});
const readinessVariance = {};
for (const stat of ["p50Ms", "p95Ms"]) {
  readinessVariance[stat] = {
    go: passes.map((p) => p.candidates.go.readiness[stat]),
    node: passes.map((p) => p.candidates.node.readiness[stat]),
    spread: {
      go: Math.max(...passes.map((p) => p.candidates.go.readiness[stat])) - Math.min(...passes.map((p) => p.candidates.go.readiness[stat])),
      node: Math.max(...passes.map((p) => p.candidates.node.readiness[stat])) - Math.min(...passes.map((p) => p.candidates.node.readiness[stat])),
    },
  };
}
const memoryVariance = {
  goIdleRSS_KB: passes.map((p) => p.candidates.go.load.idleRSS_KB),
  nodeIdleRSS_KB: passes.map((p) => p.candidates.node.load.idleRSS_KB),
  goPeakKB: passes.map((p) => p.candidates.go.load.postLoadPeakRSS_KB),
  nodePeakKB: passes.map((p) => p.candidates.node.load.postLoadPeakRSS_KB),
};

const results = {
  methodologyVersion: 2,
  correctionsApplied: [
    "contract parity: GET-only, 405+Allow on known paths, 404 on unknown paths, query strings ignored, byte-fixed bodies",
    "correctness is a hard gate: any assertion failure aborts before timing",
    "monotonic clock starts immediately before spawn()",
    "candidate order alternates across passes; variance recorded",
    "ReadHeaderTimeout/headersTimeout set to 5s; children reaped via close events; spawn errors surfaced",
    "load phase labeled as sequential localhost wall-clock throughput, not latency or load scalability",
  ],
  environment,
  readinessVariance,
  memoryVariance,
  passes,
  artifacts: {
    goBinaryBytes: statSync(GO_BIN).size,
    nodeServerBytes: statSync(NODE_SRV).size,
    note: "node needs no build step; go binary is statically linked (go build); binaries not committed",
  },
};

writeFileSync(`${ROOT}results/results-methodology-rerun.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ readinessVariance, memoryVariance, artifacts: results.artifacts }, null, 2));
