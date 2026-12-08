/**
 * Optional desk IP allowlist. Fail-open when ADMIN_IP_ALLOWLIST is unset/empty.
 * Comma-separated IPv4/IPv6 literals (no CIDR in this pass).
 */
export function adminIpAllowlist(): string[] | null {
  const raw = process.env.ADMIN_IP_ALLOWLIST?.trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length ? list : null;
}

export function firstForwardedIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim() ?? "";
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "";
}

export function assertAdminIpAllowed(request: Request):
  | { ok: true; ip: string }
  | { ok: false; status: number; error: string; ip: string } {
  const allow = adminIpAllowlist();
  const ip = firstForwardedIp(request);
  if (!allow) return { ok: true, ip };
  if (ip && allow.includes(ip)) return { ok: true, ip };
  return {
    ok: false,
    status: 403,
    error: "Admin access is not allowed from this network.",
    ip,
  };
}
