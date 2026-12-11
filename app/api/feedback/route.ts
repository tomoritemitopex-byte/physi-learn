import { NextResponse } from "next/server";
import { saveFeedback } from "@/lib/domains/learners";

export const dynamic = "force-dynamic";

const RATINGS = new Set(["wrong", "unclear", "helpful"]);

export async function POST(req: Request) {
  let body: { handle?: string; lessonSlug?: string; rating?: string; comment?: string } = {};
  try {
    body = await req.json();
  } catch {}
  if (!body.lessonSlug || !body.rating || !RATINGS.has(body.rating)) {
    return NextResponse.json(
      { ok: false, error: "lessonSlug and rating (wrong | unclear | helpful) are required." },
      { status: 400 }
    );
  }
  const ok = await saveFeedback({
    lessonSlug: body.lessonSlug,
    handle: (body.handle || "").trim().slice(0, 40) || null,
    rating: body.rating as "wrong" | "unclear" | "helpful",
    comment: (body.comment || "").slice(0, 1000),
  });
  return NextResponse.json({ ok, degraded: !ok });
}
