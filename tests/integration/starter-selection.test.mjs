import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Explicit opt-in only. This test never touches the normal app database.
const testDb = process.env.TEST_DATABASE_URL;
function identity(value) {
  const u = new URL(value);
  return `${u.hostname.toLowerCase()}:${u.port || '5432'}/${u.pathname.replace(/^\//, '')}`;
}
const optedIn = testDb && process.env.PHYSI_ALLOW_TEST_DATABASE === 'yes';
if (optedIn) {
  const u = new URL(testDb);
  if (!['postgres:', 'postgresql:'].includes(u.protocol) || !u.hostname || u.pathname === '/') throw new Error('Dedicated test database required');
  if (process.env.DATABASE_URL && identity(testDb) === identity(process.env.DATABASE_URL)) throw new Error('Refusing to use the app database');
}

test('starter choice, first-choice-wins, and independent seeded artifacts', {
  skip: !optedIn && 'Requires TEST_DATABASE_URL for a disposable DB and PHYSI_ALLOW_TEST_DATABASE=yes',
  timeout: 120000,
}, async () => {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(testDb);
  const migrate = spawnSync(process.execPath, ['scripts/migrate.mjs'], {
    cwd: process.cwd(), timeout: 60000, encoding: 'utf8', env: { ...process.env, DATABASE_URL: testDb },
  });
  assert.equal(migrate.status, 0, `Migration failed: ${migrate.stderr}\n${migrate.stdout}`);
  const applied = await sql`SELECT name FROM physi_learn_migrations WHERE name = '004_starter_selection.sql'`;
  assert.equal(applied.length, 1);

  const a = randomUUID();
  const b = randomUUID();
  const stamp = randomUUID().slice(0, 8);

  // Same SQL shape as the starter POST route, including the conflict behavior.
  const choose = (owner, kind) => sql`WITH choice AS (
    INSERT INTO learn_starter_choices (learner_id, kind)
    VALUES (${owner}, ${kind})
    ON CONFLICT (learner_id) DO UPDATE SET kind = learn_starter_choices.kind
    RETURNING kind, selected_at
  ), seed AS (
    INSERT INTO learn_artifacts (learner_id, kind, state)
    SELECT ${owner}, kind, 'seeded' FROM choice WHERE true
    ON CONFLICT (learner_id, kind) DO NOTHING
    RETURNING id
  ) SELECT choice.kind, choice.selected_at FROM choice`;

  try {
    await sql`INSERT INTO learn_learners (id, handle) VALUES (${a}, ${`starter-a-${stamp}`}), (${b}, ${`starter-b-${stamp}`})`;
    assert.equal((await choose(a, 'explorer_compass'))[0].kind, 'explorer_compass');
    assert.equal((await choose(a, 'archive_book'))[0].kind, 'explorer_compass');
    assert.equal((await choose(b, 'archive_book'))[0].kind, 'archive_book');
    assert.equal((await choose(a, 'explorer_compass'))[0].kind, 'explorer_compass');

    const aArtifacts = await sql`SELECT kind, state FROM learn_artifacts WHERE learner_id = ${a}`;
    const bArtifacts = await sql`SELECT kind, state FROM learn_artifacts WHERE learner_id = ${b}`;
    assert.deepEqual(aArtifacts.map(r => [r.kind, r.state]), [['explorer_compass','seeded']]);
    assert.deepEqual(bArtifacts.map(r => [r.kind, r.state]), [['archive_book','seeded']]);
    const aChoices = await sql`SELECT kind FROM learn_starter_choices WHERE learner_id = ${a}`;
    const bChoices = await sql`SELECT kind FROM learn_starter_choices WHERE learner_id = ${b}`;
    assert.deepEqual(aChoices.map(r => r.kind), ['explorer_compass']);
    assert.deepEqual(bChoices.map(r => r.kind), ['archive_book']);
  } finally {
    await sql`DELETE FROM learn_learners WHERE id IN (${a}, ${b})`;
  }
});
