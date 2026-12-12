export function SkeletonBar({ tone = "paper" }: { tone?: "paper" | "night" }) {
  return <span className={`skeleton skeleton--${tone}`} aria-hidden="true" />;
}

export function SkeletonLine({ width, tone = "paper" }: { width?: string; tone?: "paper" | "night" }) {
  return (
    <span
      className={`skeleton skeleton--${tone}`}
      style={width ? { width } : undefined}
      aria-hidden="true"
    />
  );
}
