import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { Montserrat, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { JsonLd } from "@/components/json-ld";
import {
  brandDescription,
  brandDocumentTitle,
  brandKeywords,
  brandTagline,
  resolveSiteName,
} from "@/lib/brand";
import { getSettings } from "@/lib/platform";
import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  organizationJsonLd,
  siteOrigin,
  websiteJsonLd,
} from "@/lib/seo";
import "./globals.css";

/** PK fashion stack: Montserrat (MTJ body+display; free match for Khaadi geometric). */
const sans = Montserrat({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const heading = Montserrat({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const brandName = resolveSiteName(settings);
  const tagline = brandTagline(settings);
  const description = brandDescription(brandName);
  const defaultTitle = brandDocumentTitle(brandName, tagline);

  return {
    metadataBase: new URL(siteOrigin()),
    applicationName: brandName,
    title: {
      default: defaultTitle,
      template: `%s · ${brandName}`,
    },
    description,
    keywords: brandKeywords(brandName),
    authors: [{ name: "GarmentLoop", url: absoluteUrl("/") }],
    creator: "GarmentLoop",
    publisher: "GarmentLoop",
    category: "shopping",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    manifest: "/manifest.webmanifest",
    alternates: {
      canonical: absoluteUrl("/"),
      languages: {
        "en-PK": absoluteUrl("/"),
        "x-default": absoluteUrl("/"),
      },
    },
    openGraph: {
      title: defaultTitle,
      description,
      siteName: brandName,
      url: absoluteUrl("/"),
      locale: "en_PK",
      type: "website",
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    ...(googleVerification || bingVerification
      ? {
          verification: {
            ...(googleVerification ? { google: googleVerification } : {}),
            ...(bingVerification
              ? { other: { "msvalidate.01": bingVerification } }
              : {}),
          },
        }
      : {}),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [settings, headerStore] = await Promise.all([getSettings(), headers()]);
  const brandName = resolveSiteName(settings);
  const nonce = headerStore.get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      className={`${sans.variable} ${heading.variable} ${mono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground antialiased">
        {nonce ? <meta name="csp-nonce" content={nonce} /> : null}
        <JsonLd data={[organizationJsonLd(brandName), websiteJsonLd(brandName)]} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
