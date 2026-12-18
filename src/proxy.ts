import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { assertAdminIpAllowed } from "@/lib/admin-ip-allowlist";
import { ADMIN_COOKIE, CUSTOMER_COOKIE } from "@/lib/identity";
import {
  applySecurityHeaders,
  buildContentSecurityPolicy,
  createCspNonce,
} from "@/lib/security-headers";
import { assertTrustedMutationOrigin } from "@/lib/trusted-origin";

const CANONICAL_HOST = "garmentloop.com";

function firstHeaderValue(value: string | null): string {
  if (!value) return "";
  return value.split(",")[0]?.trim() ?? "";
}

function forwardedProto(request: NextRequest): string {
  return firstHeaderValue(request.headers.get("x-forwarded-proto")).toLowerCase();
}

function forwardedHost(request: NextRequest): string {
  return firstHeaderValue(
    request.headers.get("x-forwarded-host") || request.headers.get("host"),
  ).toLowerCase();
}

function isLocalHost(host: string): boolean {
  const bare = host.split(":")[0] ?? "";
  return bare === "localhost" || bare === "127.0.0.1" || bare === "0.0.0.0";
}

function withSecureHeaders(response: NextResponse, nonce: string): NextResponse {
  applySecurityHeaders(response.headers, { nonce });
  return response;
}

function nextWithNonce(request: NextRequest, nonce: string): NextResponse {
  const requestHeaders = new Headers(request.headers);
  const csp = buildContentSecurityPolicy(nonce);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  return withSecureHeaders(response, nonce);
}

function withPrivateCache(response: NextResponse, nonce: string): NextResponse {
  withSecureHeaders(response, nonce);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Force public traffic onto https://garmentloop.com (no http, no www),
 * then keep admin/customer session gates.
 * Relies on Apache/cPanel setting X-Forwarded-Proto when reverse-proxying TLS.
 */
export function proxy(request: NextRequest) {
  const nonce = createCspNonce();

  if (process.env.NODE_ENV === "production") {
    const proto = forwardedProto(request);
    const host = forwardedHost(request);
    if (host && !isLocalHost(host)) {
      const bareHost = host.split(":")[0] ?? host;
      const needsHttps = proto === "http";
      const needsApex = bareHost === `www.${CANONICAL_HOST}`;
      if (needsHttps || needsApex) {
        const url = request.nextUrl.clone();
        url.protocol = "https:";
        url.hostname = needsApex ? CANONICAL_HOST : bareHost;
        url.port = "";
        return withSecureHeaders(NextResponse.redirect(url, 308), nonce);
      }
    }
  }

  const { pathname } = request.nextUrl;

  // Optional desk IP allowlist (fail-open when ADMIN_IP_ALLOWLIST unset).
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const ipCheck = assertAdminIpAllowed(request);
    if (!ipCheck.ok) {
      if (pathname.startsWith("/api/")) {
        return withPrivateCache(
          NextResponse.json({ error: ipCheck.error }, { status: ipCheck.status }),
          nonce,
        );
      }
      // Plain 403 — do not redirect to /admin/login (would loop under the same gate).
      return withPrivateCache(
        new NextResponse("Admin access is not allowed from this network.", {
          status: ipCheck.status,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
        nonce,
      );
    }
  }

  // CSRF: cookie-authenticated browser mutations must come from a trusted Origin/Referer.
  if (pathname.startsWith("/api/")) {
    const originCheck = assertTrustedMutationOrigin(request);
    if (!originCheck.ok) {
      return withPrivateCache(
        NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
        nonce,
      );
    }
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!request.cookies.get(ADMIN_COOKIE)) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return withPrivateCache(NextResponse.redirect(url), nonce);
    }
    return withPrivateCache(nextWithNonce(request, nonce), nonce);
  }

  if (pathname.startsWith("/account") && pathname !== "/account/login") {
    if (!request.cookies.get(CUSTOMER_COOKIE)) {
      const url = request.nextUrl.clone();
      url.pathname = "/account/login";
      url.searchParams.set("next", pathname);
      return withPrivateCache(NextResponse.redirect(url), nonce);
    }
    return withPrivateCache(nextWithNonce(request, nonce), nonce);
  }

  if (pathname.startsWith("/order/") || pathname.startsWith("/api/")) {
    return withPrivateCache(nextWithNonce(request, nonce), nonce);
  }

  return nextWithNonce(request, nonce);
}

export const config = {
  matcher: [
    /*
     * HTTPS / apex on public routes; auth gates on admin + account.
     * Skip Next internals and common static assets.
     */
    "/((?!_next/static|_next/image|.*\\.(?:ico|png|jpg|jpeg|gif|webp|svg|woff2?)$).*)",
  ],
};
