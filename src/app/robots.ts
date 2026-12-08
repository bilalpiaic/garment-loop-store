import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const disallow = [
    "/api/",
    "/checkout",
    "/cart",
    "/order/",
    "/admin",
    "/account",
    "/wishlist",
  ];
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
      {
        userAgent: "Googlebot",
        allow: "/",
        disallow,
      },
      {
        userAgent: "Bingbot",
        allow: "/",
        disallow,
      },
    ],
    host: absoluteUrl("/"),
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
