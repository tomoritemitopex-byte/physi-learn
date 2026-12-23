import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, checkPassword, sessionToken } from "@/lib/admin";
import { loginRateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminConfigured()) return NextResponse.json({ ok: false, error: "Admin is not configured." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (loginRateLimited(`admin:${ip}`, 5)) return NextResponse.json({ ok: false, error: "Too many attempts. Try again later." }, { status: 429 });
  let body: { password?: unknown } = {};
  try { body = await req.json(); } catch {}
  if (typeof body.password !== "string" || body.password.length > 1024 || !checkPassword(body.password)) return NextResponse.json({ ok: false, error: "Wrong password." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, sessionToken() || "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 });
  return res;
}
