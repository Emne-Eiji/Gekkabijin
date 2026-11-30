export function LoadingSkeleton() {
  return (
    <div className="loading-skeleton" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading demo preview…</span>
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton-grid">
        <div className="skeleton skeleton--card" />
        <div className="skeleton skeleton--card" />
      </div>
    </div>
  );
}
