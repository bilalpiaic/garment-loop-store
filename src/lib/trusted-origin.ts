import { siteOrigin } from "@/lib/seo";

/** Paths that are server-to-server (no browser Origin) and authenticate themselves. */
const ORIGIN_OPTIONAL_PREFIXES = ["/api/stripe/webhook"];

function bareHost(host: string) {
  return host.split(":")[0]?.toLowerCase() ?? "";
}

function isLocalHost(host: string) {
  const bare = bareHost(host);
  return bare === "localhost" || bare === "127.0.0.1" || bare === "0.0.0.0";
}

export function trustedOriginHosts(): string[] {
  const hosts = new Set<string>();
  try {
    hosts.add(bareHost(new URL(siteOrigin()).host));
  } catch {
    hosts.add("garmentloop.com");
  }
  hosts.add("garmentloop.com");
  hosts.add("www.garmentloop.com");
  if (process.env.NODE_ENV !== "production") {
    hosts.add("localhost");
    hosts.add("127.0.0.1");
  }
  const extra = process.env.TRUSTED_ORIGINS?.split(",") ?? [];
  for (const item of extra) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    try {
      hosts.add(bareHost(new URL(trimmed).host));
    } catch {
      hosts.add(bareHost(trimmed));
    }
  }
  return [...hosts];
}

export function originIsTrusted(originOrUrl: string | null | undefined): boolean {
  if (!originOrUrl) return false;
  try {
    const host = bareHost(new URL(originOrUrl).host);
    if (isLocalHost(host) && process.env.NODE_ENV !== "production") return true;
    return trustedOriginHosts().includes(host);
  } catch {
    return false;
  }
}

export function mutationSkipsOriginCheck(pathname: string) {
  return ORIGIN_OPTIONAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * CSRF defense for cookie-authenticated browser mutations.
 * Prefer Sec-Fetch-Site (Fetch Metadata), then Origin/Referer host match.
 */
export function assertTrustedMutationOrigin(request: Request):
  | { ok: true }
  | { ok: false; status: number; error: string } {
  const url = new URL(request.url);
  if (mutationSkipsOriginCheck(url.pathname)) return { ok: true };

  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true };
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "same-origin" || fetchSite === "same-site" || fetchSite === "none") {
    return { ok: true };
  }
  if (fetchSite === "cross-site") {
    return { ok: false, status: 403, error: "Invalid request origin." };
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  if (originIsTrusted(origin) || originIsTrusted(referer)) {
    return { ok: true };
  }

  // Dev convenience: same-host absolute requests without Origin (some tools).
  if (process.env.NODE_ENV !== "production" && isLocalHost(url.hostname)) {
    return { ok: true };
  }

  return { ok: false, status: 403, error: "Invalid request origin." };
}
