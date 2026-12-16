import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Run explicitly: TEST_DATABASE_URL=<isolated disposable Neon/Postgres database> npm run test:integration
// This suite writes test learner rows, invokes migrations and deletes those test rows.
// Never run against production. No real learner credentials, notes, or share links are used.
const testUrl = process.env.TEST_DATABASE_URL;
function databaseIdentity(raw) {
  const url = new URL(raw);
  return `${url.hostname.toLowerCase()}:${url.port || '5432'}${url.pathname}`;
}
function validateTarget() {
  if (!testUrl) return false;
  const u = new URL(testUrl);
  if (!['postgres:', 'postgresql:'].includes(u.protocol) || !u.hostname || !u.pathname || u.pathname === '/') {
    throw new Error('TEST_DATABASE_URL must point to a dedicated Postgres database');
  }
  if (process.env.DATABASE_URL && databaseIdentity(testUrl) === databaseIdentity(process.env.DATABASE_URL)) {
    throw new Error('Test target matches DATABASE_URL. Refusing to test a live database.');
  }
  if (process.env.PHYSI_ALLOW_TEST_DATABASE !== 'yes') {
    throw new Error('Set PHYSI_ALLOW_TEST_DATABASE=yes to confirm this is an isolated disposable database');
  }
  return true;
}

const canRun = validateTarget();
test('migration 001–003 over isolated Postgres and learner ownership constraints', { skip: !canRun && 'Set TEST_DATABASE_URL and PHYSI_ALLOW_TEST_DATABASE=yes for a real integration run', timeout: 120000 }, async () => {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(testUrl);
  const runMigration = () => {
    const result = spawnSync(process.execPath, ['scripts/migrate.mjs'], {
      cwd: process.cwd(), encoding: 'utf8', timeout: 60000,
      env: { ...process.env, DATABASE_URL: testUrl },
    });
    assert.equal(result.status, 0, `Migration failed: ${result.stderr}\n${result.stdout}`);
  };

  // A fresh disposable database proves the complete HTTP migration path;
  // rerun proves the recorded migrations do not reapply.
  runMigration();
  const names = (await sql`SELECT name FROM physi_learn_migrations`).map(row => row.name);
  for (const name of ['001_init.sql', '002_learner_accounts.sql', '003_identity_events.sql']) {
    assert.ok(names.includes(name), `Missing applied migration ${name}`);
  }
  runMigration();
  const repeated = await sql`SELECT name FROM physi_learn_migrations WHERE name = '003_identity_events.sql'`;
  assert.equal(repeated.length, 1, 'Migration application should be idempotent');

  const marker = randomUUID().slice(0, 8);
  const handleA = `integration-a-${marker}`;
  const handleB = `integration-b-${marker}`;
  const learnerA = randomUUID();
  const learnerB = randomUUID();
  const sessionRef = randomUUID();
  const idem = `integration-${marker}-once`;
  try {
    await sql`INSERT INTO learn_learners (id, handle) VALUES (${learnerA}, ${handleA}), (${learnerB}, ${handleB})`;
    await sql`INSERT INTO learn_identity_events (learner_id, session_ref, event_type, evidence_level, idempotency_key)
      VALUES (${learnerA}, ${sessionRef}, 'question.asked', 'observed', ${idem})`;
    await assert.rejects(
      sql`INSERT INTO learn_identity_events (learner_id, session_ref, event_type, evidence_level, idempotency_key)
        VALUES (${learnerA}, ${sessionRef}, 'question.asked', 'observed', ${idem})`,
      'Duplicate idempotency key must be rejected within one learner'
    );
    await sql`INSERT INTO learn_identity_events (learner_id, session_ref, event_type, evidence_level, idempotency_key)
      VALUES (${learnerB}, ${sessionRef}, 'question.asked', 'observed', ${idem})`;
    const own = await sql`SELECT id FROM learn_identity_events WHERE learner_id = ${learnerA}`;
    const other = await sql`SELECT id FROM learn_identity_events WHERE learner_id = ${learnerB}`;
    assert.equal(own.length, 1);
    assert.equal(other.length, 1);
    assert.notEqual(own[0].id, other[0].id);

    const artifactId = randomUUID();
    await sql`INSERT INTO learn_artifacts (id, learner_id, kind) VALUES (${artifactId}, ${learnerA}, 'explorer_compass')`;
    await assert.rejects(
      sql`INSERT INTO learn_artifact_evolutions (learner_id, artifact_id, from_state, to_state, trigger_ref)
        VALUES (${learnerB}, ${artifactId}, 'seeded', 'developing', ${randomUUID()})`,
      'A learner must not attach evolution to another learner’s artifact'
    );
    await sql`INSERT INTO learn_artifact_evolutions (learner_id, artifact_id, from_state, to_state, trigger_ref)
      VALUES (${learnerA}, ${artifactId}, 'seeded', 'developing', ${randomUUID()})`;

    await assert.rejects(
      sql`INSERT INTO learn_relics (learner_id, title, evidence_level, status)
        VALUES (${learnerA}, 'Integration sample', 'self_reported', 'preserved')`,
      'A preserved relic requires review and preservation timestamps'
    );
    await sql`INSERT INTO learn_relics (learner_id, title, evidence_level, status, reviewed_at, preserved_at)
      VALUES (${learnerA}, 'Integration sample', 'self_reported', 'preserved', now(), now())`;
    const visibleA = await sql`SELECT id FROM learn_relics WHERE learner_id = ${learnerA} AND status = 'preserved'`;
    const visibleB = await sql`SELECT id FROM learn_relics WHERE learner_id = ${learnerB} AND status = 'preserved'`;
    assert.equal(visibleA.length, 1);
    assert.equal(visibleB.length, 0);
  } finally {
    // These new learner rows own all fixtures; FK cascades remove dependent rows.
    await sql`DELETE FROM learn_learners WHERE id IN (${learnerA}, ${learnerB}) AND handle IN (${handleA}, ${handleB})`;
  }
});
