import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

// System status for the admin dashboard: what the school needs configured.
// Booleans and counts only — secret values never leave the server.

export type SystemStatus = {
  database_url_set: boolean;
  database_connected: boolean;
  admin_password_set: boolean;
  ai_url_set: boolean;
  ai_key_set: boolean;
  ai_model_set: boolean;
  lessons_total: number | null;
  lessons_published: number | null;
  learners_total: number | null;
};

export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }

  const status: SystemStatus = {
    database_url_set: !!process.env.DATABASE_URL,
    database_connected: false,
    admin_password_set: !!process.env.ADMIN_PASSWORD,
    ai_url_set: !!process.env.AI_API_URL,
    ai_key_set: !!process.env.AI_API_KEY,
    ai_model_set: !!process.env.AI_MODEL,
    lessons_total: null,
    lessons_published: null,
    learners_total: null,
  };

  const sql = getSql();
  if (sql) {
    try {
      await sql`SELECT 1`;
      status.database_connected = true;
      const lessonRows = (await sql`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'published')::int AS published
        FROM learn_lessons`) as { total: number; published: number }[];
      const learnerRows = (await sql`
        SELECT count(*)::int AS total FROM learn_learners`) as { total: number }[];
      const l = lessonRows[0];
      const n = learnerRows[0];
      status.lessons_total = l?.total ?? 0;
      status.lessons_published = l?.published ?? 0;
      status.learners_total = n?.total ?? 0;
    } catch {
      status.database_connected = false;
    }
  }

  return NextResponse.json({ ok: true, system: status });
}
