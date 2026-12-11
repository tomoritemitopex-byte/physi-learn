import { NextResponse } from "next/server";
import { listPublishedLessons } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

export async function GET() {
  const lessons = await listPublishedLessons();
  return NextResponse.json({ ok: true, lessons });
}
