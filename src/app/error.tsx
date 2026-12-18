"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[storefront]", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Error</p>
      <h1 className="mt-2 font-serif text-4xl">Something went wrong on the floor</h1>
      <p className="mt-3 text-muted-foreground">
        The page hit an unexpected snag. Try again, or return to the shop.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button className="h-11 px-6" onClick={() => reset()}>
          Try again
        </Button>
        <Button className="h-11 px-6" variant="outline" render={<Link href="/shop" />}>
          Browse products
        </Button>
      </div>
    </div>
  );
}
