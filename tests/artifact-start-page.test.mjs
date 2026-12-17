import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../app/artifact-start/StarterChooser.tsx', import.meta.url), 'utf8');

test('starter tries authenticated API only and reports gated or signed-out states', () => {
  assert.match(source, /fetch\('\/api\/identity\/starter'/);
  assert.match(source, /credentials: 'same-origin'/);
  assert.match(source, /response\.status === 401/);
  assert.match(source, /response\.status === 503/);
  assert.match(source, /if \(!selected \|\| saving \|\| availability !== 'ready' \|\| saved\) return/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie/);
});

test('starter selection is accessible, explicit and does not invent mastery', () => {
  assert.match(source, /aria-pressed=\{active\}/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /disabled=\{!!saved \|\| availability === 'loading'\}/);
  assert.match(source, /not an academic achievement/);
  assert.match(source, /Save my starter/);
});
