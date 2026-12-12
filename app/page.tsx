import Script from "next/script";
import ElmLanding from "@/components/ElmLanding";
import { listPublishedLessons } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

export default async function Home() {
  let lessons: { slug: string; title: string; topic: string }[] = [];
  let dbDown = false;
  try {
    const rows = await listPublishedLessons();
    lessons = rows.map((lesson) => ({
      slug: lesson.slug,
      title: lesson.title,
      topic: lesson.topic ?? "",
    }));
  } catch {
    dbDown = true;
  }

  return (
    <>
      <Script src="/elm/landing.js" strategy="beforeInteractive" />
      <ElmLanding dbDown={dbDown} lessons={lessons} />
    </>
  );
}
