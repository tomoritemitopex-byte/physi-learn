"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        setError(j.error || "Sign-in failed.");
        return;
      }
      router.push("/admin");
    } catch {
      setError("Sign-in failed. Try again.");
    } finally {
      setBusy(false);
    }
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

      <section className="adminCard">
        <h1>Admin sign-in</h1>
        <form onSubmit={submit}>
          <label className="fieldLabel" htmlFor="password">Admin password</label>
          <input
            id="password"
            type="password"
            className="fieldInput focus"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button className="primary focus" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          {error && <p className="notice errorText" role="alert">{error}</p>}
        </form>
      </section>
    </main>
  );
}
