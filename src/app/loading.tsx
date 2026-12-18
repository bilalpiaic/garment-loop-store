export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[40vh] max-w-3xl flex-col items-center justify-center gap-4 px-4 py-24">
      <div
        className="h-1 w-40 overflow-hidden rounded-full bg-muted"
        role="status"
        aria-label="Loading"
      >
        <div className="h-full w-1/2 animate-pulse rounded-full bg-champagne/70" />
      </div>
      <p className="text-sm text-muted-foreground">Loading…</p>
    </div>
  );
}
