import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Montserrat, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { JsonLd } from "@/components/json-ld";
import {
  brandDescription,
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

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const brandName = resolveSiteName(settings);
  const tagline = brandTagline(settings);
  const description = brandDescription(brandName);

  return {
    metadataBase: new URL(siteOrigin()),
    title: {
      default: `${brandName} — ${tagline}`,
      template: `%s · ${brandName}`,
    },
    description,
    keywords: brandKeywords(brandName),
    alternates: {
      canonical: absoluteUrl("/"),
      languages: {
        "en-PK": absoluteUrl("/"),
        "x-default": absoluteUrl("/"),
      },
    },
    openGraph: {
      title: brandName,
      description,
      siteName: brandName,
      url: absoluteUrl("/"),
      locale: "en_PK",
      type: "website",
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
    twitter: {
      card: "summary_large_image",
      title: brandName,
      description,
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
    ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  const brandName = resolveSiteName(settings);
  return (
    <html
      lang="en"
      className={`${sans.variable} ${heading.variable} ${mono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground antialiased">
        <JsonLd data={[organizationJsonLd(brandName), websiteJsonLd(brandName)]} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
