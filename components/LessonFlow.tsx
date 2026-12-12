"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

export type LessonData = {
  slug: string;
  title: string;
  topic: string;
  understand_md: string;
  explore_md: string;
  check_question: string;
  check_keywords: string;
  review_md: string;
};

const STAGES = ["Understand", "Explore", "Check", "Review"] as const;
type Stage = (typeof STAGES)[number];

function AskTutor({ slug, stage }: { slug: string; stage: Stage }) {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  async function ask() {
    if (!question.trim()) return;
    setBusy(true);
    setError("");
    setReply("");
    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, stage: stage.toLowerCase(), question: question.slice(0, 600) }),
      });
      const j = await res.json();
      if (j.ok) {
        setReply(j.reply);
        setUnverified(!!j.unverified);
      } else {
        setError(j.error || "The tutor could not answer right now.");
      }
    } catch {
      setError("Could not reach the tutor.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="secondary focus slim askToggle" onClick={() => setOpen(true)}>
        ✦ Ask the tutor
      </button>
    );
  }
  return (
    <div className="askBox">
      <label className="fieldLabel" htmlFor={`ask-${slug}`}>Ask about this lesson</label>
      <textarea
        id={`ask-${slug}`}
        className="fieldInput focus"
        rows={2}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="e.g. why does the current drop if resistance rises?"
        maxLength={600}
      />
      <button type="button" className="primary focus slim" onClick={ask} disabled={busy || !question.trim()}>
        {busy ? "Thinking…" : "Ask"}
      </button>
      {error && <p role="alert" className="notice">{error}</p>}
      {reply && (
        <div role="status" className="askReply">
          {unverified && (
            <p className="notice">Parts of this answer go beyond the lesson — verify them with your coursemates or teacher.</p>
          )}
          {reply.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function LearnerHandle({ onHandle }: { onHandle: (h: string) => void }) {
  const [handle, setHandle] = useState("");
  const [editing, setEditing] = useState(false);
  const [account, setAccount] = useState<{ handle: string; display_name: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && j.learner) {
          setAccount({ handle: j.learner.handle, display_name: j.learner.display_name });
          onHandle(j.learner.handle);
        }
      })
      .catch(() => {});
    try {
      const raw = localStorage.getItem("physi_learn_handle");
      if (raw) setHandle(raw);
      else setEditing(true);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setAccount(null);
    try {
      localStorage.removeItem("physi_learn_handle");
    } catch {}
    setEditing(true);
    onHandle("");
  }

  if (account) {
    return (
      <span className="handleChip">
        Learning as <strong>@{account.handle}</strong> · signed in
        <button type="button" className="focus slim signOutLink" onClick={signOut}>
          Sign out
        </button>
      </span>
    );
  }

  function save() {
    const clean = handle.trim().replace(/^@/, "").slice(0, 40);
    if (!clean) return;
    try {
      localStorage.setItem("physi_learn_handle", clean);
    } catch {}
    setHandle(clean);
    setEditing(false);
    onHandle(clean);
  }

  if (!editing) {
    return (
      <span className="handleChip">
        <button type="button" className="focus" onClick={() => setEditing(true)}>
          Learning as @{handle}
        </button>
        <Link className="focus signInLink" href="/login">
          Sign in to keep progress
        </Link>
      </span>
    );
  }
  return (
    <span className="handleChip editing">
      <label htmlFor="handle" className="monoDim">your handle</label>
      <input
        id="handle"
        className="fieldInput focus slim"
        value={handle}
        onChange={(e) => setHandle(e.target.value)}
        placeholder="e.g. tomori"
        maxLength={40}
      />
      <button type="button" className="primary focus slim" onClick={save} disabled={!handle.trim()}>
        Save
      </button>
      <Link className="focus signInLink" href="/login">
        or sign in
      </Link>
    </span>
  );
}

function report(handle: string, slug: string, stage: Stage, checkOk: boolean | null) {
  fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ handle, lessonSlug: slug, stage, checkOk }),
  }).catch(() => {});
}

export default function LessonFlow({ lesson }: { lesson: LessonData }) {
  const [stageIndex, setStageIndex] = useState(0);
  const [handle, setHandle] = useState("");
  const [answer, setAnswer] = useState("");
  const [checkResult, setCheckResult] = useState<null | boolean>(null);

  const keywords = useMemo(
    () =>
      lesson.check_keywords
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    [lesson.check_keywords]
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem("physi_learn_handle");
      if (raw) setHandle(raw);
    } catch {}
  }, []);

  const stage = STAGES[stageIndex];

  function goTo(next: number) {
    setStageIndex(next);
    if (handle) report(handle, lesson.slug, STAGES[next], null);
  }

  function submitCheck() {
    const normalized = answer.trim().toLowerCase();
    const ok = keywords.some((k) => normalized.includes(k));
    setCheckResult(ok);
    if (handle) report(handle, lesson.slug, "Check", ok);
  }

  return (
    <div className="lessonFlow">
      <div className="lessonMeta">
        <LearnerHandle onHandle={setHandle} />
      </div>

      <ol className="stageTrack" aria-label="Lesson stages">
        {STAGES.map((s, i) => (
          <li key={s} aria-current={i === stageIndex ? "step" : undefined}
            className={i === stageIndex ? "current" : i < stageIndex ? "done" : ""}>
            {s}
          </li>
        ))}
      </ol>

      {stage === "Understand" && (
        <section className="stageCard" aria-labelledby="understand-h">
          <h2 id="understand-h">Understand</h2>
          {lesson.understand_md.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {!lesson.understand_md && <p className="notice">This part has not been written yet.</p>}
        </section>
      )}

      {stage === "Explore" && (
        <section className="stageCard" aria-labelledby="explore-h">
          <h2 id="explore-h">Explore</h2>
          {lesson.explore_md.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {!lesson.explore_md && <p className="notice">This part has not been written yet.</p>}
          <AskTutor slug={lesson.slug} stage={stage} />
        </section>
      )}

      {stage === "Check" && (
        <section className="stageCard" aria-labelledby="check-h">
          <h2 id="check-h">Check</h2>
          <p className="checkQuestion">{lesson.check_question}</p>
          <label className="fieldLabel" htmlFor="answer">Your answer</label>
          <textarea id="answer" className="fieldInput focus" rows={3} value={answer}
            onChange={(e) => setAnswer(e.target.value)} />
          <button type="button" className="primary focus slim" onClick={submitCheck} disabled={!answer.trim()}>
            Check my answer
          </button>
          {checkResult !== null && (
            <p role="status" className={checkResult ? "okText" : "retryText"}>
              {checkResult
                ? "Good — that touches the right idea. Move on to Review."
                : "Not quite there yet. Re-read the Understand step and try again — you can also mark the lesson unhelpful below."}
            </p>
          )}
          {!lesson.check_question && <p className="notice">No check question in this lesson yet.</p>}
          <AskTutor slug={lesson.slug} stage={stage} />
        </section>
      )}

      {stage === "Review" && (
        <section className="stageCard" aria-labelledby="review-h">
          <h2 id="review-h">Review</h2>
          {lesson.review_md.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {!lesson.review_md && <p className="notice">No review notes for this lesson yet.</p>}
          <div className="feedbackRow" aria-label="Rate this lesson">
            <span className="monoDim">Was this lesson:</span>
            {(["helpful", "unclear", "wrong"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className="secondary focus slim"
                onClick={() => {
                  fetch("/api/feedback", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ handle, lessonSlug: lesson.slug, rating: r }),
                  }).catch(() => {});
                }}
              >
                {r}
              </button>
            ))}
          </div>
          <AskTutor slug={lesson.slug} stage={stage} />
        </section>
      )}

      <div className="stageNav">
        <button type="button" className="secondary focus slim" disabled={stageIndex === 0}
          onClick={() => goTo(stageIndex - 1)}>
          ← Back
        </button>
        <span className="monoDim">{stageIndex + 1} / 4</span>
        <button type="button" className="primary focus slim" disabled={stageIndex === STAGES.length - 1}
          onClick={() => goTo(stageIndex + 1)}>
          Next →
        </button>
      </div>

      <p className="notice">AI explanations can be wrong. Check important work against your course material or lecturer.</p>
    </div>
  );
}
