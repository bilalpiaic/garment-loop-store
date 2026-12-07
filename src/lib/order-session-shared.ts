/**
 * Client-safe order access helpers (no next/headers).
 * Server cookie read/write lives in `order-session.ts`.
 */
import { createToken } from "@/lib/ids";

export const ORDER_ACCESS_COOKIE_PREFIX = "gl_oa_";
export const ORDER_GRANT_TTL_MS = 48 * 60 * 60 * 1000; // 48h email / share links
export const ORDER_COOKIE_MAX_AGE_SEC = 7 * 24 * 60 * 60; // 7d browsing session

export type OrderAccessGrant = {
  id: string;
  orderNumber: string;
  expiresAt: string;
  createdAt: string;
};

export function orderAccessCookieName(orderNumber: string) {
  const safe = orderNumber.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);
  return `${ORDER_ACCESS_COOKIE_PREFIX}${safe}`;
}

export function orderAccessCookiePath(orderNumber: string) {
  return `/order/${encodeURIComponent(orderNumber)}`;
}

export function createOrderAccessGrant(orderNumber: string, now = Date.now()): OrderAccessGrant {
  return {
    id: createToken(),
    orderNumber,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ORDER_GRANT_TTL_MS).toISOString(),
  };
}

export function grantIsFresh(grant: OrderAccessGrant, now = Date.now()) {
  return Date.parse(grant.expiresAt) > now;
}

/** Path-only order URL (no token query). Prefer after cookie exchange. */
export function cleanOrderPath(orderNumber: string, suffix = "") {
  return `/order/${encodeURIComponent(orderNumber)}${suffix}`;
}
