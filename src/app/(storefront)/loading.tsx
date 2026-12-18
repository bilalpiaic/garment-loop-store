export default function StorefrontLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12" role="status" aria-label="Loading page">
      <div className="h-3 w-24 animate-pulse rounded bg-muted" />
      <div className="mt-4 h-10 max-w-md animate-pulse rounded bg-muted" />
      <div className="mt-3 h-4 max-w-xl animate-pulse rounded bg-muted/80" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="aspect-[3/4] animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted/80" />
          </div>
        ))}
      </div>
    </div>
  );
}
