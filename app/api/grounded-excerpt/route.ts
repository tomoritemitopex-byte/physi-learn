import { NextResponse } from 'next/server';
import { learnerIdFromRequest } from '@/lib/session';
import { locateEvidence, validateExcerpt } from '@/lib/domains/groundedExcerpt';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store, max-age=0' };
const fail = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status, headers: PRIVATE });

// Stateless pilot: caller sends an explicitly consented excerpt on each request.
// Nothing is saved. This is evidence lookup, not a generative tutor or persistence API.
export async function POST(request: Request) {
  const learnerId = learnerIdFromRequest(request);
  if (!learnerId) return fail('Sign in to use your private excerpt.', 401);
  if (process.env.PHYSI_GROUNDED_EXCERPT !== 'enabled') return fail('Excerpt tutoring is not enabled yet.', 503);
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return fail('Invalid request origin.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail('JSON required.', 415);
  const length = Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length > 8192) return fail('Request too large.', 413);
  let data: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > 8192) return fail('Request too large.', 413);
    data = JSON.parse(raw);
  } catch { return fail('Invalid JSON.', 400); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Invalid request.', 400);
  const body = data as Record<string, unknown>;
  if (Object.keys(body).sort().join(',') !== 'excerpt,question') return fail('Invalid request.', 400);
  if (typeof body.question !== 'string' || body.question.trim().length < 4 || body.question.length > 500) return fail('Invalid question.', 400);
  const excerpt = validateExcerpt(learnerId, body.excerpt);
  if (!excerpt) return fail('A consented, valid excerpt is required.', 400);
  const result = locateEvidence(learnerId, excerpt, body.question);
  // Never echo raw excerpt or request body in error responses.
  if (result.kind === 'forbidden') return fail('Access denied.', 403);
  return NextResponse.json({ ok: true, result }, { headers: PRIVATE });
}
