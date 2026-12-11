import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { listLearnerOverview, listRecentFeedback } from "@/lib/domains/learners";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }
  const [learners, feedback] = await Promise.all([listLearnerOverview(), listRecentFeedback()]);
  return NextResponse.json({ ok: true, learners, feedback });
}
