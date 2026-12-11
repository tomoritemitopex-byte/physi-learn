import { getSql } from "@/lib/db";

// Learner identity is a self-chosen handle stored in the browser (MVP,
// no passwords). Progress and feedback are stored per handle. Nothing
// here is ever written to PhysiChain.

export type LearnerOverview = {
  handle: string;
  lessons_started: number;
  lessons_completed: number;
  last_active: string | null;
};

export async function upsertLearner(handle: string): Promise<string | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    INSERT INTO learn_learners (handle) VALUES (${handle})
    ON CONFLICT (handle) DO UPDATE SET handle = EXCLUDED.handle
    RETURNING id
  `) as unknown as { id: string }[];
  return rows[0]?.id || null;
}

export async function saveProgress(input: {
  handle: string;
  lessonSlug: string;
  stage: string;
  checkOk: boolean | null;
}): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  const learnerId = await upsertLearner(input.handle);
  if (!learnerId) return false;
  const lesson = (await sql`
    SELECT id FROM learn_lessons WHERE slug = ${input.lessonSlug} LIMIT 1
  `) as unknown as { id: string }[];
  if (!lesson[0]) return false;
  await sql`
    INSERT INTO learn_progress (learner_id, lesson_id, stage, check_ok)
    VALUES (${learnerId}, ${lesson[0].id}, ${input.stage}, ${input.checkOk})
    ON CONFLICT (learner_id, lesson_id)
    DO UPDATE SET stage = EXCLUDED.stage, check_ok = EXCLUDED.check_ok, updated_at = now()
  `;
  return true;
}

export async function listLearnerOverview(): Promise<LearnerOverview[]> {
  const sql = getSql();
  if (!sql) return [];
  return (await sql`
    SELECT l.handle,
           COUNT(p.id)::int AS lessons_started,
           COUNT(p.id) FILTER (WHERE p.check_ok = true)::int AS lessons_completed,
           MAX(p.updated_at)::text AS last_active
    FROM learn_learners l
    LEFT JOIN learn_progress p ON p.learner_id = l.id
    GROUP BY l.id, l.handle
    ORDER BY MAX(p.updated_at) DESC NULLS LAST
    LIMIT 100
  `) as unknown as LearnerOverview[];
}

export type FeedbackRow = {
  lesson_title: string;
  handle: string | null;
  rating: string;
  comment: string;
  created_at: string;
};

export async function listRecentFeedback(limit = 25): Promise<FeedbackRow[]> {
  const sql = getSql();
  if (!sql) return [];
  return (await sql`
    SELECT les.title AS lesson_title, f.handle, f.rating, f.comment, f.created_at::text
    FROM learn_feedback f
    JOIN learn_lessons les ON les.id = f.lesson_id
    ORDER BY f.created_at DESC
    LIMIT ${limit}
  `) as unknown as FeedbackRow[];
}

export async function saveFeedback(input: {
  lessonSlug: string;
  handle: string | null;
  rating: "wrong" | "unclear" | "helpful";
  comment: string;
}): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  const lesson = (await sql`
    SELECT id FROM learn_lessons WHERE slug = ${input.lessonSlug} LIMIT 1
  `) as unknown as { id: string }[];
  if (!lesson[0]) return false;
  await sql`
    INSERT INTO learn_feedback (lesson_id, handle, rating, comment)
    VALUES (${lesson[0].id}, ${input.handle}, ${input.rating}, ${input.comment})
  `;
  return true;
}
