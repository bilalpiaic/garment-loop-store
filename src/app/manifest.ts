import type { MetadataRoute } from "next";
import { brandDescription } from "@/lib/brand";
import { site } from "@/lib/site";

/** PWA / browser brand signal for GarmentLoop · GLOOP. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GarmentLoop",
    short_name: "GLOOP",
    description: brandDescription(site.name),
    start_url: "/",
    display: "browser",
    background_color: "#F5F1E8",
    theme_color: "#4A5F43",
    lang: "en-PK",
    categories: ["shopping", "lifestyle"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
