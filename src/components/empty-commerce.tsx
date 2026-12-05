import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EmptyCommerce({
  title,
  description,
  ctaHref = "/shop",
  ctaLabel = "Shop all",
  secondaryHref,
  secondaryLabel,
  className,
}: {
  title: string;
  description?: string;
  ctaHref?: string;
  ctaLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border border-border/55 bg-[color:var(--cream)]/35 px-5 py-10 text-center sm:px-8 sm:py-12",
        className,
      )}
    >
      <p className="font-serif text-xl tracking-tight text-ink sm:text-2xl">{title}</p>
      {description ? (
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{description}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button
          className="btn-lux h-10 rounded-none bg-primary px-5 text-sm text-primary-foreground hover:bg-[color:var(--olive-jewel)] sm:rounded-sm"
          render={<Link href={ctaHref} />}
        >
          {ctaLabel}
        </Button>
        {secondaryHref && secondaryLabel ? (
          <Button
            variant="outline"
            className="btn-lux h-10 rounded-none border-border px-5 text-sm sm:rounded-sm"
            render={<Link href={secondaryHref} />}
          >
            {secondaryLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
