import { SkeletonBar, SkeletonLine } from "@/components/Skeletons";

export default function Loading() {
  return (
    <main>
      <header className="topbar">
        <span className="brand" aria-hidden="true">
          <span className="brandMark">P</span>
          <span>PHYSI Learn</span>
        </span>
        <span className="ecosystem">A PHYSI ecosystem project</span>
      </header>

      <section className="hero" aria-busy="true" aria-label="Loading lessons">
        <div>
          <p className="eyebrow">Loading your lessons…</p>
          <SkeletonLine width="min(560px, 90%)" tone="night" />
          <SkeletonLine width="min(420px, 80%)" tone="night" />
        </div>
        <div className="questionCard">
          <p className="questionCardLabel">Fetching the lesson list</p>
          <ul className="lessonList" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i}>
                <span className="lessonEntry">
                  <SkeletonBar />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
