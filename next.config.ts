import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // Smaller cPanel deploy under tight disk quota (copy .next/static + public beside it).
  output: "standalone",
  poweredByHeader: false,
  images: {
    localPatterns: [{ pathname: "/uploads/**" }],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
  async headers() {
    // CSP is set per-request with a nonce in src/proxy.ts (not here — static CSP
    // would conflict with nonce-based script-src).
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
  async redirects() {
    // www apex is also handled in src/proxy.ts for Host/X-Forwarded-Host cases.
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.garmentloop.com" }],
        destination: "https://garmentloop.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
