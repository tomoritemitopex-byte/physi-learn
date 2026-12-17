import { NextResponse } from 'next/server';
import { learnerIdFromRequest } from '@/lib/session';
import { getSql } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store, max-age=0' };

/** Read-only provenance. Do not return event payload, raw study material, or another account's activity. */
export async function GET(request: Request) {
  const learnerId = learnerIdFromRequest(request);
  if (!learnerId) return NextResponse.json({ ok: false, error: 'Sign in to see your activity.' }, { status: 401, headers: PRIVATE });
  if (process.env.PHYSI_IDENTITY_PREVIEW !== 'enabled') {
    return NextResponse.json({ ok: false, error: 'Learning activity is not yet available.' }, { status: 503, headers: PRIVATE });
  }
  const sql = getSql();
  if (!sql) return NextResponse.json({ ok: false, error: 'Learning activity is temporarily unavailable.' }, { status: 503, headers: PRIVATE });
  try {
    const events = await sql`SELECT id, event_type, evidence_level, occurred_at
      FROM learn_identity_events WHERE learner_id = ${learnerId}
      ORDER BY occurred_at DESC, id DESC LIMIT 30`;
    return NextResponse.json({ ok: true, events }, { headers: PRIVATE });
  } catch {
    return NextResponse.json({ ok: false, error: 'Learning activity is temporarily unavailable.' }, { status: 503, headers: PRIVATE });
  }
}
