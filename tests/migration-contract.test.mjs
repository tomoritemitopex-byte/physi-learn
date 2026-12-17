import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Offline contract checks; not substitutes for real isolated Postgres integration tests.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const runner = read('scripts/migrate.mjs');
const ddl = read('database/003_identity_events.sql');
const starter = read('database/004_starter_selection.sql');

test('all versioned migrations resolve to checked-in SQL files', () => {
  const matches = [...runner.matchAll(/\{ name: "(\d{3}_[^"\n]+\.sql)", file: "([^"\n]+\.sql)" \}/g)];
  assert.deepEqual(matches.map(m => m[1]), [
    '001_init.sql', '002_learner_accounts.sql', '003_identity_events.sql', '004_starter_selection.sql'
  ]);
  for (const [, , file] of matches) {
    assert.ok(existsSync(new URL(`../database/${file}`, import.meta.url)), `Missing migration source: ${file}`);
  }
});

test('identity storage binds events, artifacts and relics to learner accounts', () => {
  for (const table of ['learn_identity_events', 'learn_artifacts', 'learn_artifact_evolutions', 'learn_relics']) {
    const start = ddl.indexOf(`CREATE TABLE IF NOT EXISTS ${table} (`);
    assert.ok(start >= 0, `Missing ${table}`);
    const block = ddl.slice(start, ddl.indexOf('\n);', start) + 3);
    assert.match(block, /learner_id uuid NOT NULL REFERENCES learn_learners\(id\) ON DELETE CASCADE/);
  }
  assert.match(ddl, /UNIQUE \(learner_id, idempotency_key\)/);
  assert.match(ddl, /FOREIGN KEY \(artifact_id, learner_id\) REFERENCES learn_artifacts\(id, learner_id\)/);
  assert.match(ddl, /status <> 'preserved' OR \(reviewed_at IS NOT NULL AND preserved_at IS NOT NULL\)/);
});

test('starter choice has one record per learner and a fixed catalog', () => {
  assert.match(starter, /learner_id uuid PRIMARY KEY REFERENCES learn_learners\(id\) ON DELETE CASCADE/);
  for (const id of ['explorer_compass', 'circuit_lantern', 'archive_book', 'celestial_map']) {
    assert.ok(starter.includes(`'${id}'`), `Missing ${id}`);
  }
  assert.doesNotMatch(starter, /raw_notes|private_answer|onedrive_url/i);
});

test('migration runner never opens the database without DATABASE_URL', () => {
  assert.match(runner, /if \(!process\.env\.DATABASE_URL\)/);
  assert.match(runner, /if \(applied\.has\(name\)\) continue/);
  assert.match(runner, /INSERT INTO physi_learn_migrations/);
});
