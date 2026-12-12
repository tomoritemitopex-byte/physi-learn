import { SkeletonLine } from "@/components/Skeletons";

export default function Loading() {
  return (
    <main className="pageWrap">
      <header className="topbar">
        <span className="brand" aria-hidden="true">
          <span className="brandMark">P</span>
          <span>PHYSI Learn</span>
        </span>
        <span className="ecosystem">Lesson</span>
      </header>

      <section className="lessonHead" aria-busy="true" aria-label="Loading lesson">
        <SkeletonLine width="min(520px, 85%)" tone="night" />
      </section>

      <section className="stageCard" aria-label="Loading lesson content">
        <SkeletonLine width="90px" tone="night" />
        <p className="loadingText">Opening the lesson…</p>
        <div style={{ display: "grid", gap: 12, marginTop: 8 }}>
          <SkeletonLine width="100%" tone="night" />
          <SkeletonLine width="92%" tone="night" />
          <SkeletonLine width="96%" tone="night" />
          <SkeletonLine width="70%" tone="night" />
        </div>
        <ol className="stageTrack" aria-hidden="true">
          {["Understand", "Explore", "Check", "Review"].map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}
