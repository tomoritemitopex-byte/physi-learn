import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { deleteLesson, getLessonById, updateLesson } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  const lesson = await getLessonById((await ctx.params).id);
  if (!lesson) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  return NextResponse.json({ ok: true, lesson });
}

export async function PUT(req: Request, ctx: Ctx) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {}
  const allowed = [
    "title",
    "topic",
    "understand_md",
    "explore_md",
    "check_question",
    "check_keywords",
    "review_md",
    "status",
  ] as const;
  const input: Record<string, string> = {};
  for (const key of allowed) {
    if (typeof body[key] === "string") input[key] = body[key] as string;
  }
  if (body.status === "published" || body.status === "draft") {
    input.status = body.status as string;
  }
  const lesson = await updateLesson((await ctx.params).id, input);
  if (!lesson) {
    return NextResponse.json(
      { ok: false, error: "Not found or database is not configured." },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true, lesson });
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  const ok = await deleteLesson((await ctx.params).id);
  return NextResponse.json({ ok });
}
