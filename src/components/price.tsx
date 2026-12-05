"use client";

import { formatMoney, type Currency } from "@/lib/money";
import { usePreferenceStore } from "@/store/store";
import { cn } from "@/lib/utils";

export function Price({
  amountPkr,
  compareAtPkr,
  className,
  emphasizeSale = true,
}: {
  amountPkr: number;
  compareAtPkr?: number;
  className?: string;
  emphasizeSale?: boolean;
}) {
  const currency = usePreferenceStore((state) => state.currency);
  const onSale = Boolean(compareAtPkr && compareAtPkr > amountPkr);

  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5", className)}>
      {onSale ? (
        <>
          <span
            className={cn(
              "font-semibold tabular-nums tracking-tight",
              emphasizeSale && "text-olive",
            )}
          >
            {formatMoney(amountPkr, currency)}
          </span>
          <span className="text-[0.85em] font-normal tabular-nums text-muted-foreground line-through">
            {formatMoney(compareAtPkr!, currency)}
          </span>
        </>
      ) : (
        <span className="tabular-nums tracking-tight">{formatMoney(amountPkr, currency)}</span>
      )}
    </span>
  );
}

export function Money({ amountPkr, currency }: { amountPkr: number; currency?: Currency }) {
  const stored = usePreferenceStore((state) => state.currency);
  return <>{formatMoney(amountPkr, currency ?? stored)}</>;
}

export function salePercentOff(amountPkr: number, compareAtPkr?: number) {
  if (!compareAtPkr || compareAtPkr <= amountPkr) return null;
  return Math.round(((compareAtPkr - amountPkr) / compareAtPkr) * 100);
}
