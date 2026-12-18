import { headers } from "next/headers";

/** Escape `<` so `</script>` inside JSON-LD cannot break out of the script tag. */
export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export async function JsonLd({
  data,
  nonce: nonceProp,
}: {
  data: Record<string, unknown> | Record<string, unknown>[];
  nonce?: string;
}) {
  const nonce = nonceProp ?? (await headers()).get("x-nonce") ?? undefined;
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
