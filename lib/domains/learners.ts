import { getSql } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/passwords";

// Learner identity is a self-chosen handle stored in the browser (MVP,
// no passwords). Progress and feedback are stored per handle. Nothing
// here is ever written to PhysiChain.

export type LearnerAccount = {
  id: string;
  handle: string;
  email: string;
  display_name: string;
  class_level: string;
  department: string;
};

function randomHandle(base: string): string {
  const clean = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
  return `${clean || "learner"}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function emailTaken(email: string): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  const rows = (await sql`
    SELECT 1 FROM learn_learners WHERE lower(email) = ${email.toLowerCase()} LIMIT 1
  `) as unknown as unknown[];
  return rows.length > 0;
}

export async function createLearnerAccount(input: {
  email: string;
  password: string;
  displayName: string;
  classLevel?: string;
  department?: string;
}): Promise<LearnerAccount | null> {
  const sql = getSql();
  if (!sql) return null;
  const handle = randomHandle(input.displayName);
  const rows = (await sql`
    INSERT INTO learn_learners (handle, email, password_hash, display_name, class_level, department)
    VALUES (${handle}, ${input.email.toLowerCase()}, ${hashPassword(input.password)},
            ${input.displayName}, ${input.classLevel || ""}, ${input.department || ""})
    RETURNING id, handle, email, display_name, class_level, department
  `) as unknown as LearnerAccount[];
  return rows[0] || null;
}

export async function authenticateLearner(
  email: string,
  password: string
): Promise<LearnerAccount | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    SELECT id, handle, email, password_hash, display_name, class_level, department
    FROM learn_learners WHERE lower(email) = ${email.toLowerCase()} LIMIT 1
  `) as unknown as (LearnerAccount & { password_hash: string })[];
  const row = rows[0];
  if (!row || !row.password_hash) return null;
  if (!verifyPassword(password, row.password_hash)) return null;
  const { password_hash: _ignored, ...account } = row;
  return account;
}

export async function getLearnerById(id: string): Promise<LearnerAccount | null> {
  const sql = getSql();
  if (!sql) return null;
  const rows = (await sql`
    SELECT id, handle, email, display_name, class_level, department
    FROM learn_learners WHERE id = ${id} LIMIT 1
  `) as unknown as LearnerAccount[];
  return rows[0] || null;
}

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
