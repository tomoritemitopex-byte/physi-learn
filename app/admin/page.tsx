"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type LessonRow = {
  id: string;
  slug: string;
  title: string;
  status: string;
  updated_at: string;
};

type LearnerRow = {
  handle: string;
  lessons_started: number;
  lessons_completed: number;
  last_active: string | null;
};

type FeedbackRow = {
  lesson_title: string;
  handle: string | null;
  rating: string;
  comment: string;
  created_at: string;
};

type SystemStatus = {
  database_url_set: boolean;
  database_connected: boolean;
  admin_password_set: boolean;
  ai_url_set: boolean;
  ai_key_set: boolean;
  ai_model_set: boolean;
  lessons_total: number | null;
  lessons_published: number | null;
  learners_total: number | null;
};

type StatusRow = {
  label: string;
  ok: boolean;
  hint: string;
};

function statusRows(s: SystemStatus): StatusRow[] {
  const aiReady = s.ai_url_set && s.ai_key_set && s.ai_model_set;
  return [
    {
      label: "Database — Neon Postgres",
      ok: s.database_url_set && s.database_connected,
      hint: s.database_url_set
        ? "DATABASE_URL is set but the ledger did not answer — check the connection string, then redeploy."
        : "Set DATABASE_URL on Vercel (Production + Preview), then redeploy.",
    },
    {
      label: "Admin password",
      ok: s.admin_password_set,
      hint: "Set ADMIN_PASSWORD on Vercel (Production + Preview), then redeploy.",
    },
    {
      label: "AI tutor — provider",
      ok: aiReady,
      hint: "Set AI_API_URL, AI_API_KEY and AI_MODEL on Vercel when you want the AI tutor (TOM-12).",
    },
  ];
}

export default function AdminPage() {
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [learners, setLearners] = useState<LearnerRow[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [l, o, sys] = await Promise.all([
      fetch("/api/admin/lessons", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/admin/learners", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/admin/system", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    ]);
    if (l?.ok) setLessons(l.lessons);
    if (o?.ok) {
      setLearners(o.learners);
      setFeedback(o.feedback);
    }
    if (sys?.ok) setSystem(sys.system);
    if ((l && !l.ok && l.error?.includes("not configured")) || (o && !o.ok && o.error?.includes("not configured"))) {
      setDegraded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle }),
      });
      const j = await res.json();
      if (j.ok) {
        setNewTitle("");
        await load();
        window.location.href = `/admin/lessons/${j.lesson.id}`;
      }
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(row: LessonRow) {
    const status = row.status === "published" ? "draft" : "published";
    await fetch(`/api/admin/lessons/${row.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await load();
  }

  async function remove(row: LessonRow) {
    if (!window.confirm(`Delete "${row.title}"? This cannot be undone.`)) return;
    await fetch(`/api/admin/lessons/${row.id}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="pageWrap">
      <header className="topbar">
        <a className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </a>
        <span className="ecosystem">Admin</span>
      </header>

      {degraded && (
        <div className="adminCard">
          <h1>Database is not configured</h1>
          <p>
            Set <code>DATABASE_URL</code> in the server environment and run{" "}
            <code>npm run migrate</code>, then reload.
          </p>
        </div>
      )}

      {system && (
        <section className="adminCard" aria-labelledby="system-title">
          <h2 id="system-title">System status</h2>
          <p className="notice">
            What this school runs on. Values never leave the server — only whether each thing is set.
          </p>
          <ul className="statusList">
            {statusRows(system).map((row) => (
              <li key={row.label} className="statusRow">
                <span className={`tag ${row.ok ? "tagLime" : "tagCoral"}`}>{row.ok ? "configured" : "missing"}</span>
                <div>
                  <strong>{row.label}</strong>
                  {!row.ok && <p>{row.hint}</p>}
                </div>
              </li>
            ))}
          </ul>
          <p className="monoDim">
            {system.lessons_total === null
              ? "Ledger counts unavailable."
              : `${system.lessons_published}/${system.lessons_total} lessons published · ${system.learners_total} learners enrolled`}
          </p>
        </section>
      )}

      <section className="adminCard" aria-labelledby="lessons-title">
        <h2 id="lessons-title">Lessons</h2>
        <form className="newLessonRow" onSubmit={createLesson}>
          <input
            className="fieldInput focus"
            placeholder="New lesson title — e.g. Why voltage drives current"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            aria-label="New lesson title"
          />
          <button className="primary focus slim" type="submit" disabled={busy || !newTitle.trim()}>
            {busy ? "Creating…" : "Create"}
          </button>
        </form>

        {lessons.length === 0 ? (
          <p className="notice">No lessons yet. Create the first one above.</p>
        ) : (
          <table className="adminTable">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link className="focus lessonLink" href={`/admin/lessons/${row.id}`}>
                      {row.title}
                    </Link>
                    <span className="monoDim"> /{row.slug}</span>
                  </td>
                  <td>
                    <span className={`tag ${row.status === "published" ? "tagLime" : "tagDim"}`}>{row.status}</span>
                  </td>
                  <td className="monoDim">{new Date(row.updated_at).toISOString().slice(0, 10)}</td>
                  <td className="actionRow">
                    <button className="secondary focus slim" type="button" onClick={() => togglePublish(row)}>
                      {row.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                    <button className="danger slim focus" type="button" onClick={() => remove(row)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="adminCard" aria-labelledby="learners-title">
        <h2 id="learners-title">Learners</h2>
        {learners.length === 0 ? (
          <p className="notice">No learner activity yet.</p>
        ) : (
          <table className="adminTable">
            <thead>
              <tr>
                <th scope="col">Handle</th>
                <th scope="col">Started</th>
                <th scope="col">Completed</th>
                <th scope="col">Last active</th>
              </tr>
            </thead>
            <tbody>
              {learners.map((row) => (
                <tr key={row.handle}>
                  <td>@{row.handle}</td>
                  <td className="tnum">{row.lessons_started}</td>
                  <td className="tnum">{row.lessons_completed}</td>
                  <td className="monoDim">
                    {row.last_active ? new Date(row.last_active).toISOString().slice(0, 16).replace("T", " ") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="adminCard" aria-labelledby="feedback-title">
        <h2 id="feedback-title">Recent feedback</h2>
        {feedback.length === 0 ? (
          <p className="notice">No feedback yet.</p>
        ) : (
          <ul className="feedbackList">
            {feedback.map((row, i) => (
              <li key={i}>
                <span className={`tag ${row.rating === "helpful" ? "tagLime" : row.rating === "wrong" ? "tagCoral" : "tagDim"}`}>
                  {row.rating}
                </span>{" "}
                <strong>{row.lesson_title}</strong>
                {row.handle ? <span className="monoDim"> · @{row.handle}</span> : null}
                {row.comment ? <p>{row.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
