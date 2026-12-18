/**
 * Resolve the real client IP behind reverse proxies.
 *
 * Default TRUSTED_PROXY_HOPS=1 (single Apache/cPanel reverse proxy).
 * Trusted proxies append the peer address to X-Forwarded-For, so the client is
 * at index `length - TRUSTED_PROXY_HOPS` (rightmost untrusted hop).
 *
 * CF-Connecting-IP is used only when TRUST_CF_CONNECTING_IP=1|true.
 */

function parsePositiveInt(raw: string | undefined, fallback: number) {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

export function trustedProxyHops() {
  return parsePositiveInt(process.env.TRUSTED_PROXY_HOPS, 1);
}

export function trustCfConnectingIp() {
  const raw = process.env.TRUST_CF_CONNECTING_IP?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

/** Split and trim X-Forwarded-For into ordered hops (left = original / spoofable). */
export function parseForwardedFor(header: string | null): string[] {
  if (!header?.trim()) return [];
  return header
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Pick the client IP from an X-Forwarded-For chain given trusted hop count.
 *
 * Example (1 Apache proxy): ["spoofed", "203.0.113.9"] → "203.0.113.9"
 * Example (CF + Apache): ["spoofed", "203.0.113.9", "cf-edge"] with hops=2 → "203.0.113.9"
 */
export function clientIpFromForwardedFor(hops: string[], trustedHops: number): string {
  if (hops.length === 0) return "";
  const safeHops = Math.max(0, trustedHops);
  if (safeHops === 0) {
    // No trusted proxies — cannot trust XFF; caller should prefer socket / X-Real-IP.
    return "";
  }
  // Client sits immediately left of the trusted suffix.
  const index = hops.length - safeHops;
  if (index >= 0 && index < hops.length) return hops[index]!;
  // Fewer entries than trusted hops: use leftmost available as best effort.
  return hops[0]!;
}

export function clientIpFromRequest(request: Request): string {
  if (trustCfConnectingIp()) {
    const cf = request.headers.get("cf-connecting-ip")?.trim();
    if (cf) return cf;
  }

  const hops = parseForwardedFor(request.headers.get("x-forwarded-for"));
  const fromForwarded = clientIpFromForwardedFor(hops, trustedProxyHops());
  if (fromForwarded) return fromForwarded;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "";
}
