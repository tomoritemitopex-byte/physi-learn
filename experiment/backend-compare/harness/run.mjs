import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTRACT = readFileSync(`${ROOT}contracts/sample-lesson.json`);
const GO_BIN = process.env.GO_BIN ?? `${ROOT}go-server/server`;
const NODE_SRV = `${ROOT}node-server/server.mjs`;
const COLD_STARTS = 30;
const LOAD_REQUESTS = { health: 50, lesson: 45, missing: 5 };
const READY_TIMEOUT_MS = 10_000;
const POLL_MS = 5;

const candidates = {
  go: { cmd: GO_BIN },
  node: { cmd: process.execPath, args: [NODE_SRV] },
};

const CONTRACT_PATH = `${ROOT}contracts/sample-lesson.json`;

const readMem = (pid) => {
  try {
    const s = readFileSync(`/proc/${pid}/status`, "utf8");
    const hwm = Number(/VmHWM:\s+(\d+)/.exec(s)?.[1]);
    const rss = Number(/VmRSS:\s+(\d+)/.exec(s)?.[1]);
    return { peakKB: hwm || null, rssKB: rss || null };
  } catch {
    return { peakKB: null, rssKB: null };
  }
};

async function waitReady(pid, port, deadline = Date.now() + READY_TIMEOUT_MS) {
  const start = performance.now();
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(500) });
      if (r.ok) return { readyMs: performance.now() - start, health: await r.text() };
    } catch {}
    await sleep(POLL_MS);
  }
  return { readyMs: null, health: null };
}

function start(candidate, port) {
  if (candidate === "go") {
    return spawn(candidates.go.cmd, ["-data", CONTRACT_PATH, "-addr", `127.0.0.1:${port}`], { stdio: "ignore" });
  }
  const { cmd, args } = candidates[candidate];
  return spawn(cmd, args, {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_PATH: CONTRACT_PATH },
    stdio: "ignore",
  });
}

async function coldStarts(candidate) {
  const runs = [];
  for (let i = 0; i < COLD_STARTS; i++) {
    const port = 19000 + i + (candidate === "go" ? 0 : 500);
    const child = start(candidate, port);
    const { readyMs } = await waitReady(child.pid, port);
    const mem = readMem(child.pid);
    child.kill("SIGKILL");
    await sleep(30);
    runs.push({ readyMs: readyMs === null ? null : Math.round(readyMs * 1000) / 1000, peakRSS_KB: mem.peakKB });
    if (readyMs === null) { try { child.kill("SIGKILL"); } catch {} }
  }
  return runs;
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

async function load(candidate, port) {
  const child = start(candidate, port);
  const { readyMs } = await waitReady(child.pid, port);
  if (readyMs === null) { child.kill("SIGKILL"); throw new Error(`${candidate}: not ready for load phase`); }
  const idle = readMem(child.pid);
  const t0 = performance.now();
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
  child.kill("SIGKILL");
  await sleep(30);
  const count = (s) => statuses.filter((x) => x === s).length;
  return {
    requests: statuses.length,
    http200: count(200),
    http404: count(404),
    transportErrors: count(0),
    wallMs: Math.round(wallMs * 1000) / 1000,
    idleRSS_KB: idle.rssKB,
    idlePeakRSS_KB: idle.peakKB,
    postLoadPeakRSS_KB: peak.peakKB,
  };
}

async function correctness(candidate, port) {
  const child = start(candidate, port);
  const { readyMs } = await waitReady(child.pid, port);
  if (readyMs === null) { child.kill("SIGKILL"); throw new Error(`${candidate}: never became ready`); }
  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).text();
  const lesson = await (await fetch(`http://127.0.0.1:${port}/api/sample-lesson`)).arrayBuffer();
  const missing = await fetch(`http://127.0.0.1:${port}/nope`);
  const body404 = await missing.text();
  child.kill("SIGKILL");
  await sleep(30);
  return {
    healthOk: health === '{"status":"ok"}',
    lessonByteIdentical: Buffer.compare(Buffer.from(lesson), CONTRACT) === 0,
    unknownPathStatus: missing.status,
    note: "404 bodies are candidate-specific; the contract fixes only /health and /api/sample-lesson",
  };
}

const results = { environment: {
  go: process.env.GO_VERSION, node: process.version,
  platform: `${process.platform} ${process.arch}`,
  cpu: process.env.CPU_MODEL, cores: process.env.CORES,
  memoryMB: process.env.MEM_MB,
  sandbox: "shared virtualized CI sandbox; absolute numbers are environment-bound",
}, candidates: {} };

for (const [name, port] of [["go", 18501], ["node", 18502]]) {
  const c = { correctness: await correctness(name, port) };
  c.coldStarts = await coldStarts(name);
  const ready = c.coldStarts.map((r) => r.readyMs).filter((x) => x !== null).sort((a, b) => a - b);
  const failed = c.coldStarts.filter((r) => r.readyMs === null).length;
  c.readiness = {
    n: COLD_STARTS, failedToStart: failed,
    minMs: ready[0] ?? null, p50Ms: percentile(ready, 50), p95Ms: percentile(ready, 95),
    maxMs: ready[ready.length - 1] ?? null,
    method: "nearest-rank on sorted spawn-to-first-200 times",
  };
  c.load = await load(name, port + 100);
  results.candidates[name] = c;
}

results.artifacts = {
  goBinaryBytes: (() => { try { return statSync(GO_BIN).size; } catch { return null; } })(),
  nodeServerBytes: statSync(NODE_SRV).size,
  note: "node needs no build step; go binary is statically linked (go build)",
};

writeFileSync(`${ROOT}results/results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
