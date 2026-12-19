import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const dataPath = process.env.DATA_PATH;
if (!dataPath) {
  console.error("DATA_PATH is required");
  process.exit(1);
}
const port = Number(process.env.PORT ?? 18502);
const host = process.env.HOST ?? "127.0.0.1";
const lesson = readFileSync(dataPath);

const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/health" || path === "/api/sample-lesson") {
    if (req.method !== "GET") {
      res.writeHead(405, { "Content-Type": "application/json", Allow: "GET" });
      res.end('{"error":"method not allowed"}');
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(path === "/health" ? '{"status":"ok"}' : lesson);
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end('{"error":"not found"}');
});

server.headersTimeout = 5000;
server.listen(port, host);
