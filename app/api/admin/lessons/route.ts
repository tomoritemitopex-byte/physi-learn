import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { createLesson, listLessons } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  const lessons = await listLessons();
  return NextResponse.json({ ok: true, lessons });
}

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  let body: { title?: string; topic?: string } = {};
  try {
    body = await req.json();
  } catch {}
  if (!body.title || !body.title.trim()) {
    return NextResponse.json({ ok: false, error: "Title is required." }, { status: 400 });
  }
  const lesson = await createLesson({
    title: body.title.trim().slice(0, 140),
    topic: (body.topic || "").slice(0, 500),
  });
  if (!lesson) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 501 }
    );
  }
  return NextResponse.json({ ok: true, lesson });
}
