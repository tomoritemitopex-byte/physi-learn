// Versioned PHYSI Learn Postgres DDL. Without DATABASE_URL, CI skips safely.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));

// These checked-in migrations contain ordinary DDL only; no quoted semicolons,
// procedural blocks or multi-line comments. Disallow complex SQL until a proper parser.
function statements(source) {
  const clean = source.split("\n").filter(line => !line.trimStart().startsWith("--")).join("\n");
  const parts = clean.split(";").map(part => part.trim()).filter(Boolean);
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
    name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
  )`;

  // Preserve the old recorded migration name while reading the existing file.
  const migrations = [
    { name: "001_init.sql", file: "schema.sql" },
    { name: "002_learner_accounts.sql", file: "002_learner_accounts.sql" },
    { name: "003_identity_events.sql", file: "003_identity_events.sql" },
    { name: "004_starter_selection.sql", file: "004_starter_selection.sql" },
  ];
  const applied = new Set((await sql`SELECT name FROM physi_learn_migrations`).map(r => r.name));
  for (const { name, file } of migrations) {
    if (applied.has(name)) continue;
    const schema = readFileSync(`${root}database/${file}`, "utf8");
    for (const statement of statements(schema)) await sql.query(statement);
    await sql`INSERT INTO physi_learn_migrations (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`;
    console.log(`migrate: applied ${name}`);
  }
}
main().catch(err => { console.error("migrate failed:", err?.message || err); process.exit(1); });
