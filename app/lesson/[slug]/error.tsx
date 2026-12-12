"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="pageWrap">
      <header className="topbar">
        <Link className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </Link>
        <span className="ecosystem">Lesson</span>
      </header>

      <section className="stageCard" role="alert">
        <h2>This lesson would not open.</h2>
        <p>
          Usually a connection hiccup — your progress on other lessons is safe. Check your
          connection, then try again.
        </p>
        <div className="errorActions">
          <button type="button" className="primary focus slim retryButton" onClick={reset}>
            Try again
          </button>
          <Link className="secondary focus slim errorLink" href="/">
            Back to lessons
          </Link>
        </div>
        {error.digest && <p className="notice monoDim">Reference: {error.digest}</p>}
      </section>
    </main>
  );
}
