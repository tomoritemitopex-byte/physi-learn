import Link from "next/link";
import ElmLessonFlow, { type ElmLesson } from "@/components/ElmLessonFlow";

// Built-in learning sample: no SQL query, learner data, or migration needed to load.
// This is a practice demonstration, not an assessment or verified achievement.
const sampleLesson: ElmLesson = {
  slug: "sample-circuit-reasoning",
  title: "Why does a lamp get dimmer when resistance increases?",
  topic: "Physics · Circuits",
  understand_md:
    "Imagine a battery pushing electric charge through a lamp. The battery provides a potential difference (voltage), while the circuit's resistance limits the current.\n\nFor a simple resistor at constant voltage, Ohm's law says current = voltage divided by resistance (I = V / R). So increasing resistance while holding voltage fixed reduces current. A real lamp can behave differently because its filament heats up; this is a simplified classroom model.",
  explore_md:
    "Worked example: A 6 V ideal battery drives a circuit with 3 ohms of total resistance. The current is 6 / 3 = 2 A. Suppose total resistance rises to 6 ohms while voltage stays 6 V. The new current is 6 / 6 = 1 A.\n\nTry it yourself: If the resistance rises to 12 ohms, what is the current? Think about how the current changes each time the resistance doubles. You can use the tutor for a hint, but verify its explanation.",
  check_question:
    "At a fixed 6 V, total resistance changes from 3 ohms to 6 ohms. Explain what happens to the current, using Ohm's law.",
  check_keywords: "decreases,halves,half,1 a,1 amp,one amp,6 / 6",
  review_md:
    "Key idea: At constant voltage in an ideal resistive circuit, I = V / R. Doubling resistance halves current. In the example, current falls from 2 A to 1 A.\n\nThis keyword check is only a reflection prompt, not a proof of understanding. Revisit your explanation and try a new value: at 6 V and 12 ohms, the current is 0.5 A.\n\nTake one minute to explain the rule aloud, then return tomorrow and try it without looking.",
};

export default function TryLearningPage() {
  return (
    <main className="pageWrap">
      <header className="topbar">
        <Link className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </Link>
        <span className="ecosystem">Learning sample</span>
      </header>
      <section className="lessonHead">
        <h1>{sampleLesson.title}</h1>
        <p className="notice">Practice sample only. This lesson loads without a database; signing in, tutor requests, feedback and progress may require backend services. No badge, score or verified achievement is issued.</p>
      </section>
      <ElmLessonFlow lesson={sampleLesson} />
      <footer>
        <strong>PHYSI Learn</strong>
        <span>Understand. Explore. Check. Review.</span>
      </footer>
    </main>
  );
}
