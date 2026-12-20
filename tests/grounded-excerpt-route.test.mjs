import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const domainRaw = readFileSync(new URL('../lib/domains/groundedExcerpt.ts', import.meta.url), 'utf8');
const domainJs = ts.transpileModule(domainRaw, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const domain = await import('data:text/javascript;base64,' + Buffer.from(domainJs).toString('base64'));
const raw = readFileSync(new URL('../app/api/grounded-excerpt/route.ts', import.meta.url), 'utf8');
const stubbed = raw
  .replace("import { NextResponse } from 'next/server';", "const NextResponse = { json: (body, opts = {}) => ({ body, status: opts.status ?? 200, headers: opts.headers ?? {} }) };")
  .replace("import { learnerIdFromRequest } from '@/lib/session';", 'const learnerIdFromRequest = req => req.actor ?? null;')
  .replace("import { locateEvidence, validateExcerpt } from '@/lib/domains/groundedExcerpt';", 'const { locateEvidence, validateExcerpt } = globalThis.__excerptDomain;');
assert.ok(!/^import /m.test(stubbed));
globalThis.__excerptDomain = domain;
const compiled = ts.transpileModule(stubbed, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { POST } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const origin = 'http://<scrubbed-url-domain>';
const input = { question: 'What is a noun?', excerpt: { consented: true, section: 'GST 111', text: 'A noun names a person, place, or thing.' } };
const req = (actor = 'learner-a', data = input, requestOrigin = origin) => ({
  actor, url: origin + '/api/grounded-excerpt',
  headers: { get: key => ({ origin: requestOrigin, 'content-type': 'application/json' })[key.toLowerCase()] ?? null },
  text: async () => JSON.stringify(data),
});
const previous = process.env.PHYSI_GROUNDED_EXCERPT;
const restore = () => { if (previous === undefined) delete process.env.PHYSI_GROUNDED_EXCERPT; else process.env.PHYSI_GROUNDED_EXCERPT = previous; };

test('unauthenticated requests are denied before reading private content', { concurrency: false }, async () => {
  try { process.env.PHYSI_GROUNDED_EXCERPT = 'enabled'; const r = await POST(req(null)); assert.equal(r.status, 401); assert.equal(r.headers['Cache-Control'], 'private, no-store, max-age=0'); } finally { restore(); }
});
test('feature disabled by default', { concurrency: false }, async () => {
  try { delete process.env.PHYSI_GROUNDED_EXCERPT; assert.equal((await POST(req())).status, 503); } finally { restore(); }
});
test('cross-origin and unconsented excerpts are rejected', { concurrency: false }, async () => {
  try { process.env.PHYSI_GROUNDED_EXCERPT = 'enabled'; assert.equal((await POST(req('learner-a', input, 'http://<scrubbed-url-domain>'))).status, 403); assert.equal((await POST(req('learner-a', { ...input, excerpt: { ...input.excerpt, consented: false } }))).status, 400); } finally { restore(); }
});
test('returns source evidence or an explicit unsupported result without persistence', { concurrency: false }, async () => {
  try {
    process.env.PHYSI_GROUNDED_EXCERPT = 'enabled';
    const supported = await POST(req());
    assert.equal(supported.status, 200); assert.equal(supported.body.result.kind, 'grounded');
    assert.equal(supported.body.result.section, 'GST 111');
    const missing = await POST(req('learner-b', { ...input, question: 'When is the examination timetable?' }));
    assert.equal(missing.body.result.kind, 'unsupported');
  } finally { restore(); }
});
