import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, checkPassword, sessionToken } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Admin is not configured. Set ADMIN_PASSWORD on the server." },
      { status: 501 }
    );
  }
  let body: { password?: string } = {};
  try {
    body = await req.json();
  } catch {}
  if (!body.password || !checkPassword(body.password)) {
    return NextResponse.json({ ok: false, error: "Wrong password." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, sessionToken() || "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
