import { neon } from "@neondatabase/serverless";

// Returns the Neon query function, or null when no DATABASE_URL is set.
// Callers must handle null (degraded mode: empty lists, disabled writes).
export function getSql() {
  if (!process.env.DATABASE_URL) return null;
  return neon(process.env.DATABASE_URL);
}
