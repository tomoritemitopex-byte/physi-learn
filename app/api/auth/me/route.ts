import { NextResponse } from "next/server";
import { getLearnerById } from "@/lib/domains/learners";
import { learnerIdFromRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const learnerId = learnerIdFromRequest(req);
  if (!learnerId) {
    return NextResponse.json({ ok: true, learner: null });
  }
  const learner = await getLearnerById(learnerId);
  return NextResponse.json({ ok: true, learner: learner || null });
}
