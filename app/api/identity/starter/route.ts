import { NextResponse } from 'next/server';
import { learnerIdFromRequest } from '@/lib/session';
import { getSql } from '@/lib/db';
import { artifactSeed } from '@/lib/identity/artifactCatalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store, max-age=0' };
const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: PRIVATE });
const enabled = () => process.env.PHYSI_STARTER_SELECTION === 'enabled';

export async function GET(request: Request) {
  const owner = learnerIdFromRequest(request);
  if (!owner) return fail('Sign in before choosing your artifact.', 401);
  if (!enabled()) return fail('Starter selection has not been enabled yet.', 503);
  const sql = getSql();
  if (!sql) return fail('Your collection is temporarily unavailable.', 503);
  try {
    const rows = await sql`SELECT kind, selected_at FROM learn_starter_choices WHERE learner_id = ${owner} LIMIT 1`;
    return NextResponse.json({ ok: true, selection: rows[0] ?? null }, { headers: PRIVATE });
  } catch { return fail('Your collection is temporarily unavailable.', 503); }
}

export async function POST(request: Request) {
  const owner = learnerIdFromRequest(request);
  if (!owner) return fail('Sign in before choosing your artifact.', 401);
  if (!enabled()) return fail('Starter selection has not been enabled yet.', 503);
  // A signed cookie alone does not prevent cross-site submissions.
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return fail('Invalid request origin.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail('JSON required.', 415);
  const size = Number(request.headers.get('content-length'));
  if (Number.isFinite(size) && size > 2048) return fail('Request too large.', 413);
  let body: unknown;
  try { body = await request.json(); } catch { return fail('Invalid request body.', 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Invalid selection.', 400);
  const data = body as Record<string, unknown>;
  if (Object.keys(data).length !== 1 || typeof data.kind !== 'string' || !artifactSeed(data.kind)) return fail('Unknown starter artifact.', 400);
  const sql = getSql();
  if (!sql) return fail('Your collection is temporarily unavailable.', 503);
  try {
    // Atomic first-choice-wins constraint; a second POST never overwrites another selection.
    const inserted = await sql`INSERT INTO learn_starter_choices (learner_id, kind)
      VALUES (${owner}, ${data.kind}) ON CONFLICT (learner_id) DO NOTHING RETURNING kind, selected_at`;
    const selected = inserted[0] ?? (await sql`SELECT kind, selected_at FROM learn_starter_choices WHERE learner_id = ${owner} LIMIT 1`)[0];
    if (!selected) return fail('Your selection could not be saved.', 503);
    return NextResponse.json({ ok: true, selection: selected, created: inserted.length > 0 }, { headers: PRIVATE });
  } catch { return fail('Your selection could not be saved.', 503); }
}
