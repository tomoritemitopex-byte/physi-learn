import { createHmac, timingSafeEqual } from "node:crypto";

// Learner session cookie: "<learnerId>.<expiresAt>.<hmac>". Signed with
// AUTH_SECRET (falls back to ADMIN_PASSWORD). 30-day lifetime.

export const LEARNER_COOKIE = "learn_learner";
export const LEARNER_TTL_SECONDS = 60 * 60 * 24 * 30;

function secret(): string {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "";
}

export function learnerAuthConfigured(): boolean {
  return secret() !== "";
}

function sign(learnerId: string, expiresAt: number): string {
  return createHmac("sha256", secret()).update(`${learnerId}.${expiresAt}`).digest("hex");
}

export function sessionCookieValue(learnerId: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + LEARNER_TTL_SECONDS;
  return `${learnerId}.${expiresAt}.${sign(learnerId, expiresAt)}`;
}

export function learnerIdFromToken(token: string | undefined): string | null {
  if (!token || !secret()) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [learnerId, expiresAtRaw, mac] = parts;
  const expiresAt = Number(expiresAtRaw);
  if (!learnerId || !Number.isFinite(expiresAt)) return null;
  const expected = sign(learnerId, expiresAt);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (expiresAt * 1000 < Date.now()) return null;
  return learnerId;
}

export function learnerIdFromRequest(req: Request): string | null {
  const cookie = req.headers.get("cookie") || "";
  const match = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${LEARNER_COOKIE}=`));
  return learnerIdFromToken(
    match ? decodeURIComponent(match.slice(LEARNER_COOKIE.length + 1)) : undefined
  );
}
