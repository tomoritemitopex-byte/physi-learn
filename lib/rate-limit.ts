// Best-effort per-instance throttling. Use shared storage for production.
const attempts = new Map<string, { count: number; reset: number }>();
export function loginRateLimited(key: string, limit = 8, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  if (attempts.size > 10000) {
    attempts.forEach((value, entryKey) => {
      if (value.reset <= now) attempts.delete(entryKey);
    });
  }
  const previous = attempts.get(key);
  const current = !previous || previous.reset <= now ? { count: 0, reset: now + windowMs } : previous;
  current.count++;
  attempts.set(key, current);
  return current.count > limit;
}
