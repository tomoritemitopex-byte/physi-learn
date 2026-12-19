// Applies database/001_init.sql onward idempotently (everything is IF NOT EXISTS)
// and records the applied version. Skips gracefully without DATABASE_URL
// so CI builds never need a database.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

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

  const MIGRATIONS = ["001_init.sql", "002_learner_accounts.sql"];

  const applied = new Set(
    (await sql`SELECT name FROM physi_learn_migrations`).map((r) => r.name)
  );

  for (const name of MIGRATIONS) {
    if (applied.has(name)) continue;
    const schema = readFileSync(`${root}database/${name}`, "utf8");
    await sql(schema);
    await sql`INSERT INTO physi_learn_migrations (name) VALUES (${name})
      ON CONFLICT (name) DO NOTHING`;
    console.log(`migrate: applied ${name}`);
  }
}

main().catch((err) => {
  console.error("migrate failed:", err?.message || err);
  process.exit(1);
});
