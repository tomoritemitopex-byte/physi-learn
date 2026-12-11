import Link from "next/link";
import { notFound } from "next/navigation";
import LessonFlow from "@/components/LessonFlow";
import { getLessonBySlug } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: { slug: string } }) {
  let lesson = null;
  try {
    lesson = await getLessonBySlug(params.slug);
  } catch {
    lesson = null;
  }
  if (!lesson) notFound();

  return (
    <main className="pageWrap">
      <header className="topbar">
        <Link className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </Link>
        <span className="ecosystem">{lesson.topic || "Lesson"}</span>
      </header>

      <section className="lessonHead">
        <h1>{lesson.title}</h1>
      </section>

      <LessonFlow
        lesson={{
          slug: lesson.slug,
          title: lesson.title,
          topic: lesson.topic,
          understand_md: lesson.understand_md,
          explore_md: lesson.explore_md,
          check_question: lesson.check_question,
          check_keywords: lesson.check_keywords,
          review_md: lesson.review_md,
        }}
      />

      <footer>
        <strong>PHYSI Learn</strong>
        <span>Learn first. Verify carefully. Record only what matters.</span>
      </footer>
    </main>
  );
}
