import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const raw = readFileSync(new URL('../lib/domains/groundedExcerpt.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { validateExcerpt, locateEvidence, feedbackForCheck } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const make = (actor = 'learner-a') => validateExcerpt(actor, { consented: true, section: 'GST 111 / nouns', text: 'A noun names a person, place, or thing. Verbs describe actions.' });

test('explicit consent and server-owned actor are required', () => {
  assert.equal(validateExcerpt('learner-a', { consented: false, section: 'x', text: 'A fact.' }), null);
  assert.equal(validateExcerpt('', { consented: true, section: 'x', text: 'A fact.' }), null);
  assert.equal(validateExcerpt('learner-a', { consented: true, learnerId: 'learner-b', section: 'x', text: 'A fact.' }), null);
  assert.equal(validateExcerpt('learner-a', { consented: true, section: 'x', text: 'https://<scrubbed-url-domain>/private' }), null);
});
test('different learners cannot retrieve another learner excerpt', () => {
  const source = make();
  assert.equal(locateEvidence('learner-b', source, 'What does a noun name?').kind, 'forbidden');
  assert.equal(locateEvidence('learner-a', source, 'What does a noun name?').kind, 'grounded');
});
test('grounded evidence cites exact source section; missing answer is honest', () => {
  const source = make();
  const result = locateEvidence('learner-a', source, 'What is a noun?');
  assert.equal(result.kind, 'grounded');
  assert.equal(result.section, 'GST 111 / nouns');
  assert.match(result.evidence, /A noun names/);
  const missing = locateEvidence('learner-a', source, 'When is the examination timetable?');
  assert.equal(missing.kind, 'unsupported');
  assert.match(missing.message, /does not support/);
});
test('incorrect check offers correction without inventing a grade', () => {
  assert.match(feedbackForCheck(false).message, /Revisit/);
  assert.equal(feedbackForCheck(true).stage, 'Review');
});
