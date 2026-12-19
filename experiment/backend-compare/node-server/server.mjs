import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const dataPath = process.env.DATA_PATH ?? "../contracts/sample-lesson.json";
const port = Number(process.env.PORT ?? 18502);
const host = process.env.HOST ?? "127.0.0.1";
const lesson = readFileSync(dataPath);

const server = createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end('{"status":"ok"}');
    return;
  }
  if (req.method === "GET" && req.url === "/api/sample-lesson") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(lesson);
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end('{"error":"not found"}');
});

server.listen(port, host);
