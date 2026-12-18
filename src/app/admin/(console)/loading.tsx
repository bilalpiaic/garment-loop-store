export default function AdminLoading() {
  return (
    <div className="space-y-4 p-6" role="status" aria-label="Loading admin">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="h-4 w-72 animate-pulse rounded bg-muted/80" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-lg bg-muted/70" />
        ))}
      </div>
    </div>
  );
}
