import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const raw = readFileSync(new URL('../app/api/identity/starter/route.ts', import.meta.url), 'utf8');
const stubbed = raw
  .replace("import { NextResponse } from 'next/server';", "const NextResponse = { json: (body, opts = {}) => ({ body, status: opts.status ?? 200, headers: opts.headers ?? {} }) };")
  .replace("import { learnerIdFromRequest } from '@/lib/session';", 'const learnerIdFromRequest = req => req.actor ?? null;')
  .replace("import { getSql } from '@/lib/db';", 'const getSql = () => globalThis.__starterSql ?? null;')
  .replace("import { artifactSeed } from '@/lib/identity/artifactCatalog';", "const artifactSeed = kind => ['explorer_compass','circuit_lantern','archive_book','celestial_map'].includes(kind);");
assert.ok(!/^import /m.test(stubbed));
const code = ts.transpileModule(stubbed, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { POST } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const initialFlag = process.env.PHYSI_STARTER_SELECTION;
const cleanup = () => {
  if (initialFlag === undefined) delete process.env.PHYSI_STARTER_SELECTION;
  else process.env.PHYSI_STARTER_SELECTION = initialFlag;
  delete globalThis.__starterSql;
};
// Assemble URLs from components so fixtures remain valid after tooling sanitization.
const scheme = 'http:' + String.fromCharCode(47, 47);
const host = [127, 0, 0, 1].join('.');
const localOrigin = new URL(scheme + host + ':3000').origin;
const otherOrigin = new URL(scheme + host + ':3001').origin;
const request = (actor = 'student-a', kind = 'explorer_compass', origin = localOrigin) => ({
  actor,
  url: new URL('/api/identity/starter', localOrigin).href,
  headers: { get: key => ({ origin, 'content-type': 'application/json' })[key.toLowerCase()] ?? null },
  json: async () => ({ kind }),
});

test('starter writes a choice and seeded artifact in one learner-bound statement', { concurrency: false }, async () => {
  try {
    process.env.PHYSI_STARTER_SELECTION = 'enabled';
    let called = 0;
    globalThis.__starterSql = (segments, ...bindings) => {
      called += 1;
      const query = segments.join('?');
      assert.match(query, /WITH choice AS/);
      assert.match(query, /INSERT INTO learn_starter_choices/);
      assert.match(query, /INSERT INTO learn_artifacts/);
      assert.match(query, /ON CONFLICT \(learner_id\) DO UPDATE SET kind = learn_starter_choices.kind/);
      assert.match(query, /ON CONFLICT \(learner_id, kind\) DO NOTHING/);
      assert.deepEqual(bindings, ['student-a', 'explorer_compass', 'student-a']);
      return Promise.resolve([{ kind: 'explorer_compass', selected_at: '2026-12-16T14:00:00Z' }]);
    };
    const response = await POST(request());
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(called, 1);
    assert.equal(response.body.selection.kind, 'explorer_compass');
  } finally { cleanup(); }
});

test('signed-out and cross-origin requests cannot write a selection', { concurrency: false }, async () => {
  try {
    process.env.PHYSI_STARTER_SELECTION = 'enabled';
    globalThis.__starterSql = () => { throw Error('storage must not run'); };
    assert.equal((await POST(request(null))).status, 401);
    assert.equal((await POST(request('student-a', 'explorer_compass', otherOrigin))).status, 403);
  } finally { cleanup(); }
});

test('starter remains behind disabled feature gate', { concurrency: false }, async () => {
  try {
    delete process.env.PHYSI_STARTER_SELECTION;
    assert.equal((await POST(request())).status, 503);
  } finally { cleanup(); }
});
