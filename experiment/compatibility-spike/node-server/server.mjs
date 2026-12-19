import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const fixturesPath = process.argv[2] ?? '';
if (!fixturesPath) {
  console.error('usage: node server.mjs <fixtures.json> [port]');
  process.exit(1);
}
const port = Number(process.argv[3] ?? 18602);
const fx = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));

const lessonRepo = new Map([[fx.lesson.slug, fx.lesson]]);
const saltByUser = new Map(fx.users.map((u) => [u.userId, u.salt]));
const hashByUser = new Map(fx.users.map((u) => [u.userId, u.password_hash_hex]));

function verifyUser(username, password) {
  const salt = saltByUser.get(username);
  const stored = hashByUser.get(username);
  if (salt === undefined || stored === undefined) return null;
  const digest = crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
  const a = Buffer.from(digest);
  const b = Buffer.from(stored);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return username;
}

function sign(userId, expiresAt) {
  return crypto.createHmac('sha256', Buffer.from(fx.fake_hmac_key_hex, 'hex'))
    .update(`${userId}.${expiresAt}`)
    .digest('hex');
}

function issueCookie(userId) {
  const expiresAt = Math.floor(Date.now() / 1000) + fx.session_ttl_seconds;
  return `${fx.session_cookie}=${userId}.${expiresAt}.${sign(userId, expiresAt)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${fx.session_ttl_seconds}`;
}

function clearCookie() {
  return `${fx.session_cookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function sessionTokenFromCookie(req) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${fx.session_cookie}=`)) {
      const value = trimmed.slice(fx.session_cookie.length + 1);
      try {
        return decodeURIComponent(value);
      } catch {
        return '';
      }
    }
  }
  return '';
}

function verifySession(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expiresRaw, mac] = parts;
  if (userId === '') return null;
  const expiresAt = Number(expiresRaw);
  if (!Number.isSafeInteger(expiresAt)) return null;
  const expected = sign(userId, expiresAt);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (Math.floor(Date.now() / 1000) > expiresAt) return null;
  return userId;
}

function writeJSON(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}

const MAX_LOGIN_BODY_BYTES = 64 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_LOGIN_BODY_BYTES) {
        const err = new Error('payload too large');
        err.tooLarge = true;
        req.removeAllListeners('data');
        req.on('data', () => {});
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const routes = new Map();

routes.set('GET /health', (req, res) => {
  writeJSON(res, 200, '{"status":"ok"}');
});

routes.set('GET /api/sample-lesson', (req, res) => {
  const lesson = lessonRepo.get('sample-circuit-reasoning');
  if (lesson === undefined) {
    writeJSON(res, 500, '{"error":"fixture missing"}');
    return;
  }
  writeJSON(res, 200, JSON.stringify(lesson));
});

routes.set('POST /api/auth/login', async (req, res) => {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    if (err && err.tooLarge) {
      writeJSON(res, 413, '{"error":"payload too large"}');
    } else {
      writeJSON(res, 400, '{"error":"malformed json"}');
    }
    return;
  }
  if (body === null || typeof body !== 'object') {
    writeJSON(res, 400, '{"error":"malformed json"}');
    return;
  }
  const userId = verifyUser(String(body.username ?? ''), String(body.password ?? ''));
  if (userId === null) {
    writeJSON(res, 401, '{"error":"invalid credentials"}');
    return;
  }
  res.setHeader('Set-Cookie', issueCookie(userId));
  writeJSON(res, 200, JSON.stringify({ ok: true, userId, demo: true }));
});

routes.set('GET /api/auth/session', (req, res) => {
  const userId = verifySession(sessionTokenFromCookie(req));
  if (userId === null) {
    writeJSON(res, 401, '{"error":"unauthorized"}');
    return;
  }
  writeJSON(res, 200, JSON.stringify({ userId, demo: true }));
});

routes.set('POST /api/auth/logout', (req, res) => {
  res.setHeader('Set-Cookie', clearCookie());
  writeJSON(res, 200, '{"ok":true,"note":"stateless demo: no server-side revocation"}');
});

function allowFor(path) {
  for (const method of ['GET', 'POST']) {
    if (routes.has(`${method} ${path}`)) return method;
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const path = (req.url ?? '/').split('?')[0];
    const allowed = allowFor(path);
    if (allowed === null) {
      writeJSON(res, 404, '{"error":"not found"}');
      return;
    }
    if (req.method !== allowed) {
      res.setHeader('Allow', allowed);
      writeJSON(res, 405, '{"error":"method not allowed"}');
      return;
    }
    await routes.get(`${req.method} ${path}`)(req, res);
  } catch {
    writeJSON(res, 500, '{"error":"internal error"}');
  }
});

server.requestTimeout = 5000;
server.headersTimeout = 5000;
server.listen(port, '127.0.0.1', () => {
  console.log(`node spike listening on ${port}`);
});
