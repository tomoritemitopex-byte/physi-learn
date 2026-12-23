import { NextResponse } from "next/server";
import { authenticateLearner } from "@/lib/domains/learners";
import { LEARNER_COOKIE, LEARNER_TTL_SECONDS, learnerAuthConfigured, sessionCookieValue } from "@/lib/session";
import { loginRateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!learnerAuthConfigured()) return NextResponse.json({ ok: false, error: "Authentication is not configured." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (loginRateLimited(`learner:${ip}`)) return NextResponse.json({ ok: false, error: "Too many attempts. Try again later." }, { status: 429 });
  let body: { email?: unknown; password?: unknown } = {};
  try { body = await req.json(); } catch {}
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || email.length > 254 || password.length > 1024) return NextResponse.json({ ok: false, error: "Invalid credentials." }, { status: 400 });
  const learner = await authenticateLearner(email, password);
  if (!learner) return NextResponse.json({ ok: false, error: "Email or password did not match." }, { status: 401 });
  const res = NextResponse.json({ ok: true, learner });
  res.cookies.set(LEARNER_COOKIE, sessionCookieValue(learner.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: LEARNER_TTL_SECONDS });
  return res;
}
