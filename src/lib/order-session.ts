/**
 * SEC-019 — keep long-lived order access tokens out of URLs when possible.
 * Guests exchange a one-time grant (`?g=`) or a POST body token into an
 * HttpOnly cookie scoped to `/order/<orderNumber>`.
 */
import { cookies } from "next/headers";
import {
  ORDER_COOKIE_MAX_AGE_SEC,
  orderAccessCookieName,
  orderAccessCookiePath,
} from "@/lib/order-session-shared";

export {
  ORDER_ACCESS_COOKIE_PREFIX,
  ORDER_COOKIE_MAX_AGE_SEC,
  ORDER_GRANT_TTL_MS,
  cleanOrderPath,
  createOrderAccessGrant,
  grantIsFresh,
  orderAccessCookieName,
  orderAccessCookiePath,
  type OrderAccessGrant,
} from "@/lib/order-session-shared";

export async function readOrderAccessCookie(orderNumber: string) {
  try {
    const jar = await cookies();
    return jar.get(orderAccessCookieName(orderNumber))?.value ?? null;
  } catch {
    return null;
  }
}

export async function writeOrderAccessCookie(orderNumber: string, accessToken: string) {
  const jar = await cookies();
  jar.set({
    name: orderAccessCookieName(orderNumber),
    value: accessToken,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: orderAccessCookiePath(orderNumber),
    maxAge: ORDER_COOKIE_MAX_AGE_SEC,
  });
}
