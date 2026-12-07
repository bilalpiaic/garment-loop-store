import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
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
