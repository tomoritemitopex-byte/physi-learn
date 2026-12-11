"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Stage = "start" | "understand" | "explore" | "check" | "review";
type SavedProgress = { question: string; stage: Stage; voltage: number; answer: string };

const STORAGE_KEY = "physi_learn_first_lesson";
const stages: Stage[] = ["understand", "explore", "check", "review"];

export default function LessonFlow() {
  const [question, setQuestion] = useState("");
  const [stage, setStage] = useState<Stage>("start");
  const [voltage, setVoltage] = useState(6);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedProgress;
        if (saved.question) setQuestion(saved.question);
        if (stages.includes(saved.stage)) setStage(saved.stage);
        if (saved.voltage === 6 || saved.voltage === 12) setVoltage(saved.voltage);
        if (saved.answer) setAnswer(saved.answer);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready || stage === "start") return;
    const progress: SavedProgress = { question, stage, voltage, answer };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [answer, question, ready, stage, voltage]);

  const lampValues = useMemo(() => {
    const resistance = 6;
    const current = voltage / resistance;
    const power = voltage * current;
    return { current, power };
  }, [voltage]);

  function begin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = question.trim();
    if (cleaned.length < 8) {
      setFeedback("Add a little more detail so the lesson has a clear starting point.");
      return;
    }
    setQuestion(cleaned);
    setFeedback("");
    setStage("understand");
  }

  function checkAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!answer) {
      setFeedback("Choose an answer before continuing.");
      return;
    }
    setFeedback(answer === "four" ? "Correct. Doubling voltage makes power four times larger for the same resistance." : "Not quite. Current doubles too, so power becomes voltage × doubled current: four times larger.");
    setStage("review");
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY);
    setQuestion("");
    setStage("start");
    setVoltage(6);
    setAnswer("");
    setFeedback("");
  }

  return (
    <section className="lesson" aria-labelledby="lesson-title">
      <div className="lessonHead">
        <p className="eyebrow">First guided lesson</p>
        <h2 id="lesson-title">Learn by changing one thing.</h2>
        <p>Try the sample lamp investigation. Your progress stays in this browser and is not sent to PhysiChain.</p>
      </div>

      {stage === "start" && (
        <form className="lessonPanel" onSubmit={begin}>
          <label htmlFor="lesson-question">What do you want to understand?</label>
          <textarea id="lesson-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Why does increasing voltage make a lamp brighter?" rows={4} />
          <button className="primary focus" type="submit">Build my lesson</button>
          <p className="status" aria-live="polite">{feedback}</p>
        </form>
      )}

      {stage !== "start" && (
        <div className="lessonWorkspace">
          <nav className="progress" aria-label="Lesson progress">
            {stages.map((item, index) => <span key={item} className={item === stage ? "current" : ""}>{index + 1}. {item}</span>)}
          </nav>

          {stage === "understand" && (
            <article className="lessonPanel">
              <p className="stageTag">Understand</p>
              <h3>Brightness follows electrical power.</h3>
              <p>A lamp converts electrical power into light and heat. For the same lamp resistance, increasing voltage also increases current. Both changes raise power.</p>
              <p className="formula">Power = voltage × current</p>
              <button className="primary focus" type="button" onClick={() => setStage("explore")}>Explore the example</button>
            </article>
          )}

          {stage === "explore" && (
            <article className="lessonPanel">
              <p className="stageTag">Explore</p>
              <h3>Same 6 Ω lamp, different voltage.</h3>
              <div className="voltageControls" role="group" aria-label="Choose lamp voltage">
                {[6, 12].map((value) => <button key={value} type="button" className={`choice focus ${voltage === value ? "selected" : ""}`} aria-pressed={voltage === value} onClick={() => setVoltage(value)}>{value} V</button>)}
              </div>
              <div className="meterGrid" aria-live="polite">
                <div><span>Current</span><strong>{lampValues.current.toFixed(1)} A</strong></div>
                <div><span>Power</span><strong>{lampValues.power.toFixed(0)} W</strong></div>
                <div><span>Relative brightness</span><strong>{voltage === 6 ? "1×" : "4×"}</strong></div>
              </div>
              <p>Switch between 6 V and 12 V. Notice that current doubles, while power becomes four times larger.</p>
              <button className="primary focus" type="button" onClick={() => { setFeedback(""); setStage("check"); }}>Check my understanding</button>
            </article>
          )}

          {stage === "check" && (
            <form className="lessonPanel" onSubmit={checkAnswer}>
              <p className="stageTag">Check</p>
              <fieldset>
                <legend>If voltage doubles across the same resistance, what happens to power?</legend>
                {[['same','It stays the same'],['double','It doubles'],['four','It becomes four times larger']].map(([value,label]) => (
                  <label className="radio" key={value}><input type="radio" name="answer" value={value} checked={answer === value} onChange={(event) => setAnswer(event.target.value)} /> {label}</label>
                ))}
              </fieldset>
              <button className="primary focus" type="submit">Check answer</button>
              <p className="status" aria-live="polite">{feedback}</p>
            </form>
          )}

          {stage === "review" && (
            <article className="lessonPanel reviewPanel">
              <p className="stageTag">Review</p>
              <h3>{answer === "four" ? "You found the relationship." : "One more pass will make it stick."}</h3>
              <p>{feedback}</p>
              <ul><li>Voltage doubled: 6 V → 12 V</li><li>Current doubled: 1 A → 2 A</li><li>Power quadrupled: 6 W → 24 W</li></ul>
              <div className="actions"><button className="secondary focus" type="button" onClick={() => setStage("explore")}>Explore again</button><button className="primary focus" type="button" onClick={reset}>Start a new lesson</button></div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
