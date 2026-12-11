import { createHmac, timingSafeEqual } from "node:crypto";

// Single-admin auth. ADMIN_PASSWORD is the shared secret and doubles as
// the HMAC key for the session cookie. No database needed for admin auth.
export const ADMIN_COOKIE = "learn_admin";

function password(): string | null {
  return process.env.ADMIN_PASSWORD || null;
}

export function adminConfigured(): boolean {
  return password() !== null;
}

export function checkPassword(candidate: string): boolean {
  const expected = password();
  if (!expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sessionToken(): string | null {
  const expected = password();
  if (!expected) return null;
  return createHmac("sha256", expected).update("physi-learn-admin-session-v1").digest("hex");
}

export function checkSessionToken(token: string | undefined): boolean {
  const expected = sessionToken();
  if (!expected || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isAdminRequest(req: Request): boolean {
  const cookie = req.headers.get("cookie") || "";
  const match = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ADMIN_COOKIE}=`));
  return checkSessionToken(match ? decodeURIComponent(match.slice(ADMIN_COOKIE.length + 1)) : undefined);
}
