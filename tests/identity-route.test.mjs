import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Isolated route tests: mocked session and tagged SQL functions, no live database.
// This exercises the actual route handler's branch order and query parameters.
const raw = readFileSync(new URL('../app/api/identity/route.ts', import.meta.url), 'utf8');
const stubbed = raw
  .replace('import { NextResponse } from "next/server";', 'const NextResponse = { json: (body, opts = {}) => ({ body, status: opts.status ?? 200, headers: opts.headers ?? {} }) };')
  .replace('import { learnerIdFromRequest } from "@/lib/session";', 'const learnerIdFromRequest = req => req.actor ?? null;')
  .replace('import { getSql } from "@/lib/db";', 'const getSql = () => globalThis.__testIdentitySql ?? null;');
assert.ok(!/^import /m.test(stubbed), 'all route dependencies must be deliberately stubbed');
const code = ts.transpileModule(stubbed, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { GET } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const previousFlag = process.env.PHYSI_IDENTITY_PREVIEW;
const setup = (flag, sql) => {
  if (flag === undefined) delete process.env.PHYSI_IDENTITY_PREVIEW;
  else process.env.PHYSI_IDENTITY_PREVIEW = flag;
  globalThis.__testIdentitySql = sql;
};
const restore = () => { setup(previousFlag, null); };

// Tests are kept sequential to avoid modifying shared environment concurrently.
test('signed-out requests are rejected before consulting the flag or database', { concurrency: false }, async () => {
  try {
    setup('enabled', () => { throw Error('database must not be called'); });
    const response = await GET({ actor: null });
    assert.equal(response.status, 401);
    assert.equal(response.headers['Cache-Control'], 'private, no-store, max-age=0');
  } finally { restore(); }
});

test('identity endpoint stays off unless explicitly opted in', { concurrency: false }, async () => {
  try {
    setup(undefined, () => { throw Error('unexpected query'); });
    assert.equal((await GET({ actor: 'learner-a' })).status, 503);
    setup('true', () => { throw Error('unexpected query'); });
    assert.equal((await GET({ actor: 'learner-a' })).status, 503);
  } finally { restore(); }
});

test('missing database and database failure produce safe private errors', { concurrency: false }, async () => {
  try {
    setup('enabled', null);
    assert.equal((await GET({ actor: 'learner-a' })).status, 503);
    setup('enabled', () => { throw Error('private database diagnostic'); });
    const response = await GET({ actor: 'learner-a' });
    assert.equal(response.status, 503);
    assert.ok(!JSON.stringify(response.body).includes('private database diagnostic'));
  } finally { restore(); }
});

test('both queries bind the authenticated learner and return no other learner records', { concurrency: false }, async () => {
  try {
    const calls = [];
    const sql = (strings, ...params) => {
      calls.push({ query: strings.join('?'), params });
      const isArtifacts = strings.join('').includes('FROM learn_artifacts');
      const data = isArtifacts
        ? [{ id: 'artifact-a', owner: 'learner-a' }, { id: 'artifact-b', owner: 'learner-b' }]
        : [{ id: 'relic-a', owner: 'learner-a' }, { id: 'relic-b', owner: 'learner-b' }];
      // Simulate the database evaluating the parameterized owner predicate.
      return Promise.resolve(data.filter(item => item.owner === params[0]));
    };
    setup('enabled', sql);
    const response = await GET({ actor: 'learner-a', query: { learnerId: 'learner-b' } });
    assert.equal(response.status, 200);
    assert.equal(calls.length, 2);
    for (const call of calls) {
      assert.match(call.query, /WHERE learner_id = \?/);
      assert.deepEqual(call.params, ['learner-a']);
    }
    assert.deepEqual(response.body.artifacts.map(item => item.id), ['artifact-a']);
    assert.deepEqual(response.body.relics.map(item => item.id), ['relic-a']);
    assert.equal(response.headers['Cache-Control'], 'private, no-store, max-age=0');
  } finally { restore(); }
});
