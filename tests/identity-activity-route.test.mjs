import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const raw = readFileSync(new URL('../app/api/identity/activity/route.ts', import.meta.url), 'utf8');
const stubbed = raw
  .replace("import { NextResponse } from 'next/server';", "const NextResponse = { json: (body, opts = {}) => ({ body, status: opts.status ?? 200, headers: opts.headers ?? {} }) };")
  .replace("import { learnerIdFromRequest } from '@/lib/session';", 'const learnerIdFromRequest = req => req.actor ?? null;')
  .replace("import { getSql } from '@/lib/db';", 'const getSql = () => globalThis.__activitySql ?? null;');
assert.ok(!/^import /m.test(stubbed), 'route mocks must cover every imported dependency');
const compiled = ts.transpileModule(stubbed, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { GET } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const oldFlag = process.env.PHYSI_IDENTITY_PREVIEW;
const restore = () => { if (oldFlag === undefined) delete process.env.PHYSI_IDENTITY_PREVIEW; else process.env.PHYSI_IDENTITY_PREVIEW = oldFlag; delete globalThis.__activitySql; };

test('private activity refuses visitors, without touching storage', { concurrency: false }, async () => {
  try { process.env.PHYSI_IDENTITY_PREVIEW = 'enabled'; globalThis.__activitySql = () => { throw Error('unexpected query'); }; const r = await GET({ actor: null }); assert.equal(r.status, 401); assert.equal(r.headers['Cache-Control'], 'private, no-store, max-age=0'); } finally { restore(); }
});

test('private activity remains behind the preview gate', { concurrency: false }, async () => {
  try { delete process.env.PHYSI_IDENTITY_PREVIEW; globalThis.__activitySql = () => { throw Error('unexpected query'); }; assert.equal((await GET({ actor: 'student-a' })).status, 503); } finally { restore(); }
});

test('activity lookup binds session identity, excludes payload and limits results', { concurrency: false }, async () => {
  try {
    process.env.PHYSI_IDENTITY_PREVIEW = 'enabled';
    let query = '';
    globalThis.__activitySql = (segments, ...params) => {
      query = segments.join('?');
      assert.deepEqual(params, ['student-a']);
      return Promise.resolve([{ id: 'event-1', event_type: 'concept.revisited', evidence_level: 'observed', occurred_at: '2026-12-16T14:00:00Z' }]);
    };
    const r = await GET({ actor: 'student-a', query: { learnerId: 'student-b' } });
    assert.equal(r.status, 200);
    assert.match(query, /WHERE learner_id = \?/);
    assert.match(query, /LIMIT 30/);
    assert.doesNotMatch(query, /SELECT[^]*payload/);
    assert.equal(r.body.events.length, 1);
    assert.equal(r.headers['Cache-Control'], 'private, no-store, max-age=0');
  } finally { restore(); }
});

test('activity database errors stay private', { concurrency: false }, async () => {
  try { process.env.PHYSI_IDENTITY_PREVIEW = 'enabled'; globalThis.__activitySql = () => { throw Error('sensitive SQL failure'); }; const r = await GET({ actor: 'student-a' }); assert.equal(r.status, 503); assert.ok(!JSON.stringify(r.body).includes('sensitive SQL failure')); } finally { restore(); }
});
