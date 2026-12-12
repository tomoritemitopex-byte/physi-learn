import { NextResponse } from "next/server";
import { authenticateLearner } from "@/lib/domains/learners";
import { LEARNER_COOKIE, LEARNER_TTL_SECONDS, sessionCookieValue } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { email?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {}

  const email = (body.email || "").trim();
  const password = body.password || "";
  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "Email and password are required." }, { status: 400 });
  }

  const learner = await authenticateLearner(email, password);
  if (!learner) {
    return NextResponse.json(
      { ok: false, error: "Email or password did not match." },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ ok: true, learner });
  res.cookies.set(LEARNER_COOKIE, sessionCookieValue(learner.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: LEARNER_TTL_SECONDS,
  });
  return res;
}
