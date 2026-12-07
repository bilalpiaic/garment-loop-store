import Link from "next/link";
import { CartLines, CartSummary } from "@/components/cart-drawer";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Bag",
  description: "Your GarmentLoop shopping bag.",
  path: "/cart",
  index: false,
});

export default function CartPage() {
  return (
    <div className="page-shell grid gap-6 py-6 pb-28 sm:gap-8 sm:py-8 md:pb-10 lg:grid-cols-[1.45fr_0.7fr] lg:gap-10 lg:py-10">
      <div className="min-w-0">
        <p className="section-kicker">Cart</p>
        <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl">Your bag</h1>
        <div className="mt-5 border-t border-border/55 pt-4 sm:mt-6">
          <CartLines />
        </div>
        <p className="mt-5 text-xs text-muted-foreground sm:text-sm">
          Need a size check?{" "}
          <Link href="/contact" className="text-olive underline underline-offset-4">
            Message us
          </Link>{" "}
          before you order.
        </p>
      </div>
      <div className="h-fit border border-border/55 bg-[color:var(--cream)]/50 md:sticky md:top-24">
        <div className="border-b border-champagne/30 bg-[color:var(--olive-deep)] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-cream/70">Summary</p>
          <p className="mt-0.5 font-serif text-lg text-cream">Order total</p>
        </div>
        <CartSummary />
      </div>
    </div>
  );
}
