import { NextResponse } from "next/server";
import { chatComplete, aiConfigured, stripUnverified, TUTOR_SYSTEM_RULES, STAGE_GUIDANCE } from "@/lib/ai";
import { getLessonBySlug } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

// Ask the tutor a question about a published lesson, from a specific stage
// of the learning loop. Read-only: the tutor answers, flags what it cannot
// ground, and never writes anything.

const STAGES = new Set(["understand", "explore", "check", "review"]);

export async function POST(req: Request) {
  let body: { slug?: string; question?: string; stage?: string } = {};
  try {
    body = await req.json();
  } catch {}
  const slug = (body.slug || "").trim().slice(0, 140);
  const question = (body.question || "").trim().slice(0, 600);
  const stage = (body.stage || "explore").trim().toLowerCase();
  if (!slug || !question) {
    return NextResponse.json({ ok: false, error: "slug and question are required." }, { status: 400 });
  }
  if (!STAGES.has(stage)) {
    return NextResponse.json({ ok: false, error: "stage must be understand, explore, check or review." }, { status: 400 });
  }

  if (!aiConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "The tutor is not switched on yet. Ask your teacher meanwhile." },
      { status: 503 }
    );
  }

  const lesson = await getLessonBySlug(slug);
  if (!lesson || lesson.status !== "published") {
    return NextResponse.json({ ok: false, error: "Lesson not found." }, { status: 404 });
  }

  const material = [
    `Title: ${lesson.title}`,
    lesson.topic ? `Topic: ${lesson.topic}` : "",
    `Lesson notes:\n${lesson.understand_md}\n${lesson.explore_md}\n${lesson.review_md}`,
    lesson.check_question ? `Check question (for context only — never answer it for the student): ${lesson.check_question}` : "",
  ].filter(Boolean).join("\n");

  const result = await chatComplete([
    { role: "system", content: `${TUTOR_SYSTEM_RULES} ${STAGE_GUIDANCE[stage]}` },
    { role: "user", content: `Lesson material:\n${material}\n\nStudent question: ${question}` },
  ]);

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.message }, { status: result.reason === "not_configured" ? 503 : 502 });
  }

  const cleaned = stripUnverified(result.reply);
  return NextResponse.json({
    ok: true,
    reply: cleaned.text,
    unverified: cleaned.hasUnverified,
  });
}
