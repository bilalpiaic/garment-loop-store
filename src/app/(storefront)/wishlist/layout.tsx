import type { ReactNode } from "react";
import { brandedPageMeta } from "@/lib/seo";

export const generateMetadata = () => brandedPageMeta({
  title: "Wishlist",
  description: "Saved GarmentLoop pieces in this browser.",
  path: "/wishlist",
  index: false,
});

export default function WishlistLayout({ children }: { children: ReactNode }) {
  return children;
}
