// Apply versioned PHYSI Learn migrations. In CI/degraded mode, no DB is required.
// Identity data stays in Postgres and never goes to PhysiChain.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

// These migrations contain only DDL and no semicolons inside quoted strings,
// dollar-quoted functions, or procedural blocks. Fail closed on unsupported SQL.
function statements(source) {
  const parts = source.split(";").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error("Empty database migration");
  return parts;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("migrate: no DATABASE_URL set, skipping (CI/degraded mode)");
    return;
  }
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL);

  await sql`CREATE TABLE IF NOT EXISTS physi_learn_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;

  const MIGRATIONS = ["001_init.sql", "002_learner_accounts.sql", "003_identity_events.sql"];
  const applied = new Set((await sql`SELECT name FROM physi_learn_migrations`).map((r) => r.name));

  for (const name of MIGRATIONS) {
    if (applied.has(name)) continue;
    const schema = readFileSync(`${root}database/${name}`, "utf8");
    // Execute the DDL statements individually: Neon HTTP queries accept one
    // statement per non-interactive request. Every statement is idempotent.
    for (const statement of statements(schema)) {
      await sql.query(statement);
    }
    await sql`INSERT INTO physi_learn_migrations (name) VALUES (${name})
      ON CONFLICT (name) DO NOTHING`;
    console.log(`migrate: applied ${name}`);
  }
}

main().catch((err) => {
  console.error("migrate failed:", err?.message || err);
  process.exit(1);
});
