import { NextResponse } from "next/server";
import { createLearnerAccount, emailTaken } from "@/lib/domains/learners";
import { LEARNER_COOKIE, LEARNER_TTL_SECONDS, sessionCookieValue } from "@/lib/session";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: {
    email?: string;
    password?: string;
    displayName?: string;
    classLevel?: string;
    department?: string;
  } = {};
  try {
    body = await req.json();
  } catch {}

  const email = (body.email || "").trim();
  const password = body.password || "";
  const displayName = (body.displayName || "").trim().slice(0, 40);

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ ok: false, error: "Password needs at least 8 characters." }, { status: 400 });
  }
  if (!displayName) {
    return NextResponse.json({ ok: false, error: "Add a display name." }, { status: 400 });
  }
  if (await emailTaken(email)) {
    return NextResponse.json(
      { ok: false, error: "That email already has an account — sign in instead." },
      { status: 409 }
    );
  }

  const learner = await createLearnerAccount({
    email,
    password,
    displayName,
    classLevel: (body.classLevel || "").trim().slice(0, 20),
    department: (body.department || "").trim().slice(0, 40),
  });
  if (!learner) {
    return NextResponse.json(
      { ok: false, error: "Could not create the account right now — try again." },
      { status: 500 }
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
