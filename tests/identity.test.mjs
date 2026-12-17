import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Compile the real TypeScript module so this runs with the repo's Node 22 target.
const text = readFileSync(new URL('../lib/identity/events.ts', import.meta.url), 'utf8');
const output = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { learnerEvents, projectArtifact, preserveRelic } = await import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'));
const make = (id, learnerId = 'student-a', type = 'session.progressed', overrides = {}) => ({
  id, learnerId, type, lessonId: 'gst111', sessionId: 'study-1', occurredAt: '2026-12-16T14:00:00Z', idempotencyKey: id, evidence: 'observed',
  data: type === 'session.progressed' ? { fromStage: 'Understand', toStage: 'Explore' } : {}, ...overrides,
});

test('two learners sharing the same lesson have isolated histories', () => {
  const events = [make('a'), make('b','student-b'), make('c')];
  assert.deepEqual(learnerEvents(events, 'student-a').map(e=>e.id), ['a','c']);
  assert.equal(projectArtifact(events, 'student-a').state, 'developing');
  assert.equal(projectArtifact(events, 'student-b').state, 'seeded');
});

test('retries by id or idempotency key do not increase progress', () => {
  const a = make('a');
  const retryKey = make('b','student-a','session.progressed',{ idempotencyKey: 'a' });
  assert.equal(projectArtifact([a,a,retryKey], 'student-a').activityCount, 1);
});

test('invalid event types, evidence, stages, data and timestamps are rejected', () => {
  const invalid = [make('x','student-a','login'), make('y','student-a','question.asked',{ evidence: 'pretend_verified' }), make('z','student-a','session.progressed',{ data: { fromStage: 'Else', toStage: 'Review' } }), make('w','student-a','question.asked',{ data: { shareUrl: 'private-link' } }), make('v','student-a','question.asked',{ occurredAt: 'not-a-date' })];
  assert.equal(learnerEvents(invalid, 'student-a').length, 0);
});

test('wrong answer is not an artifact mastery event', () => {
  const check = make('check','student-a','check.evaluated',{ data: { outcome: 'incorrect' } });
  assert.equal(projectArtifact([check], 'student-a').activityCount, 0);
});

test('relic preservation requires owner, prior review, and deliberate confirmation', () => {
  const base = { id:'r1', learnerId:'student-a', title:'First insight', evidence:'self_reported', triggerIds:['a'], status:'candidate' };
  assert.throws(() => preserveRelic(base, 'student-a', true));
  const reviewed = { ...base, status:'reviewed' };
  assert.throws(() => preserveRelic(reviewed, 'student-b', true), /Forbidden/);
  assert.throws(() => preserveRelic(reviewed, 'student-a', false));
  assert.equal(preserveRelic(reviewed, 'student-a', true).status, 'preserved');
});
