import { absoluteUrl, siteOrigin } from "@/lib/seo";

export const dynamic = "force-static";

/** RFC 9116 security.txt — contact + policy pointer for researchers. */
export function GET() {
  const expires = new Date();
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  const body = [
    `Contact: mailto:security@garmentloop.com`,
    `Contact: ${absoluteUrl("/contact")}`,
    `Expires: ${expires.toISOString()}`,
    `Preferred-Languages: en`,
    `Canonical: ${siteOrigin()}/.well-known/security.txt`,
    `Policy: ${absoluteUrl("/contact")}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
