import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { chatComplete, aiConfigured, stripUnverified, TUTOR_SYSTEM_RULES } from "@/lib/ai";

export const dynamic = "force-dynamic";

// Admin lesson drafting: topic in, a lesson DRAFT out. The tutor never
// writes to the database and never publishes — the admin reviews, edits
// and saves it themselves.

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  if (!aiConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Tutor not configured. Set AI_API_URL, AI_API_KEY and AI_MODEL on the server, then redeploy." },
      { status: 503 }
    );
  }

  let body: { topic?: string; level?: string } = {};
  try {
    body = await req.json();
  } catch {}
  const topic = (body.topic || "").trim().slice(0, 300);
  if (!topic) {
    return NextResponse.json({ ok: false, error: "topic is required." }, { status: 400 });
  }
  const level = (body.level || "SS2").trim().slice(0, 20);

  const prompt = [
    `Draft a short lesson for a Nigerian ${level} student on the topic: "${topic}".`,
    "Return ONLY valid JSON (no markdown fences) with exactly these keys:",
    `title (string, max 100 chars),`,
    `understand_md (markdown, ~250 words: explain the idea from zero, use one everyday Nigerian example),`,
    `explore_md (markdown, ~200 words: one worked example or thought experiment the student can try),`,
    `check_question (string: one question whose answer appears in understand_md or explore_md),`,
    `check_keywords (comma-separated keywords that appear in a correct answer to check_question),`,
    `review_md (markdown, ~150 words: recap plus two revision questions).`,
  ].join("\n");

  const result = await chatComplete([
    { role: "system", content: TUTOR_SYSTEM_RULES },
    { role: "user", content: prompt },
  ], { maxTokens: 1200, temperature: 0.4 });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.message }, { status: result.reason === "not_configured" ? 503 : 502 });
  }

  const cleaned = stripUnverified(result.reply);
  const jsonText = cleaned.text.replace(/^```(?:json)?/m, "").replace(/```$/m, "").trim();
  let draft;
  try {
    draft = JSON.parse(jsonText);
  } catch {
    return NextResponse.json(
      { ok: false, error: "The tutor's draft was not valid JSON. Try again or draft by hand." },
      { status: 502 }
    );
  }

  const fields = ["title", "understand_md", "explore_md", "check_question", "check_keywords", "review_md"] as const;
  const safe: Record<string, string> = { topic };
  for (const f of fields) {
    safe[f] = typeof draft?.[f] === "string" ? String(draft[f]).slice(0, 20000) : "";
  }
  if (!safe.title || !safe.understand_md) {
    return NextResponse.json({ ok: false, error: "The tutor's draft was incomplete. Try again." }, { status: 502 });
  }

  return NextResponse.json({ ok: true, draft: safe, unverified: cleaned.hasUnverified });
}
