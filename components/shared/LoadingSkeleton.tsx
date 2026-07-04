export function LoadingSkeleton() {
  return (
    <div className="grid gap-4">
      <div className="h-24 animate-pulse rounded-lg bg-white/10" />
      <div className="grid mini-grid gap-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-lg bg-white/10" />
        ))}
      </div>
      <div className="h-28 animate-pulse rounded-lg bg-white/10" />
    </div>
  );
}
