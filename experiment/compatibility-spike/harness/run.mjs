import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const name = args[0];
const port = Number(args[1]);
const command = args.slice(2).join(' ');
if (!name || !port || !command) {
  console.error('usage: node harness/run.mjs <name> <port> "<command with {port} placeholder>"');
  process.exit(2);
}

const fxPath = path.resolve('contracts/fixtures.json');
const fx = JSON.parse(fs.readFileSync(fxPath, 'utf8'));
const base = `http://127.0.0.1:${port}`;
const key = Buffer.from(fx.fake_hmac_key_hex, 'hex');

function mac(userId, expiresAt) {
  return crypto.createHmac('sha256', key).update(`${userId}.${expiresAt}`).digest('hex');
}

function forgeCookie(userId, expiresAt) {
  return `${fx.session_cookie}=${userId}.${expiresAt}.${mac(userId, expiresAt)}`;
}

async function request(method, reqPath, { headers = {}, body = null } = {}) {
  const res = await fetch(`${base}${reqPath}`, { method, headers, body });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

const results = [];
function record(id, desc, pass, detail) {
  results.push({ id, desc, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${desc}${pass ? '' : ` — ${detail}`}`);
}

function assertEq(id, desc, actual, expected) {
  record(id, desc, Object.is(actual, expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

async function runMatrix() {
  let case_ = 0;
  const ok = (desc, pass, detail = '') => record(String(++case_).padStart(2, '0'), desc, pass, detail);

  let r = await request('GET', '/health');
  ok('health 200 + body', r.status === 200 && r.text === '{"status":"ok"}', `status=${r.status} body=${r.text}`);

  r = await request('GET', '/api/sample-lesson');
  const lessonOk = r.status === 200 && r.json && r.json.slug === fx.lesson.slug &&
    r.json.title === fx.lesson.title && r.json.topic === fx.lesson.topic;
  ok('sample-lesson matches fixture', lessonOk, `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/login', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'student-a', password: 'correct-horse-battery-staple' }),
  });
  const setCookie = r.headers.get('set-cookie') ?? '';
  const cookieParts = setCookie.split(';').map((s) => s.trim());
  const flagsOk = cookieParts.includes('HttpOnly') && cookieParts.includes('SameSite=Lax') && cookieParts.includes('Max-Age=3600');
  const tokenMatch = setCookie.match(new RegExp(`${fx.session_cookie}=([^;]+)`));
  const token = tokenMatch ? tokenMatch[1] : '';
  const [cUser, cExp, cMac] = token.split('.');
  const macOk = cMac === mac(cUser, Number(cExp));
  ok('login student-a 200 + ok flag', r.status === 200 && r.json?.ok === true && r.json?.userId === 'student-a', `status=${r.status} body=${r.text}`);
  ok('login sets cookie flags', flagsOk, setCookie);
  ok('cookie MAC verifies against fixtures key', macOk, `token=${token}`);

  r = await request('POST', '/api/auth/login', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'student-b', password: 'another-good-passphrase' }),
  });
  ok('login student-b 200', r.status === 200 && r.json?.userId === 'student-b', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/login', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'student-a', password: 'wrong-password' }),
  });
  ok('wrong password 401', r.status === 401 && r.text === '{"error":"invalid credentials"}', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/login', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'ghost', password: 'x' }),
  });
  ok('unknown user 401', r.status === 401 && r.text === '{"error":"invalid credentials"}', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/login', { headers: { 'Content-Type': 'application/json' }, body: '{not json' });
  ok('malformed json 400', r.status === 400 && r.text === '{"error":"malformed json"}', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/login', { headers: { 'Content-Type': 'application/json' }, body: '"just a string"' });
  ok('non-object json 400', r.status === 400 && r.text === '{"error":"malformed json"}', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/health');
  ok('POST /health 405 + Allow', r.status === 405 && r.headers.get('allow') === 'GET' && r.text === '{"error":"method not allowed"}', `status=${r.status} allow=${r.headers.get('allow')}`);

  r = await request('GET', '/api/auth/login');
  ok('GET /api/auth/login 405 + Allow', r.status === 405 && r.headers.get('allow') === 'POST' && r.text === '{"error":"method not allowed"}', `status=${r.status} allow=${r.headers.get('allow')}`);

  r = await request('GET', '/api/auth/session', { headers: { Cookie: `${fx.session_cookie}=${token}` } });
  ok('session with valid cookie 200', r.status === 200 && r.json?.userId === 'student-a', `status=${r.status} body=${r.text}`);

  r = await request('GET', '/api/auth/session');
  ok('session missing cookie 401', r.status === 401 && r.text === '{"error":"unauthorized"}', `status=${r.status} body=${r.text}`);

  r = await request('GET', '/api/auth/session', { headers: { Cookie: `${fx.session_cookie}=garbage` } });
  ok('session malformed cookie 401', r.status === 401 && r.text === '{"error":"unauthorized"}', `status=${r.status} body=${r.text}`);

  const tampered = [cUser, cExp, cMac.slice(0, -1) + (cMac.endsWith('a') ? 'b' : 'a')].join('.');
  r = await request('GET', '/api/auth/session', { headers: { Cookie: `${fx.session_cookie}=${tampered}` } });
  ok('session tampered mac 401', r.status === 401 && r.text === '{"error":"unauthorized"}', `status=${r.status} body=${r.text}`);

  const forgedWrongUser = forgeCookie('student-b', Number(cExp)).split('.').slice(-1)[0];
  const wrongUserToken = `${cUser}.${cExp}.${forgedWrongUser}`;
  r = await request('GET', '/api/auth/session', { headers: { Cookie: `${fx.session_cookie}=${wrongUserToken}` } });
  ok('session mac for wrong user 401', r.status === 401 && r.text === '{"error":"unauthorized"}', `status=${r.status} body=${r.text}`);

  const past = Math.floor(Date.now() / 1000) - 10;
  r = await request('GET', '/api/auth/session', { headers: { Cookie: forgeCookie('student-a', past) } });
  ok('session expired 401', r.status === 401 && r.text === '{"error":"unauthorized"}', `status=${r.status} body=${r.text}`);

  r = await request('POST', '/api/auth/logout');
  const logoutCookie = r.headers.get('set-cookie') ?? '';
  ok('logout 200 + cleared cookie', r.status === 200 && r.json?.ok === true && logoutCookie.includes('Max-Age=0') && logoutCookie.includes('HttpOnly') && logoutCookie.includes('SameSite=Lax'), `status=${r.status} cookie=${logoutCookie}`);

  r = await request('GET', '/api/definitely-not-here');
  ok('unknown route 404', r.status === 404 && r.text === '{"error":"not found"}', `status=${r.status} body=${r.text}`);
}

function waitForReady(deadlineMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = async () => {
      try {
        const res = await fetch(`${base}/health`);
        if (res.status === 200) { resolve(); return; }
      } catch {}
      if (Date.now() - start > deadlineMs) { reject(new Error('server not ready in 15s')); return; }
      setTimeout(attempt, 150);
    };
    attempt();
  });
}

const child = spawn(command, { shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let startupLog = '';
child.stdout.on('data', (d) => { startupLog += d; });
child.stderr.on('data', (d) => { startupLog += d; });

let exited = null;
try {
  await waitForReady();
  await runMatrix();
} catch (err) {
  record('ERR', 'harness error', false, String(err));
} finally {
  try { process.kill(-child.pid, 'SIGTERM'); } catch {}
  exited = await Promise.race([
    new Promise((resolve) => child.on('exit', resolve)),
    new Promise((resolve) => setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} resolve(null); }, 5000)),
  ]);
}

const passed = results.filter((x) => x.pass).length;
const failed = results.length - passed;
const summary = { name, command, port, passed, failed, results, startupLog: startupLog.slice(0, 2000) };
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync(`results/matrix-${name}.json`, JSON.stringify(summary, null, 2));
console.log(`\n${name}: ${passed}/${results.length} passed${failed ? ` — ${failed} FAILED` : ''} (exit code of server: ${exited ?? 'killed'})`);
process.exit(failed ? 1 : 0);
