import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../app/artifact-start/StarterChooser.tsx', import.meta.url), 'utf8');
test('starter choice is preview only, with no account writes or fabricated progress', () => {
  assert.match(source, /Design preview only/);
  assert.match(source, /not saved to your account/);
  assert.match(source, /proposeStarterSelection\(selected\)/);
  assert.doesNotMatch(source, /fetch\s*\(|localStorage|sessionStorage|document\.cookie/);
});
test('selection is controlled and accessible', () => {
  assert.match(source, /aria-pressed=\{active\}/);
  assert.match(source, /disabled=\{!selected \|\| confirmed\}/);
  assert.match(source, /aria-live="polite"/);
});
