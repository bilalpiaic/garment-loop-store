"use client";

import { useMemo } from "react";
import { MessageCircle } from "lucide-react";
import { useCartStore } from "@/store/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { isWhatsAppConfigured, normalizeWhatsAppDigits } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

/** Floating WhatsApp help CTA — clears sticky bag / ATC on phone. */
export function WhatsAppFab({
  whatsapp,
  siteName = "GarmentLoop",
  className,
}: {
  whatsapp?: string | null;
  siteName?: string;
  className?: string;
}) {
  const hydrated = useHydrated();
  const items = useCartStore((state) => state.items);
  const bagCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  if (!isWhatsAppConfigured(whatsapp)) return null;

  const digits = normalizeWhatsAppDigits(whatsapp);
  const brand = siteName.trim() || "GarmentLoop";
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(
    `Hi ${brand} — I have a question about sizing / an order.`,
  )}`;

  // Clear sticky ATC (~4.5rem) and/or bag bar (~4.75rem) on phone; desktop stays cornered.
  const clearSticky =
    hydrated && bagCount > 0
      ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6"
      : "bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6";

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      className={cn(
        "fixed right-3 z-[45] flex size-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_-12px_rgba(14,22,18,0.55)] transition hover:scale-[1.04] hover:bg-[#1ebe57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive sm:right-5 sm:size-[3.25rem]",
        clearSticky,
        className,
      )}
    >
      <MessageCircle className="size-6 fill-current" aria-hidden />
    </a>
  );
}
