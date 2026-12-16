import { NextResponse } from "next/server";
import { learnerIdFromRequest } from "@/lib/session";
import { getSql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store, max-age=0" };

// Read-only prototype: no new accounts, writes, source imports or blockchain traffic.
// This returns empty records when enabled but no artifacts exist.
export async function GET(request: Request) {
  const learnerId = learnerIdFromRequest(request);
  if (!learnerId) {
    return NextResponse.json({ ok: false, error: "Sign in to see your collection." }, { status: 401, headers: PRIVATE });
  }
  if (process.env.PHYSI_IDENTITY_PREVIEW !== "enabled") {
    return NextResponse.json({ ok: false, error: "Private identity collection is not enabled yet." }, { status: 503, headers: PRIVATE });
  }
  const sql = getSql();
  if (!sql) {
    return NextResponse.json({ ok: false, error: "Learning history is temporarily unavailable." }, { status: 503, headers: PRIVATE });
  }
  try {
    const [artifacts, relics] = await Promise.all([
      sql`SELECT id, kind, state, rule_version, created_at, updated_at
          FROM learn_artifacts WHERE learner_id = ${learnerId} ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT id, title, status, evidence_level, is_hidden, created_at, preserved_at
          FROM learn_relics WHERE learner_id = ${learnerId} AND is_hidden = false AND status = 'preserved'
          ORDER BY preserved_at DESC LIMIT 50`,
    ]);
    return NextResponse.json({ ok: true, artifacts, relics }, { headers: PRIVATE });
  } catch {
    // Missing migration, database outage, or other query failure. Never leak raw SQL or data.
    return NextResponse.json({ ok: false, error: "Collection unavailable. Please try again later." }, { status: 503, headers: PRIVATE });
  }
}
