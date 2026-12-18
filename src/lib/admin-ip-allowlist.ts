/**
 * Optional desk IP allowlist. Fail-open when ADMIN_IP_ALLOWLIST is unset/empty.
 * Comma-separated IPv4/IPv6 literals (no CIDR in this pass).
 */
import { clientIpFromRequest } from "@/lib/client-ip";

export function adminIpAllowlist(): string[] | null {
  const raw = process.env.ADMIN_IP_ALLOWLIST?.trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length ? list : null;
}

/** @deprecated Prefer clientIpFromRequest — kept for call sites/tests that want the raw helper name. */
export function firstForwardedIp(request: Request): string {
  return clientIpFromRequest(request);
}

export function assertAdminIpAllowed(request: Request):
  | { ok: true; ip: string }
  | { ok: false; status: number; error: string; ip: string } {
  const allow = adminIpAllowlist();
  const ip = clientIpFromRequest(request);
  if (!allow) return { ok: true, ip };
  if (ip && allow.includes(ip)) return { ok: true, ip };
  return {
    ok: false,
    status: 403,
    error: "Admin access is not allowed from this network.",
    ip,
  };
}
