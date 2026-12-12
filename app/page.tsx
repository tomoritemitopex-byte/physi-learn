import Link from "next/link";
import RetryButton from "@/components/RetryButton";
import { listPublishedLessons } from "@/lib/domains/lessons";

export const dynamic = "force-dynamic";

const steps = [
  { number: "01", title: "Understand", copy: "Start with the exact question, note or idea that is not making sense yet." },
  { number: "02", title: "Explore", copy: "Work through a visual example and change one assumption at a time." },
  { number: "03", title: "Check", copy: "Answer a short question that tests the idea, not just memory." },
  { number: "04", title: "Review", copy: "See what clicked, what needs another pass and where to continue." },
] as const;

export default async function Home() {
  let lessons: { id: string; slug: string; title: string; topic: string }[] = [];
  let dbDown = false;
  try {
    lessons = await listPublishedLessons();
  } catch {
    dbDown = true;
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand focus" href="#top" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </a>
        <span className="ecosystem">A PHYSI ecosystem project</span>
      </header>

      <section id="top" className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">Learning that starts with your question</p>
        <h1 id="hero-title">Make the difficult part make sense.</h1>
        <p className="lede">
          Bring a course note, a problem or one confusing idea. PHYSI Learn guides you through understanding,
          exploration, a quick check and a useful review.
        </p>
        <div className="questionCard">
          <p className="questionCardLabel">Start from a published lesson</p>
          {dbDown ? (
            <div className="errorPanel" role="alert">
              <p className="errorPanelTitle">The lesson library is not responding right now.</p>
              <p className="notice">
                This is usually a connection hiccup — nothing is lost. Check your connection, then try again.
              </p>
              <RetryButton />
            </div>
          ) : lessons.length === 0 ? (
            <p className="notice">
              No lessons published yet. Once an admin publishes lessons they will appear here.
            </p>
          ) : (
            <ul className="lessonList">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link className="focus lessonEntry" href={`/lesson/${lesson.slug}`}>
                    <span>{lesson.title}</span>
                    {lesson.topic ? <span className="monoDim">{lesson.topic}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="notice">AI explanations can be wrong. Check important work against your course material or lecturer.</p>
        </div>
      </section>

      <section id="learning-loop" className="loop" aria-labelledby="loop-title">
        <div className="sectionHeading">
          <p className="eyebrow">One clear learning loop</p>
          <h2 id="loop-title">From unsure to able to explain it.</h2>
        </div>
        <div className="stepGrid">
          {steps.map((step) => (
            <article className="step" key={step.number}>
              <span className="stepNumber">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="boundary" aria-labelledby="boundary-title">
        <div>
          <p className="eyebrow">Built for learning first</p>
          <h2 id="boundary-title">The lesson works without the blockchain.</h2>
        </div>
        <div className="boundaryCopy">
          <p>Your questions, notes and answers stay out of PhysiChain. A future verified achievement may be recorded only with a clear, deliberate action.</p>
          <button className="secondary focus" type="button">Report an incorrect explanation</button>
        </div>
      </section>

      <footer>
        <strong>PHYSI Learn</strong>
        <span>Learn first. Verify carefully. Record only what matters.</span>
      </footer>
    </main>
  );
}
