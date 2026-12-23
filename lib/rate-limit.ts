// Best-effort per-instance throttling. Deploy a shared Redis/edge limiter for multi-instance production.
const attempts = new Map<string, { count: number; reset: number }>();
export function loginRateLimited(key: string, limit = 8, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  if (attempts.size > 10000) {
    for (const [k, v] of attempts) if (v.reset <= now) attempts.delete(k);
  }
  const previous = attempts.get(key);
  const current = !previous || previous.reset <= now ? { count: 0, reset: now + windowMs } : previous;
  current.count++;
  attempts.set(key, current);
  return current.count > limit;
}
