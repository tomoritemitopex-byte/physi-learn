import { NextResponse } from "next/server";
import { createLearnerAccount, emailTaken } from "@/lib/domains/learners";
import { LEARNER_COOKIE, LEARNER_TTL_SECONDS, learnerAuthConfigured, sessionCookieValue } from "@/lib/session";
import { loginRateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function POST(req: Request) {
  if (!learnerAuthConfigured()) return NextResponse.json({ ok: false, error: "Authentication is not configured." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (loginRateLimited(`signup:${ip}`, 5)) return NextResponse.json({ ok: false, error: "Too many attempts. Try again later." }, { status: 429 });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch {}
  const field = (name: string) => typeof body[name] === "string" ? body[name] as string : "";
  const email = field("email").trim().toLowerCase();
  const password = field("password");
  const displayName = field("displayName").trim().slice(0, 40);
  if (email.length > 254 || !EMAIL_RE.test(email)) return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  if (password.length < 12 || password.length > 1024) return NextResponse.json({ ok: false, error: "Password must contain 12 to 1024 characters." }, { status: 400 });
  if (!displayName) return NextResponse.json({ ok: false, error: "Add a display name." }, { status: 400 });
  if (await emailTaken(email)) return NextResponse.json({ ok: false, error: "That email already has an account." }, { status: 409 });
  const learner = await createLearnerAccount({ email, password, displayName, classLevel: field("classLevel").trim().slice(0, 20), department: field("department").trim().slice(0, 40) });
  if (!learner) return NextResponse.json({ ok: false, error: "Could not create the account right now." }, { status: 500 });
  const res = NextResponse.json({ ok: true, learner });
  res.cookies.set(LEARNER_COOKIE, sessionCookieValue(learner.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: LEARNER_TTL_SECONDS });
  return res;
}
