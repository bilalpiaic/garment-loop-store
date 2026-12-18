"use client";

import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global]", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-full bg-background font-sans text-foreground antialiased">
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Error</p>
          <h1 className="mt-2 font-serif text-4xl">Something went wrong</h1>
          <p className="mt-3 text-muted-foreground">
            The store could not recover this page. Please try again.
          </p>
          <button
            type="button"
            className="btn-lux btn-shimmer mt-8 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground"
            onClick={() => reset()}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
