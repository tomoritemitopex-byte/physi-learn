import { NextResponse } from "next/server";
import { saveProgress } from "@/lib/domains/learners";

export const dynamic = "force-dynamic";

const STAGES = new Set(["understand", "explore", "check", "review"]);

export async function POST(req: Request) {
  let body: { handle?: string; lessonSlug?: string; stage?: string; checkOk?: boolean } = {};
  try {
    body = await req.json();
  } catch {}
  const handle = (body.handle || "").trim().slice(0, 40);
  if (!handle || !body.lessonSlug || !body.stage || !STAGES.has(body.stage)) {
    return NextResponse.json({ ok: false, error: "handle, lessonSlug and stage are required." }, { status: 400 });
  }
  const ok = await saveProgress({
    handle,
    lessonSlug: body.lessonSlug,
    stage: body.stage,
    checkOk: typeof body.checkOk === "boolean" ? body.checkOk : null,
  });
  return NextResponse.json({ ok, degraded: !ok });
}
