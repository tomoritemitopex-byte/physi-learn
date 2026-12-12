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
    <main>
      <header className="topbar">
        <Link className="brand focus" href="/" aria-label="PHYSI Learn home">
          <span className="brandMark" aria-hidden="true">P</span>
          <span>PHYSI Learn</span>
        </Link>
        <span className="ecosystem">A PHYSI ecosystem project</span>
      </header>

      <section className="hero">
        <div className="errorCard" role="alert">
          <p className="eyebrow">Something went wrong</p>
          <h1>We could not load this page.</h1>
          <p className="lede">
            The app hit an unexpected problem — usually a connection hiccup. Your progress is safe.
            Check your connection, then try again.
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
        </div>
      </section>
    </main>
  );
}
