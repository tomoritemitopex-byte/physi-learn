// Pure slug helper — no database, no framework imports, safe to property-test
// directly (TOM-32).
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || `lesson-${Date.now()}`;
}
