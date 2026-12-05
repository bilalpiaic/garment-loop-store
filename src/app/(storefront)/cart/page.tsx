import Link from "next/link";
import { CartLines, CartSummary } from "@/components/cart-drawer";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Bag",
  description: "Your GarmentLoop shopping bag.",
  path: "/cart",
  index: false,
});

export default function CartPage() {
  return (
    <div className="page-shell grid gap-8 py-8 sm:py-10 lg:grid-cols-[1.4fr_0.75fr] lg:gap-10">
      <div>
        <p className="section-kicker">Cart</p>
        <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">Your bag</h1>
        <div className="mt-6 border border-border/60 bg-[color:var(--cream)]/40 p-4 sm:p-5">
          <CartLines />
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Need a size check?{" "}
          <Link href="/contact" className="text-olive underline underline-offset-4">
            Message us
          </Link>{" "}
          before you order.
        </p>
      </div>
      <div className="h-fit border border-border/60 bg-[color:var(--cream)]/40 lg:sticky lg:top-24">
        <CartSummary />
      </div>
    </div>
  );
}
