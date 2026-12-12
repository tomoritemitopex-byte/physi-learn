"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Lesson = {
  id: string;
  slug: string;
  title: string;
  topic: string;
  understand_md: string;
  explore_md: string;
  check_question: string;
  check_keywords: string;
  review_md: string;
  status: string;
};

export default function LessonEditorPage({ params }: { params: { id: string } }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftMsg, setDraftMsg] = useState("");

  useEffect(() => {
    fetch(`/api/admin/lessons/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setLesson(j.lesson);
        else setNotFound(true);
      })
      .catch(() => setNotFound(true));
  }, [params.id]);

  function set<K extends keyof Lesson>(key: K, value: Lesson[K]) {
    setLesson((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function draftFromTopic() {
    if (!lesson || !lesson.topic.trim()) {
      setDraftMsg("Write the topic first — the tutor drafts from it.");
      return;
    }
    setDrafting(true);
    setDraftMsg("");
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: lesson.topic }),
      });
      const j = await res.json();
      if (j.ok) {
        setLesson((prev) => (prev ? { ...prev, ...j.draft } : prev));
        setDraftMsg(j.unverified
          ? "Draft ready — it flagged parts it could not ground in real sources. Read every line before saving."
          : "Draft ready. Read every line before saving — you publish it, not the tutor.");
      } else {
        setDraftMsg(j.error || "Drafting failed.");
      }
    } catch {
      setDraftMsg("Drafting failed — could not reach the tutor.");
    } finally {
      setDrafting(false);
    }
  }

  async function save(status?: "draft" | "published") {
    if (!lesson) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/lessons/${lesson.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: lesson.title,
          topic: lesson.topic,
          understand_md: lesson.understand_md,
          explore_md: lesson.explore_md,
          check_question: lesson.check_question,
          check_keywords: lesson.check_keywords,
          review_md: lesson.review_md,
          ...(status ? { status } : {}),
        }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        setError(j.error || "Save failed.");
        return;
      }
      setLesson(j.lesson);
      setSavedAt(new Date().toLocaleTimeString());
    } finally {
      setSaving(false);
    }
  }

  if (notFound) {
    return (
      <main className="pageWrap">
        <header className="topbar">
          <a className="brand focus" href="/admin" aria-label="Back to admin">
            <span className="brandMark" aria-hidden="true">P</span>
            <span>PHYSI Learn</span>
          </a>
          <span className="ecosystem">Admin</span>
        </header>
        <section className="adminCard">
          <h1>Lesson not found</h1>
          <p>
            It may have been deleted. <Link className="focus" href="/admin">Back to admin.</Link>
          </p>
        </section>
      </main>
    );
  }

  if (!lesson) {
    return (
      <main className="pageWrap">
        <p className="notice">Loading…</p>
      </main>
    );
  }

  return (
    <main className="pageWrap">
      <header className="topbar">
        <a className="brand focus" href="/admin" aria-label="Back to admin">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </a>
        <span className="ecosystem">Editing · {lesson.status}</span>
      </header>

      <section className="adminCard">
        <div className="editorHead">
          <h1>{lesson.title}</h1>
          <span className="monoDim">/{lesson.slug}</span>
        </div>

        <div className="draftRow">
          <button type="button" className="secondary focus slim" onClick={draftFromTopic} disabled={drafting}>
            {drafting ? "Drafting…" : "✦ Draft from topic"}
          </button>
          <span className="monoDim">
            The tutor writes a draft from the topic above. It never saves or publishes — you do.
          </span>
        </div>
        {draftMsg && <p className="notice">{draftMsg}</p>}

        <div className="editorGrid">
          <label className="fieldLabel" htmlFor="title">Title</label>
          <input id="title" className="fieldInput focus" value={lesson.title}
            onChange={(e) => set("title", e.target.value)} />

          <label className="fieldLabel" htmlFor="topic">Topic</label>
          <input id="topic" className="fieldInput focus" value={lesson.topic}
            onChange={(e) => set("topic", e.target.value)}
            placeholder="e.g. Ohm's law — what voltage actually does" />

          <label className="fieldLabel" htmlFor="understand">1 · Understand</label>
          <textarea id="understand" className="fieldInput focus tall" value={lesson.understand_md}
            onChange={(e) => set("understand_md", e.target.value)}
            placeholder="The short explanation of the idea, in plain words." />

          <label className="fieldLabel" htmlFor="explore">2 · Explore</label>
          <textarea id="explore" className="fieldInput focus tall" value={lesson.explore_md}
            onChange={(e) => set("explore_md", e.target.value)}
            placeholder="A worked example. What should the learner try changing?" />

          <label className="fieldLabel" htmlFor="check">3 · Check question</label>
          <textarea id="check" className="fieldInput focus" value={lesson.check_question}
            onChange={(e) => set("check_question", e.target.value)}
            placeholder="One question that tests understanding, not memory." />

          <label className="fieldLabel" htmlFor="keywords">Check keywords (comma-separated)</label>
          <input id="keywords" className="fieldInput focus" value={lesson.check_keywords}
            onChange={(e) => set("check_keywords", e.target.value)}
            placeholder="e.g. voltage, push, potential difference" />

          <label className="fieldLabel" htmlFor="review">4 · Review</label>
          <textarea id="review" className="fieldInput focus tall" value={lesson.review_md}
            onChange={(e) => set("review_md", e.target.value)}
            placeholder="What to revisit, and where to go next." />
        </div>

        <div className="actionRow">
          <button className="secondary focus slim" type="button" disabled={saving} onClick={() => save("draft")}>
            Save draft
          </button>
          <button className="primary focus slim" type="button" disabled={saving} onClick={() => save("published")}>
            Save &amp; publish
          </button>
          {lesson.status === "published" && (
            <Link className="focus viewLink" href={`/lesson/${lesson.slug}`} target="_blank">
              View lesson →
            </Link>
          )}
          {savedAt && <span className="monoDim">Saved at {savedAt}</span>}
          {error && <span className="errorText" role="alert">{error}</span>}
        </div>
      </section>
    </main>
  );
}
