"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [department, setDepartment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const url = mode === "signin" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "signin"
          ? { email, password }
          : { email, password, displayName, classLevel, department };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (j.ok) {
        router.push("/");
        router.refresh();
      } else {
        setError(j.error || "Something went wrong — try again.");
      }
    } catch {
      setError("Could not reach the server — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pageWrap">
      <header className="topbar">
        <Link className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </Link>
        <span className="ecosystem">Learner account</span>
      </header>

      <section className="lessonHead">
        <h1>{mode === "signin" ? "Welcome back." : "Keep your progress."}</h1>
      </section>

      <section className="stageCard authCard">
        <div className="authToggle" role="tablist" aria-label="Account mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`authTab ${mode === "signin" ? "current" : ""}`}
            onClick={() => { setMode("signin"); setError(""); }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={`authTab ${mode === "signup" ? "current" : ""}`}
            onClick={() => { setMode("signup"); setError(""); }}
          >
            Create account
          </button>
        </div>

        {mode === "signup" && (
          <>
            <label className="fieldLabel" htmlFor="displayName">Display name</label>
            <input
              id="displayName"
              className="fieldInput focus slim"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Tomori"
              maxLength={40}
            />
            <div className="authRow">
              <span className="authField">
                <label className="fieldLabel" htmlFor="classLevel">Class</label>
                <input
                  id="classLevel"
                  className="fieldInput focus slim"
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  placeholder="SS2"
                  maxLength={20}
                />
              </span>
              <span className="authField">
                <label className="fieldLabel" htmlFor="department">Department</label>
                <input
                  id="department"
                  className="fieldInput focus slim"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Science"
                  maxLength={40}
                />
              </span>
            </div>
          </>
        )}

        <label className="fieldLabel" htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          className="fieldInput focus slim"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@school.ng"
        />

        <label className="fieldLabel" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          className="fieldInput focus slim"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
        />

        <button
          type="button"
          className="primary focus slim"
          onClick={submit}
          disabled={busy || !email.trim() || !password}
        >
          {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>

        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <p className="notice">
          Reading lessons never needs an account. Signing in keeps your progress, streaks and
          future artifacts safe across devices.
        </p>
      </section>
    </main>
  );
}
