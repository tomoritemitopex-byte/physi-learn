import { getSql } from "@/lib/db";

export type Lesson = {
  id: string;
  slug: string;
  title: string;
  topic: string;
  understand_md: string;
  explore_md: string;
  check_question: string;
  check_keywords: string;
  review_md: string;
  status: "draft" | "published";
  updated_at: string;
};

export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || `lesson-${Date.now()}`;
}

export async function listLessons(): Promise<Lesson[]> {
  const sql = getSql();
  if (!sql) return [];
  return (await sql`
    SELECT id, slug, title, topic, understand_md, explore_md, check_question,
           check_keywords, review_md, status, updated_at
    FROM learn_lessons
    ORDER BY updated_at DESC
  `) as unknown as Lesson[];
}

export async function listPublishedLessons(): Promise<Pick<Lesson, "id" | "slug" | "title" | "topic" | "updated_at">[]> {
  const sql = getSql();
  if (!sql) return [];
  return (await sql`
    SELECT id, slug, title, topic, updated_at
    FROM learn_lessons
    WHERE status = 'published'
    ORDER BY updated_at DESC
  `) as unknown as Pick<Lesson, "id" | "slug" | "title" | "topic" | "updated_at">[];
}

export async function getLessonBySlug(slug: string): Promise<Lesson | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    SELECT id, slug, title, topic, understand_md, explore_md, check_question,
           check_keywords, review_md, status, updated_at
    FROM learn_lessons
    WHERE slug = ${slug} AND status = 'published'
    LIMIT 1
  `) as unknown as Lesson[];
  return rows[0] || null;
}

export async function getLessonById(id: string): Promise<Lesson | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    SELECT id, slug, title, topic, understand_md, explore_md, check_question,
           check_keywords, review_md, status, updated_at
    FROM learn_lessons
    WHERE id = ${id}
    LIMIT 1
  `) as unknown as Lesson[];
  return rows[0] || null;
}

export type LessonInput = {
  title: string;
  topic?: string;
  understand_md?: string;
  explore_md?: string;
  check_question?: string;
  check_keywords?: string;
  review_md?: string;
  status?: "draft" | "published";
};

export async function createLesson(input: LessonInput): Promise<Lesson | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    INSERT INTO learn_lessons (slug, title, topic, understand_md, explore_md, check_question, check_keywords, review_md, status)
    VALUES (
      ${slugify(input.title)}, ${input.title}, ${input.topic || ""},
      ${input.understand_md || ""}, ${input.explore_md || ""},
      ${input.check_question || ""}, ${input.check_keywords || ""},
      ${input.review_md || ""}, ${input.status || "draft"}
    )
    RETURNING id, slug, title, topic, understand_md, explore_md, check_question,
              check_keywords, review_md, status, updated_at
  `) as unknown as Lesson[];
  return rows[0] || null;
}

export async function updateLesson(id: string, input: Partial<LessonInput> & { slug?: string }): Promise<Lesson | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    UPDATE learn_lessons SET
      title = COALESCE(${input.title ?? null}, title),
      slug = COALESCE(${input.slug ?? null}, slug),
      topic = COALESCE(${input.topic ?? null}, topic),
      understand_md = COALESCE(${input.understand_md ?? null}, understand_md),
      explore_md = COALESCE(${input.explore_md ?? null}, explore_md),
      check_question = COALESCE(${input.check_question ?? null}, check_question),
      check_keywords = COALESCE(${input.check_keywords ?? null}, check_keywords),
      review_md = COALESCE(${input.review_md ?? null}, review_md),
      status = COALESCE(${input.status ?? null}, status),
      updated_at = now()
    WHERE id = ${id}
    RETURNING id, slug, title, topic, understand_md, explore_md, check_question,
              check_keywords, review_md, status, updated_at
  `) as unknown as Lesson[];
  return rows[0] || null;
}

export async function deleteLesson(id: string): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  const rows = (await sql`
    DELETE FROM learn_lessons WHERE id = ${id} RETURNING id
  `) as unknown as { id: string }[];
  return rows.length > 0;
}
