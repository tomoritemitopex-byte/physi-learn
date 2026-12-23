import { createHmac, timingSafeEqual } from "node:crypto";

export const LEARNER_COOKIE = "learn_learner";
export const LEARNER_TTL_SECONDS = 60 * 60 * 24 * 7;

function secret(): string {
  return process.env.AUTH_SECRET || "";
}

export function learnerAuthConfigured(): boolean {
  return secret().length >= 32;
}

function sign(learnerId: string, expiresAt: number): string {
  if (!learnerAuthConfigured()) throw new Error("AUTH_SECRET must be at least 32 characters");
  return createHmac("sha256", secret()).update(`${learnerId}.${expiresAt}`).digest("hex");
}

export function sessionCookieValue(learnerId: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + LEARNER_TTL_SECONDS;
  return `${learnerId}.${expiresAt}.${sign(learnerId, expiresAt)}`;
}

export function learnerIdFromToken(token: string | undefined): string | null {
  if (!token || !learnerAuthConfigured() || token.length > 512) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [learnerId, expiresAtRaw, mac] = parts;
  if (!/^[-a-zA-Z0-9_]{1,128}$/.test(learnerId) || !/^\d{1,12}$/.test(expiresAtRaw) || !/^[a-f0-9]{64}$/.test(mac)) return null;
  const expiresAt = Number(expiresAtRaw);
  const now = Math.floor(Date.now() / 1000);
  if (expiresAt <= now || expiresAt > now + LEARNER_TTL_SECONDS) return null;
  const expected = sign(learnerId, expiresAt);
  return timingSafeEqual(Buffer.from(mac), Buffer.from(expected)) ? learnerId : null;
}

export function learnerIdFromRequest(req: Request): string | null {
  const cookie = req.headers.get("cookie") || "";
  const match = cookie.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${LEARNER_COOKIE}=`));
  try {
    return learnerIdFromToken(match ? decodeURIComponent(match.slice(LEARNER_COOKIE.length + 1)) : undefined);
  } catch {
    return null;
  }
}
