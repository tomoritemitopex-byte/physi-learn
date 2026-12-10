import LessonFlow from "./LessonFlow";

const steps = [
  { number: "01", title: "Understand", copy: "Start with the exact question, note or idea that is not making sense yet." },
  { number: "02", title: "Explore", copy: "Work through a visual example and change one assumption at a time." },
  { number: "03", title: "Check", copy: "Answer a short question that tests the idea, not just memory." },
  { number: "04", title: "Review", copy: "See what clicked, what needs another pass and where to continue." },
] as const;

export default function Home() {
  return (
    <main>
      <header className="topbar">
        <a className="brand focus" href="#top" aria-label="PHYSI Learn home"><span className="brandMark" aria-hidden="true">P</span><span>PHYSI Learn</span></a>
        <a className="ecosystem focus" href="#guided-lesson">Try a lesson</a>
      </header>

      <section id="top" className="hero" aria-labelledby="hero-title">
        <div><p className="eyebrow">Learning that starts with your question</p><h1 id="hero-title">Make the difficult part make sense.</h1><p className="lede">Bring a course note, a problem or one confusing idea. PHYSI Learn guides you through understanding, exploration, a quick check and a useful review.</p></div>
        <div className="questionCard"><h2>Start with a working example.</h2><p>Investigate why a lamp gets brighter when voltage increases, then check whether the relationship makes sense.</p><a className="primary focus buttonLink" href="#guided-lesson">Open the lesson</a><p className="notice">AI explanations can be wrong. Check important work against your course material or lecturer.</p></div>
      </section>

      <section id="learning-loop" className="loop" aria-labelledby="loop-title">
        <div className="sectionHeading"><p className="eyebrow">One clear learning loop</p><h2 id="loop-title">From unsure to able to explain it.</h2></div>
        <div className="stepGrid">{steps.map((step) => <article className="step" key={step.number}><span className="stepNumber">{step.number}</span><h3>{step.title}</h3><p>{step.copy}</p></article>)}</div>
      </section>

      <div id="guided-lesson"><LessonFlow /></div>

      <section className="boundary" aria-labelledby="boundary-title">
        <div><p className="eyebrow">Built for learning first</p><h2 id="boundary-title">The lesson works without the blockchain.</h2></div>
        <div className="boundaryCopy"><p>Your questions, notes and answers stay in this browser and stay out of PhysiChain. A future verified achievement may be recorded only with a clear, deliberate action.</p><button className="secondary focus" type="button">Report an incorrect explanation</button></div>
      </section>

      <footer><strong>PHYSI Learn</strong><span>Learn first. Verify carefully. Record only what matters.</span></footer>
    </main>
  );
}
