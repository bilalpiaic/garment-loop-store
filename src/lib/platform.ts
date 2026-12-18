import { cache } from "react";
import { cookies } from "next/headers";
import {
  categories as seedCategories,
  collections as seedCollections,
  getVariant,
  products as seedProducts,
  type CatalogData,
  type Category,
  type Collection,
  type Product,
} from "@/lib/catalog";
import { appendAudit, type AuditEntry } from "@/lib/audit";
import { escapeCsvCell } from "@/lib/csv-escape";
import { buildProductsFromCsv, parseProductCsv, productsToCsv } from "@/lib/csv-products";
import { hashPassword, sha256, verifyPassword } from "@/lib/password";
import { createId, createOtpCode, createToken } from "@/lib/ids";
import { rejectCardDemoIfDisallowed } from "@/lib/card-demo";
import { slugify } from "@/lib/slug";
import {
  ADMIN_COOKIE,
  ADMIN_MFA_COOKIE,
  ADMIN_OAUTH_STATE_COOKIE,
  CUSTOMER_COOKIE,
  DEFAULT_CHROME,
  DEFAULT_SETTINGS,
  type AdminUser,
  type CustomerAddress,
  type Discount,
  type StorefrontChrome,
  type StorefrontLink,
  type StoreSettings,
} from "@/lib/identity";
import { resolveSiteName } from "@/lib/brand";
import { withLock } from "@/lib/lock";
import {
  checkoutFingerprint,
  normalizeIdempotencyKey,
} from "@/lib/checkout-idempotency";
import {
  dbDecrementStock,
  dbIncrementStock,
  dbInventoryActive,
  dbSetStock,
} from "@/lib/mysql-inventory";
import {
  createOrderAccessGrant,
  grantIsFresh,
} from "@/lib/order-session-shared";
import type {
  CheckoutCustomer,
  CheckoutItem,
  Order,
  OrderLine,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/order-model";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp";
import { readDemoState, writeDemoState } from "@/lib/platform-memory";
import { getDialect } from "@/db/client";
import {
  deleteInventoryVariants,
  loadNeonState,
  neonAvailable,
  saveNeonState,
} from "@/lib/platform-neon";
import {
  mergeStockIntoCatalog,
  publicCatalog,
  syncOrderTaxMeta,
  type ContentPage,
  type PlatformState,
} from "@/lib/platform-state";
import { can, type Permission, type Role } from "@/lib/roles";
import { isEasyPostMethodId, resolveShippingOption } from "@/lib/shipping";
import { retrieveEasyPostRateOption } from "@/lib/easypost";
import { commitTaxForOrder, quoteTax } from "@/lib/tax";
import type {
  CircularPlanId,
  CircularSubscription,
  CircularSubscriptionStatus,
  GiftCard,
  ProductQuestion,
  ProductReview,
  QuestionStatus,
  RepairRequest,
  RepairStatus,
  ReturnReasonCode,
  ReturnRequest,
  TakeBackCondition,
  TakeBackRequest,
  TakeBackStatus,
  WishlistEntry,
} from "@/lib/commerce-types";
import {
  circularSubscriptionsMockForced,
  getCircularPlan,
} from "@/lib/circular";
import { stripeConfigured } from "@/lib/stripe";
import {
  STOREFRONT_CACHE_TAGS,
  cachedStorefrontRead,
  invalidateStorefrontCatalog,
  invalidateStorefrontContent,
  invalidateStorefrontSettings,
} from "@/lib/storefront-cache";
import {
  emailConfigured,
  emailMode,
  publicEmailError,
  sendLoginOtpEmail,
  sendOrderConfirmation,
  sendReturnRequestNotice,
  sendShipmentNotice,
} from "@/lib/email";
import { ensureDemoWalkthrough } from "@/lib/seed-demo";
import { openSecret, sealSecret } from "@/lib/secret-box";
import {
  DatabaseUnavailableError,
  demoFallbackAllowed,
} from "@/lib/db-policy";
import { tokensMatch } from "@/lib/safe-equal";
import { hashSessionToken, sessionTokenMatches } from "@/lib/session-token";
import {
  isStripeEventProcessed,
  markStripeEventProcessed,
} from "@/lib/stripe-webhook";
import {
  ADMIN_LOGIN_DENIED_MESSAGE,
  isAdminEmailAllowed,
} from "@/lib/admin-email-allowlist";
import {
  adminGoogleSignInEnforced,
  type GoogleUserInfo,
} from "@/lib/google-oauth";
import {
  adminRoleRequiresMfa,
  buildOtpAuthUri,
  generateBackupCodes,
  generateTotpSecret,
  hashBackupCode,
  normalizeBackupCode,
  verifyTotpCode,
} from "@/lib/totp";
const CUSTOMER_AUTH_TTL_MS = 15 * 60 * 1000;
const EMAIL_PROOF_TTL_MS = 10 * 60 * 1000;

/**
 * Dev/test-only inbox for ownership OTPs when email transport is mock.
 * Never exposed over HTTP. Production without SMTP/Resend fails closed.
 */
const mockOwnershipOtpInbox = new Map<string, string>();

export function peekMockOwnershipOtp(email: string) {
  return mockOwnershipOtpInbox.get(email.trim().toLowerCase()) ?? null;
}

function ownershipOtpDeliveryAllowed() {
  if (emailConfigured()) return true;
  return process.env.NODE_ENV !== "production";
}
const CUSTOMER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
/** Desk sessions expire after 12h (was 7d) — shorter blast radius if a cookie leaks. */
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;
/** Absolute idle limit; inactivity beyond this requires Google+TOTP again. */
const ADMIN_IDLE_MS = 2 * 60 * 60 * 1000;
/** Throttle lastSeen writes so requireAdmin does not mutate every request. */
const ADMIN_IDLE_TOUCH_MS = 60 * 1000;
const MFA_CHALLENGE_MS = 10 * 60 * 1000;

/** Drop other live admin sessions for this user (single concurrent desk session). */
function replaceAdminSessions(state: PlatformState, userId: string, rawSessionToken: string) {
  const now = Date.now();
  state.sessions = state.sessions.filter(
    (item) =>
      !(
        item.kind === "admin" &&
        item.userId === userId &&
        new Date(item.expiresAt).getTime() > now
      ),
  );
  const createdAt = new Date(now).toISOString();
  state.sessions.push({
    id: hashSessionToken(rawSessionToken),
    kind: "admin",
    userId,
    createdAt,
    lastSeenAt: createdAt,
    expiresAt: new Date(now + ADMIN_SESSION_MS).toISOString(),
  });
}

function findSessionByCookieToken(
  state: PlatformState,
  cookieToken: string,
  kind: "customer" | "admin",
) {
  return state.sessions.find(
    (item) =>
      item.kind === kind &&
      sessionTokenMatches(item.id, cookieToken) &&
      new Date(item.expiresAt).getTime() > Date.now(),
  );
}

function removeSessionByCookieToken(state: PlatformState, cookieToken: string) {
  state.sessions = state.sessions.filter((session) => !sessionTokenMatches(session.id, cookieToken));
}

export class PlatformError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export { DatabaseUnavailableError };

type MutateFn<T> = (state: PlatformState) => Promise<T> | T;

function verifyStoredTotp(secret: string | undefined, code: string) {
  if (!secret) return false;
  try {
    return verifyTotpCode(openSecret(secret), code);
  } catch {
    return false;
  }
}

async function loadState(): Promise<{ state: PlatformState; backend: "neon" | "demo" }> {
  if (neonAvailable()) {
    try {
      return { state: await loadNeonState(), backend: "neon" };
    } catch (error) {
      console.error("[platform] Database unavailable.", error);
      if (!demoFallbackAllowed()) {
        throw new DatabaseUnavailableError();
      }
      console.error(
        "[platform] Falling back to demo store (non-production or ALLOW_DEMO_FALLBACK).",
      );
    }
  }
  return { state: readDemoState(), backend: "demo" };
}

async function persistState(state: PlatformState, backend: "neon" | "demo") {
  if (backend === "neon") {
    try {
      await saveNeonState(state);
      return;
    } catch (error) {
      console.error("[platform] Database save failed.", error);
      if (!demoFallbackAllowed()) {
        throw new DatabaseUnavailableError("Database save failed. Changes were not persisted.");
      }
      console.error(
        "[platform] Writing demo store instead (non-production or ALLOW_DEMO_FALLBACK).",
      );
    }
  }
  writeDemoState(state);
}

/** Demo catalog / walkthrough seeds stay off in production so live wipes stick. */
function demoCatalogSeedAllowed() {
  if (process.env.ALLOW_DEMO_SEED === "1" || process.env.ALLOW_DEMO_SEED === "true") {
    return true;
  }
  return process.env.NODE_ENV !== "production";
}

async function run<T>(fn: MutateFn<T>, persist: boolean): Promise<T> {
  return withLock("platform", async () => {
    const { state, backend } = await loadState();
    const seeded = await ensureSeed(state);
    const demoSeeded = demoCatalogSeedAllowed() ? ensureDemoWalkthrough(state) : false;
    const result = await fn(state);
    if (persist || seeded || demoSeeded) {
      await persistState(state, backend);
    }
    return result;
  });
}

async function mutate<T>(fn: MutateFn<T>): Promise<T> {
  return run(fn, true);
}

export async function readPlatform<T>(fn: MutateFn<T>): Promise<T> {
  return run(fn, false);
}

async function ensureSeed(state: PlatformState) {
  let changed = false;
  if (!state.checkoutIdempotency) {
    state.checkoutIdempotency = {};
    changed = true;
  }
  if (!state.orderAccessGrants) {
    state.orderAccessGrants = [];
    changed = true;
  }
  if (!state.processedStripeEvents) {
    state.processedStripeEvents = {};
    changed = true;
  }
  if (demoCatalogSeedAllowed()) {
    if (state.catalog.products.length === 0) {
      changed = true;
      state.catalog.products = seedProducts.map((product) => ({
        ...product,
        status: product.status ?? "published",
        variants: product.variants.map((variant) => ({ ...variant })),
      }));
    }
    if (state.catalog.categories.length === 0) {
      changed = true;
      state.catalog.categories = seedCategories.map((item) => ({ ...item }));
    }
    if (state.catalog.collections.length === 0) {
      changed = true;
      state.catalog.collections = seedCollections.map((item) => ({ ...item }));
    }
  }
  for (const product of state.catalog.products) {
    for (const variant of product.variants) {
      if (!(variant.id in state.stock)) {
        state.stock[variant.id] = variant.stock;
        changed = true;
      }
    }
  }
  if (state.adminUsers.length === 0) {
    const email =
      process.env.OWNER_EMAIL?.trim().toLowerCase() ||
      process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) {
      console.error(
        "[admin] No admin users seeded — set OWNER_EMAIL or ADMIN_EMAIL plus ADMIN_PASSWORD before first boot.",
      );
    } else {
      changed = true;
      const now = new Date().toISOString();
      state.adminUsers.push({
        id: createId("usr"),
        email,
        name: "Owner",
        passwordHash: await hashPassword(password),
        role: "owner",
        active: true,
        createdAt: now,
      });
    }
  }
  if (!state.pages) {
    state.pages = [];
    changed = true;
  }
  if (!state.auditLogs) {
    state.auditLogs = [];
    changed = true;
  }
  if (!state.mfaChallenges) {
    state.mfaChallenges = [];
    changed = true;
  }
  if (!state.takeBacks) {
    state.takeBacks = [];
    changed = true;
  }
  if (!state.repairs) {
    state.repairs = [];
    changed = true;
  }
  if (!state.circularSubscriptions) {
    state.circularSubscriptions = [];
    changed = true;
  }
  pruneExpired(state);
  return changed;
}

const listContentPagesCached = cachedStorefrontRead(
  async () => readPlatform((state) => [...(state.pages ?? [])]),
  ["storefront-content-pages"],
  STOREFRONT_CACHE_TAGS.content,
);

const getContentPageCached = cachedStorefrontRead(
  async (slug: string) =>
    readPlatform((state) => (state.pages ?? []).find((page) => page.slug === slug) ?? null),
  ["storefront-content-page"],
  STOREFRONT_CACHE_TAGS.content,
);

export async function listContentPages() {
  return listContentPagesCached();
}

export async function getContentPage(slug: string) {
  return getContentPageCached(slug);
}

export async function saveContentPage(
  page: ContentPage & { previousSlug?: string },
  actorId?: string,
) {
  const saved = await mutate((state) => {
    state.pages = state.pages ?? [];
    const previousSlug = page.previousSlug?.trim();
    const next: ContentPage = {
      slug: page.slug,
      title: page.title,
      excerpt: page.excerpt,
      body: page.body,
      updatedAt: new Date().toISOString(),
    };

    if (previousSlug && previousSlug !== next.slug) {
      const oldIndex = state.pages.findIndex((item) => item.slug === previousSlug);
      if (oldIndex < 0) throw new PlatformError("Content page not found.", 404);
      if (state.pages.some((item) => item.slug === next.slug)) {
        throw new PlatformError("A page with that slug already exists.");
      }
      state.pages[oldIndex] = next;
      writeAudit(state, auditActor(state, actorId), {
        action: "content.rename",
        entity: "content",
        entityId: next.slug,
        summary: `Renamed content page ${previousSlug} → ${next.slug}`,
        meta: { previousSlug, slug: next.slug },
      });
      return next;
    }

    const index = state.pages.findIndex((item) => item.slug === next.slug);
    const created = index < 0;
    if (index >= 0) state.pages[index] = next;
    else state.pages.push(next);
    writeAudit(state, auditActor(state, actorId), {
      action: created ? "content.create" : "content.update",
      entity: "content",
      entityId: next.slug,
      summary: `${created ? "Created" : "Updated"} content page ${next.slug}`,
    });
    return next;
  });
  invalidateStorefrontContent();
  return saved;
}

export async function deleteContentPage(slug: string, actorId?: string) {
  await mutate((state) => {
    state.pages = state.pages ?? [];
    const before = state.pages.length;
    state.pages = state.pages.filter((item) => item.slug !== slug);
    if (state.pages.length === before) throw new PlatformError("Content page not found.", 404);
    writeAudit(state, auditActor(state, actorId), {
      action: "content.delete",
      entity: "content",
      entityId: slug,
      summary: `Deleted content page ${slug}`,
    });
  });
  invalidateStorefrontContent();
}

export function persistenceInfo() {
  const dialect = getDialect();
  return {
    neon: dialect === "postgres",
    mysql: dialect === "mysql",
    mode: dialect === "mysql"
      ? "mysql"
      : dialect === "postgres"
        ? "neon"
        : process.env.VERCEL
          ? "memory-demo"
          : "file-demo",
  };
}

function pruneExpired(state: PlatformState) {
  const now = Date.now();
  state.sessions = state.sessions.filter((session) => new Date(session.expiresAt).getTime() > now);
  // Legacy email-OTP table retired; ownership proof lives on customerAuth.
  state.otp = [];
  state.customerAuth = (state.customerAuth ?? []).filter(
    (item) => new Date(item.expiresAt).getTime() > now,
  );
  state.mfaChallenges = (state.mfaChallenges ?? []).filter(
    (item) => new Date(item.expiresAt).getTime() > now,
  );
}

type AuditActor = { id: string; email: string; role?: Role };

function auditActor(state: PlatformState, actorId?: string): AuditActor | undefined {
  if (!actorId) return undefined;
  const user = state.adminUsers.find((item) => item.id === actorId);
  if (!user) return { id: actorId, email: "unknown" };
  return { id: user.id, email: user.email, role: user.role };
}

function writeAudit(
  state: PlatformState,
  actor: AuditActor | undefined,
  entry: {
    action: string;
    entity: string;
    entityId?: string;
    summary: string;
    meta?: Record<string, unknown>;
  },
) {
  if (!actor) return;
  appendAudit(state, {
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    summary: entry.summary,
    meta: entry.meta,
  });
}

function shippingFor(
  state: PlatformState,
  subtotal: number,
  country: string,
  shippingMethodId?: string,
) {
  return resolveShippingOption(country, shippingMethodId, subtotal, {
    ...DEFAULT_SETTINGS,
    ...state.settings,
  });
}

const getPublishedCatalogCached = cachedStorefrontRead(
  async () => readPlatform((state) => publicCatalog(state)),
  ["storefront-published-catalog"],
  STOREFRONT_CACHE_TAGS.catalog,
);

/** Public catalogue (products/categories/collections + stock). Cross-request cached. */
export const getPublishedCatalog = cache(async (): Promise<CatalogData> => {
  return getPublishedCatalogCached();
});

/** Admin catalogue — never cross-request cached (includes drafts / full stock). */
export const getAdminCatalog = cache(async (): Promise<CatalogData> => {
  return readPlatform((state) => mergeStockIntoCatalog(state));
});

function isRetiredAboutHref(href: string | undefined): boolean {
  if (!href) return false;
  const path = href.trim().replace(/\/+$/, "") || "/";
  return path === "/about" || path.toLowerCase() === "/about";
}

function withoutAboutLinks(links: StorefrontLink[] | undefined): StorefrontLink[] | undefined {
  if (!links) return links;
  return links.filter((link) => !isRetiredAboutHref(link.href));
}

function withoutAboutChrome(chrome: StorefrontChrome): StorefrontChrome {
  return {
    ...chrome,
    navbarLinks: withoutAboutLinks(chrome.navbarLinks) ?? chrome.navbarLinks,
    footerColumns: chrome.footerColumns.map((column) => ({
      ...column,
      links: withoutAboutLinks(column.links) ?? column.links,
    })),
  };
}

function mergeSettings(raw: Partial<StoreSettings> | undefined): StoreSettings {
  const settings = { ...DEFAULT_SETTINGS, ...raw };
  const rawChrome = raw?.chrome;
  // Keep Settings and Navbar/Footer chrome in lockstep for brand/contact fields.
  // Prefer explicit Settings values when present so Settings form edits show on the storefront.
  const chrome = withoutAboutChrome({
    ...DEFAULT_CHROME,
    ...(rawChrome ?? {}),
    siteName: settings.storeName || rawChrome?.siteName || DEFAULT_CHROME.siteName,
    footerEmail: settings.supportEmail || rawChrome?.footerEmail || DEFAULT_CHROME.footerEmail,
    footerPhone:
      settings.supportPhone !== undefined && settings.supportPhone !== ""
        ? settings.supportPhone
        : (rawChrome?.footerPhone ?? DEFAULT_CHROME.footerPhone),
    footerWhatsapp:
      settings.whatsapp !== undefined && settings.whatsapp !== ""
        ? settings.whatsapp
        : (rawChrome?.footerWhatsapp ?? DEFAULT_CHROME.footerWhatsapp),
    navbarLinks: rawChrome?.navbarLinks ?? DEFAULT_CHROME.navbarLinks,
    navbarCategorySlugs: rawChrome?.navbarCategorySlugs ?? DEFAULT_CHROME.navbarCategorySlugs,
    footerColumns: rawChrome?.footerColumns ?? DEFAULT_CHROME.footerColumns,
  });
  return { ...settings, chrome };
}

const getSettingsCached = cachedStorefrontRead(
  async () => readPlatform((state) => mergeSettings(state.settings)),
  ["storefront-settings"],
  STOREFRONT_CACHE_TAGS.settings,
);

/** Public store settings/chrome. Cross-request cached — not sessions or admin-only fields. */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  return getSettingsCached();
});

/** Public storefront brand name from chrome / Settings (Navbar & Footer). */
export const getSiteName = cache(async (): Promise<string> => {
  return resolveSiteName(await getSettings());
});

export async function updateSettings(patch: Partial<StoreSettings>, actorId?: string) {
  const settings = await mutate((state) => {
    const next = { ...state.settings, ...patch };
    if (patch.whatsapp !== undefined) {
      next.whatsapp = normalizeWhatsAppDigits(patch.whatsapp);
    }
    const baseChrome = withoutAboutChrome({
      ...DEFAULT_CHROME,
      ...(state.settings.chrome ?? {}),
      ...(patch.chrome ?? {}),
      navbarLinks:
        patch.chrome?.navbarLinks ?? state.settings.chrome?.navbarLinks ?? DEFAULT_CHROME.navbarLinks,
      navbarCategorySlugs:
        patch.chrome?.navbarCategorySlugs ??
        state.settings.chrome?.navbarCategorySlugs ??
        DEFAULT_CHROME.navbarCategorySlugs,
      footerColumns:
        patch.chrome?.footerColumns ?? state.settings.chrome?.footerColumns ?? DEFAULT_CHROME.footerColumns,
    });

    if (patch.chrome) {
      if (patch.chrome.siteName) next.storeName = patch.chrome.siteName;
      if (patch.chrome.footerEmail) next.supportEmail = patch.chrome.footerEmail;
      if (patch.chrome.footerPhone !== undefined) next.supportPhone = patch.chrome.footerPhone;
      if (patch.chrome.footerWhatsapp !== undefined) {
        next.whatsapp = normalizeWhatsAppDigits(patch.chrome.footerWhatsapp);
      }
    }

    // Settings form brand/contact edits must update chrome so header/footer reflect them.
    next.chrome = {
      ...baseChrome,
      siteName: next.storeName || baseChrome.siteName,
      footerEmail: next.supportEmail || baseChrome.footerEmail,
      footerPhone: next.supportPhone ?? baseChrome.footerPhone,
      footerWhatsapp: next.whatsapp ?? baseChrome.footerWhatsapp,
    };

    state.settings = next;
    writeAudit(state, auditActor(state, actorId), {
      action: "settings.update",
      entity: "settings",
      entityId: "store",
      summary: "Updated store settings",
      meta: { keys: Object.keys(patch) },
    });
    return mergeSettings(state.settings);
  });
  invalidateStorefrontSettings();
  return settings;
}

function applyDiscount(discount: Discount | undefined, subtotal: number) {
  if (!discount || !discount.active) return 0;
  if (discount.expiresAt && new Date(discount.expiresAt).getTime() < Date.now()) return 0;
  if (discount.usageLimit && discount.usedCount >= discount.usageLimit) return 0;
  if (discount.minOrderPkr && subtotal < discount.minOrderPkr) return 0;
  if (discount.type === "percentage") {
    return Math.min(subtotal, Math.round((subtotal * discount.value) / 100));
  }
  return Math.min(subtotal, discount.value);
}

/** Resolve coupon first; on miss, try demo gift card balance. */
function resolveCheckoutDiscount(
  state: PlatformState,
  codeRaw: string | undefined,
  subtotalPkr: number,
  options?: { mutateBalance?: boolean },
): { discountPkr: number; code?: string; discount?: Discount; giftCard?: GiftCard } {
  const code = codeRaw?.trim().toUpperCase();
  if (!code) return { discountPkr: 0 };

  const discount = state.discounts.find((item) => item.code.toUpperCase() === code);
  if (discount) {
    const discountPkr = applyDiscount(discount, subtotalPkr);
    return { discountPkr, code, discount };
  }

  state.giftCards = state.giftCards ?? [];
  const giftCard = state.giftCards.find(
    (item) => item.code.toUpperCase() === code && item.active && item.balancePkr > 0,
  );
  if (giftCard) {
    const discountPkr = Math.min(giftCard.balancePkr, subtotalPkr);
    if (options?.mutateBalance && discountPkr > 0) {
      giftCard.balancePkr = Math.max(0, giftCard.balancePkr - discountPkr);
    }
    return { discountPkr, code, giftCard };
  }

  throw new PlatformError("That discount code is not valid.");
}

function writeOrderTaxMeta(state: PlatformState, order: Order) {
  state.orderTaxMeta = state.orderTaxMeta ?? {};
  if (!order.taxSource && !order.taxLabel) return;
  state.orderTaxMeta[order.orderNumber] = {
    taxSource: order.taxSource ?? "local",
    taxLabel: order.taxLabel ?? "Tax",
    taxNote: order.taxNote,
    taxTransactionId: order.taxTransactionId,
    taxCommittedAt: order.taxCommittedAt,
  };
}

async function applyTaxCommit(orderNumber: string) {
  const order = await getOrder(orderNumber);
  if (!order || order.taxCommittedAt) return order;
  const result = await commitTaxForOrder(order);
  return mutate((state) => {
    const target = state.orders.find(
      (item) => item.orderNumber === orderNumber || item.orderNumber === orderNumber.toUpperCase(),
    );
    if (!target) return undefined;
    target.taxSource = result.source;
    target.taxCommittedAt = result.taxCommittedAt;
    if (result.taxTransactionId) target.taxTransactionId = result.taxTransactionId;
    if (!target.taxLabel) target.taxLabel = result.source === "local" ? "Local tax" : `Tax (${result.source})`;
    target.updatedAt = new Date().toISOString();
    writeOrderTaxMeta(state, target);
    syncOrderTaxMeta(state);
    return target;
  });
}

export async function createOrder(input: {
  items: CheckoutItem[];
  customer: CheckoutCustomer;
  paymentMethod: PaymentMethod;
  currency: "PKR" | "USD";
  shippingMethodId: string;
  discountCode?: string;
  customerId?: string;
  /** Client-generated key so double-submit / retry returns the same order. */
  idempotencyKey?: string;
}): Promise<{ ok: true; order: Order; reused?: boolean } | { ok: false; error: string }> {
  try {
    const cardDemoBlock = rejectCardDemoIfDisallowed(input.paymentMethod);
    if (cardDemoBlock) {
      return { ok: false, error: cardDemoBlock };
    }
    if (input.paymentMethod === "cod" && input.customer.country !== "PK") {
      return { ok: false, error: "Cash on delivery is available in Pakistan only." };
    }
    if (input.paymentMethod === "stripe" && !stripeConfigured()) {
      return {
        ok: false,
        error: "Card payments are unavailable. Choose COD or bank transfer.",
      };
    }

    const idempotencyKey = normalizeIdempotencyKey(input.idempotencyKey);
    const fingerprint = checkoutFingerprint({
      items: input.items,
      customer: input.customer,
      paymentMethod: input.paymentMethod,
      currency: input.currency,
      shippingMethodId: input.shippingMethodId,
      discountCode: input.discountCode,
    });

    if (idempotencyKey) {
      const prior = await readPlatform((state) => {
        state.checkoutIdempotency = state.checkoutIdempotency ?? {};
        return state.checkoutIdempotency[idempotencyKey] ?? null;
      });
      if (prior) {
        if (prior.fingerprint !== fingerprint) {
          return {
            ok: false,
            error: "This checkout key was already used with different details.",
          };
        }
        const existing = await getOrder(prior.orderNumber);
        if (existing) {
          return { ok: true, order: existing, reused: true };
        }
      }
    }

    // Resolve EasyPost outside mutate so we can await the carrier API safely.
    // Rate must match this order's destination + parcel (not a cheaper quote for elsewhere).
    const itemCount = input.items.reduce((sum, item) => sum + item.quantity, 0);
    const postalCode = input.customer.postalCode?.trim() ?? "";
    let liveShipping = null;
    if (isEasyPostMethodId(input.shippingMethodId)) {
      if (!postalCode) {
        return {
          ok: false,
          error: "Postal / ZIP is required for live carrier rates. Refresh shipping options.",
        };
      }
      liveShipping = await retrieveEasyPostRateOption(
        input.shippingMethodId,
        {
          to: {
            name: input.customer.fullName,
            street1: input.customer.address,
            city: input.customer.city,
            state: input.customer.area || input.customer.city,
            zip: postalCode,
            country: input.customer.country,
            phone: input.customer.phone,
          },
          itemCount: Math.max(1, itemCount),
        },
        await getSettings(),
      );
      if (!liveShipping) {
        return {
          ok: false,
          error:
            "That carrier rate does not match this order’s address or bag. Go back and refresh shipping options.",
        };
      }
    }

    // Preview taxable amount + shipping so we can await Avalara/TaxJar before committing stock.
    const preview = await readPlatform((state) => {
      if (input.items.length === 0) throw new PlatformError("Your cart is empty.");
      let subtotalPkr = 0;
      for (const item of input.items) {
        const match = getVariant(item.variantId, state.catalog.products);
        if (!match) throw new PlatformError("One of the items is no longer available.");
        const unit = match.variant.salePricePkr ?? match.variant.pricePkr;
        subtotalPkr += unit * item.quantity;
      }
      const resolved = resolveCheckoutDiscount(state, input.discountCode, subtotalPkr);
      const afterDiscount = subtotalPkr - resolved.discountPkr;
      const shipping =
        liveShipping ??
        shippingFor(state, afterDiscount, input.customer.country, input.shippingMethodId);
      return { afterDiscount, shippingAmount: shipping.amountPkr };
    });

    const taxQuote = await quoteTax({
      taxablePkr: preview.afterDiscount,
      shippingPkr: preview.shippingAmount,
      address: {
        country: input.customer.country,
        city: input.customer.city,
        area: input.customer.area,
        address: input.customer.address,
        postalCode: input.customer.postalCode,
      },
      customerCode: input.customer.email,
    });

    const order = await mutate(async (state) => {
      if (input.items.length === 0) {
        throw new PlatformError("Your cart is empty.");
      }
      const lines: OrderLine[] = [];
      for (const item of input.items) {
        if (item.quantity < 1) throw new PlatformError("Invalid quantity.");
        const match = getVariant(item.variantId, state.catalog.products);
        if (!match) throw new PlatformError("One of the items is no longer available.");
        const available = state.stock[item.variantId] ?? match.variant.stock;
        if (available < item.quantity) {
          throw new PlatformError(
            `${match.product.title} (${match.variant.color}, ${match.variant.size}) is out of stock.`,
          );
        }
        const unit = match.variant.salePricePkr ?? match.variant.pricePkr;
        lines.push({
          variantId: match.variant.id,
          productId: match.product.id,
          productTitle: match.product.title,
          slug: match.product.slug,
          color: match.variant.color,
          size: match.variant.size,
          image: match.product.images[0]?.src ?? "",
          quantity: item.quantity,
          unitPricePkr: unit,
          totalPkr: unit * item.quantity,
        });
      }

      const subtotalPkr = lines.reduce((sum, line) => sum + line.totalPkr, 0);
      const resolved = resolveCheckoutDiscount(state, input.discountCode, subtotalPkr, {
        mutateBalance: true,
      });
      const discountPkr = resolved.discountPkr;
      const afterDiscount = subtotalPkr - discountPkr;
      const shipping =
        liveShipping ??
        shippingFor(state, afterDiscount, input.customer.country, input.shippingMethodId);
      const taxPkr = taxQuote.amountPkr;
      const paymentStatus: PaymentStatus =
        input.paymentMethod === "card_demo" ? "paid" : "pending";
      const status: OrderStatus =
        input.paymentMethod === "cod" || input.paymentMethod === "card_demo"
          ? "confirmed"
          : "pending";

      const customer = upsertCustomer(state, input.customer, input.customerId);

      state.orderSeq += 1;
      const orderNumber = `GL-${String(state.orderSeq).padStart(4, "0")}`;
      const now = new Date().toISOString();

      // SEC-010: durable conditional UPDATE (MySQL / Neon) before memory decrement.
      let dbReserved: { variantId: string; quantity: number }[] | null = null;
      if (dbInventoryActive()) {
        const seed: Record<string, number> = {};
        for (const line of lines) {
          seed[line.variantId] = state.stock[line.variantId] ?? 0;
        }
        const reserved = await dbDecrementStock(
          lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
          seed,
        );
        if (!reserved.ok) {
          const match = reserved.variantId
            ? getVariant(reserved.variantId, state.catalog.products)
            : null;
          throw new PlatformError(
            match
              ? `${match.product.title} (${match.variant.color}, ${match.variant.size}) is out of stock.`
              : "One of the items is out of stock.",
          );
        }
        dbReserved = lines.map((line) => ({
          variantId: line.variantId,
          quantity: line.quantity,
        }));
      }

      try {
        for (const line of lines) {
          const current = state.stock[line.variantId] ?? 0;
          if (current < line.quantity) {
            throw new PlatformError("One of the items is out of stock.");
          }
          state.stock[line.variantId] = current - line.quantity;
          state.inventoryMovements.unshift({
            id: createId("mov"),
            variantId: line.variantId,
            change: -line.quantity,
            type: "sale",
            relatedOrderNumber: orderNumber,
            createdAt: now,
          });
        }

        if (resolved.discount) {
          resolved.discount.usedCount += 1;
        }

        const order: Order = {
          orderNumber,
          createdAt: now,
          updatedAt: now,
          customerId: customer.id,
          customer: input.customer,
          items: lines,
          subtotalPkr,
          shippingPkr: shipping.amountPkr,
          taxPkr,
          discountPkr: discountPkr || undefined,
          totalPkr: afterDiscount + shipping.amountPkr + taxPkr,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          status,
          currency: input.currency,
          shippingMethodId: shipping.id,
          shippingLabel: shipping.label,
          discountCode: resolved.code,
          accessToken: createToken(),
          taxSource: taxQuote.source,
          taxLabel: taxQuote.label,
          taxNote: taxQuote.note,
        };
        writeOrderTaxMeta(state, order);
        state.orders.unshift(order);

        if (idempotencyKey) {
          state.checkoutIdempotency = state.checkoutIdempotency ?? {};
          state.checkoutIdempotency[idempotencyKey] = {
            orderNumber,
            fingerprint,
            createdAt: now,
          };
          // Bound map growth (keep newest ~500 keys).
          const keys = Object.keys(state.checkoutIdempotency);
          if (keys.length > 500) {
            const sorted = keys.sort((a, b) =>
              (state.checkoutIdempotency[a]?.createdAt ?? "").localeCompare(
                state.checkoutIdempotency[b]?.createdAt ?? "",
              ),
            );
            for (const key of sorted.slice(0, keys.length - 500)) {
              delete state.checkoutIdempotency[key];
            }
          }
        }

        // Short-lived email grant issued with confirmation mail (SEC-019).
        state.orderAccessGrants = state.orderAccessGrants ?? [];
        state.orderAccessGrants.push(createOrderAccessGrant(orderNumber, Date.parse(now)));
        pruneOrderAccessGrants(state);

        return order;
      } catch (error) {
        if (dbReserved) {
          await dbIncrementStock(dbReserved).catch((releaseError) =>
            console.error("[db-inventory] release after failed checkout", releaseError),
          );
        }
        throw error;
      }
    });
    // Stripe confirmation email fires after payment (webhook / confirm). Others send now.
    if (order.paymentMethod !== "stripe") {
      await sendOrderConfirmation(order).catch((error) => console.error("[email]", error));
    }
    // Commit tax on confirmed / paid create paths (COD + card_demo).
    if (order.status === "confirmed" || order.paymentStatus === "paid") {
      await applyTaxCommit(order.orderNumber).catch((error) =>
        console.error("[tax:commit]", error),
      );
    }
    // Stock was reserved — refresh published catalogue availability.
    invalidateStorefrontCatalog();
    return { ok: true, order: (await getOrder(order.orderNumber)) ?? order };
  } catch (error) {
    if (error instanceof PlatformError) {
      return { ok: false, error: error.message };
    }
    if (error instanceof DatabaseUnavailableError) {
      return { ok: false, error: error.message };
    }
    console.error("Checkout failed", error);
    return { ok: false, error: "Could not place the order. Please try again." };
  }
}

function upsertCustomer(state: PlatformState, details: CheckoutCustomer, customerId?: string) {
  const email = details.email.trim().toLowerCase();
  let customer =
    (customerId ? state.customers.find((item) => item.id === customerId) : undefined) ??
    state.customers.find((item) => item.email === email);
  if (!customer) {
    customer = {
      id: createId("cus"),
      email,
      phone: details.phone,
      fullName: details.fullName,
      createdAt: new Date().toISOString(),
    };
    state.customers.unshift(customer);
  } else {
    customer.phone = details.phone || customer.phone;
    customer.fullName = details.fullName || customer.fullName;
  }

  const duplicate = state.addresses.find(
    (address) =>
      address.customerId === customer.id &&
      address.address === details.address &&
      address.city === details.city,
  );
  if (!duplicate) {
    if (!state.addresses.some((address) => address.customerId === customer.id && address.isDefault)) {
      state.addresses.unshift({
        id: createId("adr"),
        customerId: customer.id,
        fullName: details.fullName,
        phone: details.phone,
        country: details.country,
        city: details.city,
        area: details.area,
        address: details.address,
        isDefault: true,
      });
    }
  }
  return customer;
}

export async function getOrder(orderNumber: string) {
  return readPlatform((state) =>
    state.orders.find((order) => order.orderNumber === orderNumber.toUpperCase()),
  );
}

function pruneOrderAccessGrants(state: PlatformState, now = Date.now()) {
  state.orderAccessGrants = (state.orderAccessGrants ?? []).filter((grant) => grantIsFresh(grant, now));
  if (state.orderAccessGrants.length > 400) {
    state.orderAccessGrants = state.orderAccessGrants
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 400);
  }
}

/** Issue a short-lived grant for email / share links (SEC-019). */
export async function issueOrderAccessGrant(orderNumber: string) {
  return mutate((state) => {
    const order = state.orders.find((item) => item.orderNumber === orderNumber.toUpperCase());
    if (!order?.accessToken) return null;
    pruneOrderAccessGrants(state);
    const grant = createOrderAccessGrant(order.orderNumber);
    state.orderAccessGrants = state.orderAccessGrants ?? [];
    state.orderAccessGrants.push(grant);
    return grant;
  });
}

/**
 * Consume a one-time (or still-fresh) grant for an order.
 * Returns the long-lived accessToken so the caller can set an HttpOnly cookie.
 */
export async function consumeOrderAccessGrant(
  orderNumber: string,
  grantId: string,
): Promise<{ ok: true; accessToken: string } | { ok: false }> {
  return mutate((state) => {
    pruneOrderAccessGrants(state);
    const order = state.orders.find((item) => item.orderNumber === orderNumber.toUpperCase());
    if (!order?.accessToken) return { ok: false as const };
    const idx = (state.orderAccessGrants ?? []).findIndex(
      (grant) => grant.id === grantId && grant.orderNumber === order.orderNumber,
    );
    if (idx < 0) return { ok: false as const };
    const grant = state.orderAccessGrants[idx]!;
    if (!grantIsFresh(grant)) {
      state.orderAccessGrants.splice(idx, 1);
      return { ok: false as const };
    }
    // One-time exchange — remove grant after successful match.
    state.orderAccessGrants.splice(idx, 1);
    return { ok: true as const, accessToken: order.accessToken };
  });
}

/**
 * SEC-011: guest recovery without enumeration — always returns the same shape.
 * Sends a fresh grant link only when email matches the order.
 */
export async function requestGuestOrderLink(orderNumber: string, email: string) {
  const normalized = email.trim().toLowerCase();
  const result = await mutate(async (state) => {
    pruneOrderAccessGrants(state);
    const order = state.orders.find((item) => item.orderNumber === orderNumber.toUpperCase());
    if (!order?.accessToken) return { matched: false as const };
    if (order.customer.email.trim().toLowerCase() !== normalized) {
      return { matched: false as const };
    }
    const grant = createOrderAccessGrant(order.orderNumber);
    state.orderAccessGrants = state.orderAccessGrants ?? [];
    state.orderAccessGrants.push(grant);
    return { matched: true as const, order, grant };
  });

  if (result.matched) {
    await sendOrderConfirmation(result.order, { grantId: result.grant.id }).catch((error) =>
      console.error("[email]", error),
    );
  }
  return {
    message:
      "If that order exists for this email, we sent a fresh access link. Check your inbox.",
  };
}

/** Latest fresh grant for an order (for confirmation email URL). */
export async function peekOrderAccessGrant(orderNumber: string) {
  const upper = orderNumber.toUpperCase();
  const now = Date.now();
  return readPlatform((state) => {
    return (
      (state.orderAccessGrants ?? [])
        .filter((grant) => grant.orderNumber === upper && grantIsFresh(grant, now))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
    );
  });
}

export async function listOrders() {
  return readPlatform((state) =>
    [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function getStock(variantId: string) {
  return readPlatform((state) => {
    if (variantId in state.stock) return state.stock[variantId] ?? 0;
    return getVariant(variantId, state.catalog.products)?.variant.stock ?? 0;
  });
}

export async function updateOrder(
  orderNumber: string,
  patch: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    trackingNumber?: string;
    courier?: string;
    notes?: string;
  },
  actorId?: string,
) {
  const result = await mutate(async (state) => {
    const order = state.orders.find((item) => item.orderNumber === orderNumber.toUpperCase());
    if (!order) throw new PlatformError("Order not found.", 404);
    if (patch.paymentStatus === "paid") {
      const actor = actorId ? state.adminUsers.find((item) => item.id === actorId) : undefined;
      if (!actor || (actor.role !== "owner" && actor.role !== "admin")) {
        throw new PlatformError("Only owner or admin can mark an order paid.", 403);
      }
    }
    const previous = order.status;
    if (patch.status) order.status = patch.status;
    if (patch.paymentStatus) order.paymentStatus = patch.paymentStatus;
    if (patch.trackingNumber !== undefined) order.trackingNumber = patch.trackingNumber;
    if (patch.courier !== undefined) order.courier = patch.courier;
    if (patch.notes !== undefined) order.notes = patch.notes;
    order.updatedAt = new Date().toISOString();
    writeAudit(state, auditActor(state, actorId), {
      action: "order.update",
      entity: "order",
      entityId: order.orderNumber,
      summary: `Updated order ${order.orderNumber}`,
      meta: { ...patch, previousStatus: previous },
    });

    const restoring = patch.status === "cancelled" && previous !== "cancelled";
    if (restoring) {
      for (const line of order.items) {
        state.stock[line.variantId] = (state.stock[line.variantId] ?? 0) + line.quantity;
        state.inventoryMovements.unshift({
          id: createId("mov"),
          variantId: line.variantId,
          change: line.quantity,
          type: "cancel",
          relatedOrderNumber: order.orderNumber,
          createdAt: new Date().toISOString(),
          reason: "Order cancelled",
        });
      }
      if (dbInventoryActive()) {
        await dbIncrementStock(
          order.items.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
        );
      }
    }

    // Award loyalty points once when transitioning to delivered.
    if (previous !== "delivered" && order.status === "delivered" && order.customerId) {
      const customer = state.customers.find((item) => item.id === order.customerId);
      if (customer && !customer.anonymizedAt) {
        const points = Math.floor(order.totalPkr / 100);
        customer.loyaltyPoints = (customer.loyaltyPoints ?? 0) + points;
      }
    }

    return {
      order,
      becameShipped: previous !== "shipped" && order.status === "shipped",
      stockRestored: restoring,
    };
  });
  if (result.becameShipped) {
    await sendShipmentNotice(result.order).catch((error) => console.error("[email]", error));
  }
  if (result.stockRestored) {
    invalidateStorefrontCatalog();
  }
  return result.order;
}

export async function saveProduct(input: Product, actorId?: string) {
  const product = await mutate(async (state) => {
    const product: Product = {
      ...input,
      id: input.id || slugify(input.title) || createId("prd"),
      slug: input.slug || slugify(input.title),
      status: input.status ?? "published",
    };
    const existing = state.catalog.products.findIndex((item) => item.id === product.id);
    const isUpdate = existing >= 0;
    if (isUpdate) {
      state.catalog.products[existing] = product;
    } else {
      const slugTaken = state.catalog.products.some(
        (item) => item.slug === product.slug && item.id !== product.id,
      );
      if (slugTaken) throw new PlatformError("That product slug is already in use.");
      state.catalog.products.unshift(product);
    }
    const now = new Date().toISOString();
    for (const variant of product.variants) {
      const previous = state.stock[variant.id];
      if (previous === undefined) {
        state.stock[variant.id] = variant.stock;
        if (dbInventoryActive()) {
          await dbSetStock(variant.id, variant.stock);
        }
        state.inventoryMovements.unshift({
          id: createId("mov"),
          variantId: variant.id,
          change: variant.stock,
          type: "restock",
          actorId,
          reason: "Product created",
          createdAt: now,
        });
        continue;
      }
      const delta = variant.stock - previous;
      if (delta !== 0) {
        state.stock[variant.id] = variant.stock;
        if (dbInventoryActive()) {
          await dbSetStock(variant.id, variant.stock);
        }
        state.inventoryMovements.unshift({
          id: createId("mov"),
          variantId: variant.id,
          change: delta,
          type: delta > 0 ? "restock" : "manual",
          actorId,
          reason: "Product editor stock sync",
          createdAt: now,
        });
      }
    }
    writeAudit(state, auditActor(state, actorId), {
      action: isUpdate ? "product.update" : "product.create",
      entity: "product",
      entityId: product.id,
      summary: `${isUpdate ? "Updated" : "Created"} product ${product.title}`,
      meta: { slug: product.slug, status: product.status },
    });
    return product;
  });
  invalidateStorefrontCatalog();
  return product;
}

export async function deleteProduct(id: string, actorId?: string) {
  const product = await mutate((state) => {
    const found = state.catalog.products.find((item) => item.id === id);
    if (!found) throw new PlatformError("Product not found.", 404);
    found.status = "archived";
    writeAudit(state, auditActor(state, actorId), {
      action: "product.archive",
      entity: "product",
      entityId: found.id,
      summary: `Archived product ${found.title}`,
    });
    return found;
  });
  invalidateStorefrontCatalog();
  return product;
}

/** Owner-only permanent removal from catalog + inventory (not soft archive). */
export async function hardDeleteProduct(input: {
  id: string;
  actorRole: Role;
  actorId?: string;
}) {
  if (input.actorRole !== "owner") {
    throw new PlatformError("Only the owner can permanently delete products.", 403);
  }
  const result = await mutate((state) => {
    const index = state.catalog.products.findIndex((item) => item.id === input.id);
    if (index < 0) throw new PlatformError("Product not found.", 404);
    const product = state.catalog.products[index]!;
    const variantIds = product.variants.map((variant) => variant.id);
    state.catalog.products.splice(index, 1);
    for (const variantId of variantIds) {
      delete state.stock[variantId];
    }
    if (state.reviews?.length) {
      state.reviews = state.reviews.filter((review) => review.productId !== product.id);
    }
    if (state.questions?.length) {
      state.questions = state.questions.filter((question) => question.productId !== product.id);
    }
    if (state.wishlists) {
      for (const customerId of Object.keys(state.wishlists)) {
        const entries = state.wishlists[customerId] ?? [];
        state.wishlists[customerId] = entries.filter((entry) => entry.productId !== product.id);
      }
    }
    writeAudit(state, auditActor(state, input.actorId), {
      action: "product.delete",
      entity: "product",
      entityId: product.id,
      summary: `Permanently deleted product ${product.title}`,
      meta: { slug: product.slug, variantIds },
    });
    return { id: product.id, title: product.title, variantIds };
  });
  if (neonAvailable() && result.variantIds.length > 0) {
    try {
      await deleteInventoryVariants(result.variantIds);
    } catch (error) {
      console.error("[platform] Failed to prune inventory rows after hard delete.", error);
    }
  }
  invalidateStorefrontCatalog();
  return result;
}

export async function bulkSetProductStatus(ids: string[], status: Product["status"], actorId?: string) {
  const result = await mutate((state) => {
    let updated = 0;
    for (const id of ids) {
      const product = state.catalog.products.find((item) => item.id === id);
      if (!product) continue;
      product.status = status ?? "archived";
      updated += 1;
    }
    if (updated === 0) throw new PlatformError("No matching products.", 404);
    writeAudit(state, auditActor(state, actorId), {
      action: "product.bulk_status",
      entity: "product",
      summary: `Set ${updated} product(s) to ${status}`,
      meta: { ids, status },
    });
    return { updated, status };
  });
  invalidateStorefrontCatalog();
  return result;
}

export async function setCollectionProducts(slug: string, productIds: string[], actorId?: string) {
  const result = await mutate((state) => {
    const collection = state.catalog.collections.find((item) => item.slug === slug);
    if (!collection) throw new PlatformError("Collection not found.", 404);
    const idSet = new Set(productIds);
    for (const product of state.catalog.products) {
      const has = product.collections.includes(slug);
      const should = idSet.has(product.id);
      if (should && !has) product.collections = [...product.collections, slug];
      if (!should && has) product.collections = product.collections.filter((value) => value !== slug);
    }
    const count = state.catalog.products.filter((product) => product.collections.includes(slug)).length;
    writeAudit(state, auditActor(state, actorId), {
      action: "collection.assign",
      entity: "collection",
      entityId: slug,
      summary: `Assigned ${count} product(s) to collection ${slug}`,
      meta: { productIds },
    });
    return { slug, count };
  });
  invalidateStorefrontCatalog();
  return result;
}

export async function bulkUpdateOrders(orderNumbers: string[], status: OrderStatus) {
  const results = [];
  for (const orderNumber of orderNumbers) {
    results.push(await updateOrder(orderNumber, { status }));
  }
  return { updated: results.length, orders: results };
}

export async function updateCustomerProfile(
  input: {
    id: string;
    fullName?: string;
    email?: string;
    phone?: string;
    notes?: string;
    tags?: string[];
  },
  actorId?: string,
) {
  return mutate((state) => {
    const customer = state.customers.find((item) => item.id === input.id);
    if (!customer) throw new PlatformError("Customer not found.", 404);
    if (customer.anonymizedAt) throw new PlatformError("Customer is anonymized.", 400);
    if (input.fullName !== undefined) customer.fullName = input.fullName;
    if (input.email !== undefined) {
      const email = input.email.trim().toLowerCase();
      if (
        state.customers.some(
          (item) => item.id !== customer.id && item.email.toLowerCase() === email,
        )
      ) {
        throw new PlatformError("Another customer already uses that email.");
      }
      customer.email = email;
    }
    if (input.phone !== undefined) customer.phone = input.phone || undefined;
    if (input.notes !== undefined) customer.notes = input.notes;
    if (input.tags !== undefined) {
      customer.tags = [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))];
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "customer.update",
      entity: "customer",
      entityId: customer.id,
      summary: `Updated customer ${customer.email}`,
    });
    return customer;
  });
}

export async function saveCategory(
  input: Category & { previousSlug?: string },
  actorId?: string,
) {
  const category = await mutate((state) => {
    const slug = input.slug || slugify(input.name);
    const previousSlug = input.previousSlug?.trim();
    const next: Category = {
      slug,
      name: input.name,
      description: input.description,
      image: input.image,
    };

    if (previousSlug && previousSlug !== slug) {
      const oldIndex = state.catalog.categories.findIndex((item) => item.slug === previousSlug);
      if (oldIndex < 0) throw new PlatformError("Category not found.", 404);
      if (state.catalog.categories.some((item) => item.slug === slug)) {
        throw new PlatformError("A category with that slug already exists.");
      }
      state.catalog.categories[oldIndex] = next;
      for (const product of state.catalog.products) {
        if (product.category === previousSlug) product.category = slug;
      }
      writeAudit(state, auditActor(state, actorId), {
        action: "category.rename",
        entity: "category",
        entityId: slug,
        summary: `Renamed category ${previousSlug} → ${slug}`,
        meta: { previousSlug, slug },
      });
      return next;
    }

    const index = state.catalog.categories.findIndex((item) => item.slug === slug);
    const created = index < 0;
    if (index >= 0) state.catalog.categories[index] = next;
    else state.catalog.categories.push(next);
    writeAudit(state, auditActor(state, actorId), {
      action: created ? "category.create" : "category.update",
      entity: "category",
      entityId: slug,
      summary: `${created ? "Created" : "Updated"} category ${slug}`,
    });
    return next;
  });
  invalidateStorefrontCatalog();
  return category;
}

export async function deleteCategory(slug: string, actorId?: string) {
  await mutate((state) => {
    const inUse = state.catalog.products.some(
      (product) => product.category === slug && product.status !== "archived",
    );
    if (inUse) throw new PlatformError("Unassign this category from products first.");
    state.catalog.categories = state.catalog.categories.filter((item) => item.slug !== slug);
    writeAudit(state, auditActor(state, actorId), {
      action: "category.delete",
      entity: "category",
      entityId: slug,
      summary: `Deleted category ${slug}`,
    });
  });
  invalidateStorefrontCatalog();
}

export async function saveCollection(
  input: Collection & { previousSlug?: string },
  actorId?: string,
) {
  const collection = await mutate((state) => {
    const slug = input.slug || slugify(input.name);
    const previousSlug = input.previousSlug?.trim();
    const next: Collection = {
      slug,
      name: input.name,
      description: input.description,
      image: input.image,
    };

    if (previousSlug && previousSlug !== slug) {
      const oldIndex = state.catalog.collections.findIndex((item) => item.slug === previousSlug);
      if (oldIndex < 0) throw new PlatformError("Collection not found.", 404);
      if (state.catalog.collections.some((item) => item.slug === slug)) {
        throw new PlatformError("A collection with that slug already exists.");
      }
      state.catalog.collections[oldIndex] = next;
      for (const product of state.catalog.products) {
        product.collections = product.collections.map((item) =>
          item === previousSlug ? slug : item,
        );
      }
      writeAudit(state, auditActor(state, actorId), {
        action: "collection.rename",
        entity: "collection",
        entityId: slug,
        summary: `Renamed collection ${previousSlug} → ${slug}`,
        meta: { previousSlug, slug },
      });
      return next;
    }

    const index = state.catalog.collections.findIndex((item) => item.slug === slug);
    const created = index < 0;
    if (index >= 0) state.catalog.collections[index] = next;
    else state.catalog.collections.push(next);
    writeAudit(state, auditActor(state, actorId), {
      action: created ? "collection.create" : "collection.update",
      entity: "collection",
      entityId: slug,
      summary: `${created ? "Created" : "Updated"} collection ${slug}`,
    });
    return next;
  });
  invalidateStorefrontCatalog();
  return collection;
}

export async function deleteCollection(slug: string, actorId?: string) {
  await mutate((state) => {
    state.catalog.products = state.catalog.products.map((product) => ({
      ...product,
      collections: product.collections.filter((item) => item !== slug),
    }));
    state.catalog.collections = state.catalog.collections.filter((item) => item.slug !== slug);
    writeAudit(state, auditActor(state, actorId), {
      action: "collection.delete",
      entity: "collection",
      entityId: slug,
      summary: `Deleted collection ${slug}`,
    });
  });
  invalidateStorefrontCatalog();
}

export async function adjustInventory(input: {
  variantId: string;
  change?: number;
  setStock?: number;
  reason?: string;
  actorId?: string;
  warehouseId?: string;
}) {
  const stock = await mutate(async (state) => {
    const match = getVariant(input.variantId, state.catalog.products);
    if (!match) throw new PlatformError("Variant not found.", 404);
    const warehouses = state.settings.warehouses ?? DEFAULT_SETTINGS.warehouses ?? [];
    const warehouseId =
      input.warehouseId ??
      warehouses[0]?.id ??
      "lahore-main";
    if (input.warehouseId && warehouses.length > 0 && !warehouses.some((w) => w.id === input.warehouseId)) {
      throw new PlatformError("Unknown warehouse.", 400);
    }
    const current = state.stock[input.variantId] ?? match.variant.stock;
    const change =
      input.setStock !== undefined ? input.setStock - current : (input.change ?? 0);
    if (change === 0 && input.setStock === undefined) {
      throw new PlatformError("Change cannot be zero.");
    }
    const next = current + change;
    if (next < 0) throw new PlatformError("Stock cannot go below zero.");
    state.stock[input.variantId] = next;
    if (dbInventoryActive()) {
      await dbSetStock(input.variantId, next);
    }
    writeAudit(state, auditActor(state, input.actorId), {
      action: "inventory.adjust",
      entity: "inventory",
      entityId: input.variantId,
      summary:
        input.setStock !== undefined
          ? `Set stock for ${input.variantId} to ${next}`
          : `Adjusted stock for ${input.variantId} by ${change}`,
      meta: { change, setStock: input.setStock, reason: input.reason, next, warehouseId },
    });
    match.variant.stock = next;
    const product = state.catalog.products.find((item) => item.id === match.product.id);
    if (product) {
      const variant = product.variants.find((item) => item.id === input.variantId);
      if (variant) variant.stock = next;
    }
    state.inventoryMovements.unshift({
      id: createId("mov"),
      variantId: input.variantId,
      change,
      type: change >= 0 ? "restock" : "manual",
      reason: input.reason,
      actorId: input.actorId,
      warehouseId,
      createdAt: new Date().toISOString(),
    });
    return next;
  });
  invalidateStorefrontCatalog();
  return stock;
}

export async function listInventory() {
  return readPlatform((state) => {
    const catalog = mergeStockIntoCatalog(state);
    return catalog.products.flatMap((product) =>
      product.variants.map((variant) => ({
        productId: product.id,
        productTitle: product.title,
        slug: product.slug,
        variantId: variant.id,
        sku: variant.sku,
        color: variant.color,
        size: variant.size,
        stock: variant.stock,
        low: variant.stock <= state.settings.lowStockThreshold,
      })),
    );
  });
}

export async function listMovements(limit = 50) {
  return readPlatform((state) => state.inventoryMovements.slice(0, limit));
}

export async function listCustomers() {
  return readPlatform((state) => {
    return state.customers.map((customer) => {
      const orders = state.orders.filter(
        (order) => order.customerId === customer.id || order.customer.email.toLowerCase() === customer.email,
      );
      return {
        ...customer,
        ordersCount: orders.length,
        lastOrderAt: orders[0]?.createdAt,
        totalSpendPkr: orders.reduce((sum, order) => sum + order.totalPkr, 0),
      };
    });
  });
}

export async function getCustomer(id: string) {
  return readPlatform((state) => {
    const customer = state.customers.find((item) => item.id === id);
    if (!customer) return undefined;
    const orders = state.orders.filter(
      (order) => order.customerId === customer.id || order.customer.email.toLowerCase() === customer.email,
    );
    const addresses = state.addresses.filter((address) => address.customerId === customer.id);
    return { customer, orders, addresses };
  });
}

export async function getCustomerByEmail(email: string) {
  return readPlatform((state) =>
    state.customers.find((item) => item.email === email.trim().toLowerCase()),
  );
}

export async function saveAddress(address: Omit<CustomerAddress, "id"> & { id?: string }) {
  return mutate((state) => {
    const next: CustomerAddress = {
      ...address,
      id: address.id ?? createId("adr"),
    };
    if (next.isDefault) {
      for (const item of state.addresses) {
        if (item.customerId === next.customerId) item.isDefault = false;
      }
    }
    const index = state.addresses.findIndex((item) => item.id === next.id);
    if (index >= 0) state.addresses[index] = next;
    else state.addresses.unshift(next);
    return next;
  });
}

export async function deleteAddress(id: string, actorId?: string) {
  return mutate((state) => {
    const before = state.addresses.length;
    const removed = state.addresses.find((item) => item.id === id);
    state.addresses = state.addresses.filter((item) => item.id !== id);
    if (state.addresses.length === before) throw new PlatformError("Address not found.", 404);
    writeAudit(state, auditActor(state, actorId), {
      action: "address.delete",
      entity: "address",
      entityId: id,
      summary: `Deleted address for customer ${removed?.customerId ?? "unknown"}`,
    });
    return { ok: true };
  });
}

export async function listDiscounts() {
  return readPlatform((state) => state.discounts);
}

export async function saveDiscount(
  input: Omit<Discount, "id" | "usedCount"> & { id?: string; usedCount?: number },
  actorId?: string,
) {
  return mutate((state) => {
    const code = input.code.trim().toUpperCase();
    const existing = state.discounts.find(
      (item) => item.code.toUpperCase() === code && item.id !== input.id,
    );
    if (existing) throw new PlatformError("That code already exists.");
    const discount: Discount = {
      id: input.id ?? createId("dsc"),
      code,
      description: input.description,
      type: input.type,
      value: input.value,
      minOrderPkr: input.minOrderPkr,
      usageLimit: input.usageLimit,
      usedCount: input.usedCount ?? 0,
      expiresAt: input.expiresAt,
      active: input.active,
    };
    const index = state.discounts.findIndex((item) => item.id === discount.id);
    const created = index < 0;
    if (index >= 0) state.discounts[index] = { ...discount, usedCount: state.discounts[index]!.usedCount };
    else state.discounts.unshift(discount);
    writeAudit(state, auditActor(state, actorId), {
      action: created ? "discount.create" : "discount.update",
      entity: "discount",
      entityId: discount.id,
      summary: `${created ? "Created" : "Updated"} discount ${discount.code}`,
    });
    return discount;
  });
}

export async function deleteDiscount(id: string, actorId?: string) {
  return mutate((state) => {
    const existing = state.discounts.find((item) => item.id === id);
    state.discounts = state.discounts.filter((item) => item.id !== id);
    writeAudit(state, auditActor(state, actorId), {
      action: "discount.delete",
      entity: "discount",
      entityId: id,
      summary: `Deleted discount ${existing?.code ?? id}`,
    });
  });
}

function customerTotpEnrolled(customer: { totpEnabled?: boolean; totpSecret?: string } | undefined) {
  return Boolean(customer?.totpEnabled && customer?.totpSecret);
}

function customerNeedsEnrollmentProof(
  state: PlatformState,
  customer: { id: string; email: string; phone?: string; fullName?: string } | undefined,
) {
  if (!customer) return false;
  const email = customer.email.toLowerCase();
  const hasOrders = state.orders.some(
    (order) =>
      order.customerId === customer.id || order.customer.email.toLowerCase() === email,
  );
  const hasAddresses = state.addresses.some((address) => address.customerId === customer.id);
  return hasOrders || hasAddresses || Boolean(customer.phone) || Boolean(customer.fullName);
}

function hashOwnershipOtp(code: string) {
  return sha256(code.trim());
}

function beginEnrollChallenge(
  state: PlatformState,
  email: string,
): {
  ok: true;
  status: "enroll";
  challengeId: string;
  secret: string;
  otpauthUrl: string;
  backupCodes: string[];
} {
  const secret = generateTotpSecret();
  const backupCodes = generateBackupCodes();
  const challengeId = createToken();
  state.customerAuth.push({
    id: challengeId,
    email,
    purpose: "enroll",
    pendingSecret: secret,
    pendingBackupCodes: backupCodes,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + CUSTOMER_AUTH_TTL_MS).toISOString(),
    attempts: 0,
  });
  return {
    ok: true as const,
    status: "enroll" as const,
    challengeId,
    secret,
    otpauthUrl: buildOtpAuthUri({
      secret,
      email,
      issuer: resolveSiteName(mergeSettings(state.settings)),
    }),
    backupCodes,
  };
}

/**
 * Start customer authenticator login.
 * - Enrolled emails → verify with authenticator (or a backup code).
 * - New emails → enroll (QR + secret + backup codes).
 * - Existing checkout emails must prove inbox ownership via emailed OTP
 *   before TOTP enrollment (order numbers / tokens alone must not take over accounts).
 */
export async function startCustomerAuth(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PlatformError("Enter a valid email.");
  }

  type StartResult =
    | { ok: true; status: "verify"; challengeId: string }
    | {
        ok: true;
        status: "enroll";
        challengeId: string;
        secret: string;
        otpauthUrl: string;
        backupCodes: string[];
      }
    | {
        ok: true;
        status: "email_proof";
        challengeId: string;
        message: string;
        code: string;
      };

  const prepared = await mutate((state): StartResult => {
    state.customerAuth = state.customerAuth ?? [];
    const recent = state.customerAuth.filter(
      (item) => item.email === email && Date.now() - new Date(item.createdAt).getTime() < 60 * 60 * 1000,
    );
    if (recent.length >= 8) {
      throw new PlatformError("Too many login attempts. Try again in an hour.", 429);
    }

    state.customerAuth = state.customerAuth.filter((item) => item.email !== email);
    const customer = state.customers.find((item) => item.email === email && !item.anonymizedAt);

    if (customerTotpEnrolled(customer)) {
      const challengeId = createToken();
      state.customerAuth.push({
        id: challengeId,
        email,
        purpose: "verify",
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + CUSTOMER_AUTH_TTL_MS).toISOString(),
        attempts: 0,
      });
      return {
        ok: true as const,
        status: "verify" as const,
        challengeId,
      };
    }

    if (customerNeedsEnrollmentProof(state, customer)) {
      if (!ownershipOtpDeliveryAllowed()) {
        throw new PlatformError(
          "This email already has an order on file. We need to email you a one-time code to prove you own the inbox before setting up an authenticator. Email delivery is not configured yet — contact the store for help.",
          503,
        );
      }
      const code = createOtpCode();
      const challengeId = createToken();
      state.customerAuth.push({
        id: challengeId,
        email,
        purpose: "email_proof",
        codeHash: hashOwnershipOtp(code),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + EMAIL_PROOF_TTL_MS).toISOString(),
        attempts: 0,
      });
      return {
        ok: true as const,
        status: "email_proof" as const,
        challengeId,
        message:
          "We sent a one-time code to this email. Enter it to prove you own the inbox, then set up your authenticator. An order number alone cannot unlock an account.",
        code,
      };
    }

    return beginEnrollChallenge(state, email);
  });

  if (prepared.status === "email_proof") {
    const delivery = await sendLoginOtpEmail(email, prepared.code, 10);
    if (!delivery.ok) {
      await mutate((state) => {
        state.customerAuth = (state.customerAuth ?? []).filter((item) => item.id !== prepared.challengeId);
      });
      throw new PlatformError(
        publicEmailError(delivery) ?? "Could not send the verification code. Try again shortly.",
        503,
      );
    }
    if (emailMode() === "mock") {
      mockOwnershipOtpInbox.set(email, prepared.code);
    } else {
      mockOwnershipOtpInbox.delete(email);
    }
    return {
      ok: true as const,
      status: "email_proof" as const,
      challengeId: prepared.challengeId,
      message: prepared.message,
    };
  }

  return prepared;
}

export async function verifyCustomerAuth(
  emailRaw: string,
  codeRaw: string,
  challengeIdRaw?: string,
) {
  const email = emailRaw.trim().toLowerCase();
  const code = codeRaw.trim();
  if (!code) throw new PlatformError("Enter the code.");

  type VerifyResult =
    | { ok: true; status: "signed_in"; sessionId: string }
    | {
        ok: true;
        status: "enroll";
        challengeId: string;
        secret: string;
        otpauthUrl: string;
        backupCodes: string[];
      };

  const result = await mutate((state): VerifyResult => {
    state.customerAuth = state.customerAuth ?? [];
    const challenge = state.customerAuth.find((item) => {
      if (item.email !== email) return false;
      if (challengeIdRaw && item.id !== challengeIdRaw) return false;
      return true;
    });
    if (!challenge) throw new PlatformError("Start sign-in again from your email.");
    if (new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new PlatformError("That sign-in step expired. Start again.");
    }
    challenge.attempts += 1;
    if (challenge.attempts > 8) {
      throw new PlatformError("Too many attempts. Start sign-in again.", 429);
    }

    let customer = state.customers.find((item) => item.email === email && !item.anonymizedAt);

    if (challenge.purpose === "email_proof") {
      if (!challenge.codeHash || !tokensMatch(challenge.codeHash, hashOwnershipOtp(code))) {
        throw new PlatformError("Invalid or expired email code.", 401);
      }
      // Ownership proven — strip the OTP challenge and issue TOTP enrollment.
      state.customerAuth = state.customerAuth.filter((item) => item.id !== challenge.id);
      mockOwnershipOtpInbox.delete(email);
      return beginEnrollChallenge(state, email);
    }

    if (challenge.purpose === "enroll") {
      if (!challenge.pendingSecret) {
        throw new PlatformError("Enrollment expired. Start again.");
      }
      if (!verifyTotpCode(challenge.pendingSecret, code)) {
        throw new PlatformError("Invalid authenticator code.", 401);
      }
      if (!customer) {
        customer = {
          id: createId("cus"),
          email,
          createdAt: new Date().toISOString(),
        };
        state.customers.unshift(customer);
      }
      customer.totpSecret = sealSecret(challenge.pendingSecret);
      customer.totpEnabled = true;
      customer.totpEnabledAt = new Date().toISOString();
      customer.totpBackupHashes = (challenge.pendingBackupCodes ?? []).map(hashBackupCode);
      customer.lastLoginAt = new Date().toISOString();
    } else if (challenge.purpose === "verify") {
      if (!customerTotpEnrolled(customer) || !customer?.totpSecret) {
        throw new PlatformError("Authenticator is not set up for this email. Start again to enroll.");
      }
      let accepted = false;
      try {
        accepted = verifyTotpCode(openSecret(customer.totpSecret), code);
      } catch {
        accepted = false;
      }
      if (!accepted) {
        const backupHash = hashBackupCode(normalizeBackupCode(code));
        const idx = (customer.totpBackupHashes ?? []).indexOf(backupHash);
        if (idx >= 0) {
          customer.totpBackupHashes = (customer.totpBackupHashes ?? []).filter((_, i) => i !== idx);
          accepted = true;
        }
      }
      if (!accepted) {
        throw new PlatformError("Invalid authenticator or backup code.", 401);
      }
      customer.lastLoginAt = new Date().toISOString();
    } else {
      throw new PlatformError("Start sign-in again from your email.");
    }

    state.customerAuth = state.customerAuth.filter((item) => item.email !== email);
    const sessionId = createToken();
    state.sessions.push({
      id: hashSessionToken(sessionId),
      kind: "customer",
      userId: customer!.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + CUSTOMER_SESSION_MS).toISOString(),
    });
    return { ok: true as const, status: "signed_in" as const, sessionId };
  });

  if (result.status === "signed_in") {
    await setSessionCookie(CUSTOMER_COOKIE, result.sessionId, CUSTOMER_SESSION_MS);
    return { ok: true as const, status: "signed_in" as const };
  }
  return result;
}

/** @deprecated Email OTP retired — use startCustomerAuth. */
export async function requestCustomerOtp(emailRaw: string) {
  return startCustomerAuth(emailRaw);
}

/** @deprecated Email OTP retired — use verifyCustomerAuth. */
export async function verifyCustomerOtp(emailRaw: string, code: string, challengeId?: string) {
  return verifyCustomerAuth(emailRaw, code, challengeId);
}

type AdminAuthChallengeResult =
  | { kind: "mfa"; challengeId: string }
  | {
      kind: "setup";
      challengeId: string;
      secret: string;
      otpauthUrl: string;
      email: string;
    }
  | { kind: "ok"; sessionId: string };

function createAdminAuthChallenge(
  state: PlatformState,
  user: AdminUser,
  auditAction: "admin.login" | "admin.login_google",
  options?: { forceMfa?: boolean },
): AdminAuthChallengeResult {
  // Google desk path always requires TOTP (even if ADMIN_MFA_REQUIRED=0).
  const policyRequires =
    options?.forceMfa === true || adminRoleRequiresMfa(user.role);
  const enrolled = Boolean(user.mfaEnabled && user.mfaSecret);

  if (enrolled) {
    const challengeId = createToken();
    state.mfaChallenges = state.mfaChallenges ?? [];
    state.mfaChallenges.push({
      id: challengeId,
      userId: user.id,
      purpose: "verify",
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + MFA_CHALLENGE_MS).toISOString(),
    });
    return { kind: "mfa", challengeId };
  }

  if (policyRequires && !enrolled) {
    const now = Date.now();
    state.mfaChallenges = state.mfaChallenges ?? [];
    // Reuse a live setup challenge so redoing Google mid-enroll does not mint a
    // new secret while the owner still has the previous one in their authenticator.
    const existing = state.mfaChallenges.find(
      (item) =>
        item.userId === user.id &&
        item.purpose === "setup" &&
        Boolean(item.pendingSecret) &&
        new Date(item.expiresAt).getTime() > now,
    );
    if (existing?.pendingSecret) {
      existing.expiresAt = new Date(now + MFA_CHALLENGE_MS).toISOString();
      return {
        kind: "setup",
        challengeId: existing.id,
        secret: existing.pendingSecret,
        otpauthUrl: buildOtpAuthUri({
          secret: existing.pendingSecret,
          email: user.email,
          issuer: resolveSiteName(mergeSettings(state.settings)),
        }),
        email: user.email,
      };
    }
    const challengeId = createToken();
    const pendingSecret = generateTotpSecret();
    state.mfaChallenges.push({
      id: challengeId,
      userId: user.id,
      purpose: "setup",
      pendingSecret,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(now + MFA_CHALLENGE_MS).toISOString(),
    });
    return {
      kind: "setup",
      challengeId,
      secret: pendingSecret,
      otpauthUrl: buildOtpAuthUri({
        secret: pendingSecret,
        email: user.email,
        issuer: resolveSiteName(mergeSettings(state.settings)),
      }),
      email: user.email,
    };
  }

  user.lastLoginAt = new Date().toISOString();
  const sessionId = createToken();
  replaceAdminSessions(state, user.id, sessionId);
  writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
    action: auditAction,
    entity: "admin",
    entityId: user.id,
    summary:
      auditAction === "admin.login_google"
        ? `Admin Google login ${user.email}`
        : `Admin login ${user.email}`,
  });
  return { kind: "ok", sessionId };
}

async function finalizeAdminAuthChallenge(result: AdminAuthChallengeResult) {
  if (result.kind === "mfa") {
    await setSessionCookie(ADMIN_MFA_COOKIE, result.challengeId, MFA_CHALLENGE_MS, "strict");
    return { ok: false as const, mfaRequired: true as const, challengeId: result.challengeId };
  }
  if (result.kind === "setup") {
    await setSessionCookie(ADMIN_MFA_COOKIE, result.challengeId, MFA_CHALLENGE_MS, "strict");
    return {
      ok: false as const,
      mfaSetupRequired: true as const,
      challengeId: result.challengeId,
      secret: result.secret,
      otpauthUrl: result.otpauthUrl,
      email: result.email,
    };
  }
  await setSessionCookie(ADMIN_COOKIE, result.sessionId, ADMIN_SESSION_MS, "strict");
  const jar = await cookies();
  jar.delete(ADMIN_MFA_COOKIE);
  return { ok: true as const };
}

export async function loginAdmin(emailRaw: string, password: string) {
  if (adminGoogleSignInEnforced()) {
    throw new PlatformError(
      "Staff sign-in requires Google and authenticator MFA. Use Continue with Google.",
      403,
    );
  }

  const email = emailRaw.trim().toLowerCase();
  // Same allowlist as Google desk login (OWNER_EMAIL / ADMIN_ALLOWED_EMAILS / ADMIN_EMAIL).
  if (!isAdminEmailAllowed(email)) {
    throw new PlatformError("Invalid email or password.", 401);
  }
  const result = await mutate(async (state) => {
    const user = state.adminUsers.find((item) => item.email === email);
    if (!user || !user.active) throw new PlatformError("Invalid email or password.", 401);
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw new PlatformError("Invalid email or password.", 401);
    return createAdminAuthChallenge(state, user, "admin.login");
  });

  return finalizeAdminAuthChallenge(result);
}

/**
 * After a verified Google identity, continue into the same MFA / session path as password login.
 * Does not auto-provision desk accounts — email must already exist, be active, and
 * appear on OWNER_EMAIL / ADMIN_ALLOWED_EMAILS / ADMIN_EMAIL.
 *
 * User-facing errors stay generic (no enumeration). Ops logs use reason codes only —
 * never email addresses.
 */
export async function loginAdminWithGoogle(identity: GoogleUserInfo) {
  const deny = (reason: string): never => {
    console.error(`[admin-google] deny reason=${reason}`);
    throw new PlatformError(ADMIN_LOGIN_DENIED_MESSAGE, 403);
  };

  if (!identity.emailVerified) {
    deny("email_unverified");
  }
  const email = identity.email.trim().toLowerCase();
  if (!isAdminEmailAllowed(email)) {
    // Common misconfig: OWNER_EMAIL is a non-Gmail seed while Google returns @gmail.com.
    deny("allowlist_miss");
  }
  const result = await mutate(async (state) => {
    const user = state.adminUsers.find((item) => item.email === email);
    if (!user || !user.active) {
      console.error("[admin-google] deny reason=no_active_staff");
      throw new PlatformError(ADMIN_LOGIN_DENIED_MESSAGE, 403);
    }
    user.googleSub = identity.sub;
    if (identity.name && !user.name.trim()) {
      user.name = identity.name;
    }
    return createAdminAuthChallenge(state, user, "admin.login_google", {
      forceMfa: true,
    });
  });

  return finalizeAdminAuthChallenge(result);
}

/**
 * Storefront Google sign-in: verified Gmail links or creates a customer session.
 * Does not require customer TOTP and never sets staff cookies.
 */
export async function loginCustomerWithGoogle(identity: GoogleUserInfo) {
  if (!identity.emailVerified) {
    throw new PlatformError("Verify your Google email before signing in.", 403);
  }
  const email = identity.email.trim().toLowerCase();
  const sub = identity.sub.trim();
  if (!sub) {
    throw new PlatformError("Google account is missing an identity.", 403);
  }

  const sessionId = await mutate((state) => {
    const bySub = state.customers.find(
      (item) => item.googleSub === sub && !item.anonymizedAt,
    );
    const byEmail = state.customers.find(
      (item) => item.email === email && !item.anonymizedAt,
    );

    if (bySub && byEmail && bySub.id !== byEmail.id) {
      throw new PlatformError(
        "That Google account is already linked to a different customer profile. Contact support.",
        403,
      );
    }

    let customer = bySub ?? byEmail;
    if (!customer) {
      customer = {
        id: createId("cus"),
        email,
        fullName: identity.name,
        googleSub: sub,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      state.customers.unshift(customer);
    } else {
      customer.googleSub = sub;
      if (customer.email !== email) {
        const emailTaken = state.customers.some(
          (item) => item.id !== customer!.id && item.email === email && !item.anonymizedAt,
        );
        if (emailTaken) {
          throw new PlatformError(
            "That Google email belongs to another account. Contact support.",
            403,
          );
        }
        customer.email = email;
      }
      if (identity.name && !customer.fullName?.trim()) {
        customer.fullName = identity.name;
      }
      customer.lastLoginAt = new Date().toISOString();
    }

    // Drop pending authenticator challenges for this inbox — Google already proved ownership.
    state.customerAuth = (state.customerAuth ?? []).filter((item) => item.email !== email);

    const sessionId = createToken();
    state.sessions.push({
      id: hashSessionToken(sessionId),
      kind: "customer",
      userId: customer.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + CUSTOMER_SESSION_MS).toISOString(),
    });
    return sessionId;
  });

  await setSessionCookie(CUSTOMER_COOKIE, sessionId, CUSTOMER_SESSION_MS);
  return { ok: true as const, status: "signed_in" as const };
}

/** Pending MFA setup details for the short-lived gl_admin_mfa cookie (OAuth redirect return). */
export async function getPendingAdminMfaSetup() {
  const jar = await cookies();
  const challengeId = jar.get(ADMIN_MFA_COOKIE)?.value;
  if (!challengeId) return null;
  return readPlatform((state) => {
    const challenge = (state.mfaChallenges ?? []).find((item) => item.id === challengeId);
    if (!challenge || challenge.purpose !== "setup" || !challenge.pendingSecret) return null;
    if (new Date(challenge.expiresAt).getTime() < Date.now()) return null;
    const user = state.adminUsers.find((item) => item.id === challenge.userId && item.active);
    if (!user) return null;
    return {
      challengeId: challenge.id,
      secret: challenge.pendingSecret,
      otpauthUrl: buildOtpAuthUri({
        secret: challenge.pendingSecret,
        email: user.email,
        issuer: resolveSiteName(mergeSettings(state.settings)),
      }),
      email: user.email,
    };
  });
}

/** True when gl_admin_mfa points at a live verify challenge. */
export async function getPendingAdminMfaVerify() {
  const jar = await cookies();
  const challengeId = jar.get(ADMIN_MFA_COOKIE)?.value;
  if (!challengeId) return null;
  return readPlatform((state) => {
    const challenge = (state.mfaChallenges ?? []).find((item) => item.id === challengeId);
    if (!challenge || challenge.purpose !== "verify") return null;
    if (new Date(challenge.expiresAt).getTime() < Date.now()) return null;
    const user = state.adminUsers.find((item) => item.id === challenge.userId && item.active);
    if (!user) return null;
    return { challengeId: challenge.id, email: user.email };
  });
}

export async function verifyAdminMfa(code: string, challengeIdRaw?: string) {
  const jar = await cookies();
  const challengeId = challengeIdRaw || jar.get(ADMIN_MFA_COOKIE)?.value;
  if (!challengeId) throw new PlatformError("MFA challenge expired. Sign in again.", 401);

  const sessionId = await mutate((state) => {
    const challenge = (state.mfaChallenges ?? []).find((item) => item.id === challengeId);
    if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new PlatformError("MFA challenge expired. Sign in again.", 401);
    }
    if (challenge.purpose !== "verify") {
      throw new PlatformError("Complete MFA enrollment first.", 400);
    }
    const user = state.adminUsers.find((item) => item.id === challenge.userId && item.active);
    if (!user?.mfaSecret || !user.mfaEnabled) {
      throw new PlatformError("MFA is not enabled for this account.", 400);
    }
    if (!verifyStoredTotp(user.mfaSecret, code)) {
      throw new PlatformError("Invalid authenticator code.", 401);
    }
    state.mfaChallenges = (state.mfaChallenges ?? []).filter((item) => item.id !== challengeId);
    user.lastLoginAt = new Date().toISOString();
    const sessionId = createToken();
    replaceAdminSessions(state, user.id, sessionId);
    writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
      action: "admin.login_mfa",
      entity: "admin",
      entityId: user.id,
      summary: `Admin MFA login ${user.email}`,
    });
    return sessionId;
  });

  await setSessionCookie(ADMIN_COOKIE, sessionId, ADMIN_SESSION_MS, "strict");
  jar.delete(ADMIN_MFA_COOKIE);
  return { ok: true as const };
}

export async function completeAdminMfaSetup(code: string, challengeIdRaw?: string) {
  const jar = await cookies();
  const challengeId = challengeIdRaw || jar.get(ADMIN_MFA_COOKIE)?.value;
  if (!challengeId) throw new PlatformError("MFA setup expired. Sign in again.", 401);

  const sessionId = await mutate((state) => {
    const challenge = (state.mfaChallenges ?? []).find((item) => item.id === challengeId);
    if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new PlatformError("MFA setup expired. Sign in again.", 401);
    }
    if (challenge.purpose !== "setup" || !challenge.pendingSecret) {
      throw new PlatformError("No MFA setup in progress.", 400);
    }
    const user = state.adminUsers.find((item) => item.id === challenge.userId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    if (!verifyTotpCode(challenge.pendingSecret, code)) {
      throw new PlatformError("Invalid authenticator code.", 401);
    }
    user.mfaSecret = sealSecret(challenge.pendingSecret);
    user.mfaEnabled = true;
    user.mfaEnabledAt = new Date().toISOString();
    user.lastLoginAt = new Date().toISOString();
    state.mfaChallenges = (state.mfaChallenges ?? []).filter((item) => item.id !== challengeId);
    const sessionId = createToken();
    replaceAdminSessions(state, user.id, sessionId);
    writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
      action: "mfa.enroll",
      entity: "admin",
      entityId: user.id,
      summary: `Enrolled MFA for ${user.email} at login`,
    });
    return sessionId;
  });

  await setSessionCookie(ADMIN_COOKIE, sessionId, ADMIN_SESSION_MS, "strict");
  jar.delete(ADMIN_MFA_COOKIE);
  return { ok: true as const };
}

export async function beginMfaEnrollment(actorId: string) {
  return mutate((state) => {
    const user = state.adminUsers.find((item) => item.id === actorId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    if (user.mfaEnabled) throw new PlatformError("MFA is already enabled.");
    const now = Date.now();
    state.mfaChallenges = state.mfaChallenges ?? [];
    const existing = state.mfaChallenges.find(
      (item) =>
        item.userId === user.id &&
        item.purpose === "setup" &&
        Boolean(item.pendingSecret) &&
        new Date(item.expiresAt).getTime() > now,
    );
    if (existing?.pendingSecret) {
      existing.expiresAt = new Date(now + MFA_CHALLENGE_MS).toISOString();
      return {
        challengeId: existing.id,
        secret: existing.pendingSecret,
        otpauthUrl: buildOtpAuthUri({
          secret: existing.pendingSecret,
          email: user.email,
          issuer: resolveSiteName(mergeSettings(state.settings)),
        }),
      };
    }
    const secret = generateTotpSecret();
    const challengeId = createToken();
    state.mfaChallenges.push({
      id: challengeId,
      userId: user.id,
      purpose: "setup",
      pendingSecret: secret,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(now + MFA_CHALLENGE_MS).toISOString(),
    });
    return {
      challengeId,
      secret,
      otpauthUrl: buildOtpAuthUri({
        secret,
        email: user.email,
        issuer: resolveSiteName(mergeSettings(state.settings)),
      }),
    };
  });
}

/**
 * Drop enrolled MFA + pending challenges so the next Google login shows a fresh
 * enroll screen. Used for recovery when a sealed secret or mid-enroll state is stuck.
 * Does not print or return secrets.
 */
export async function resetAdminMfa(actorId: string, options?: { force?: boolean }) {
  return mutate((state) => {
    const user = state.adminUsers.find((item) => item.id === actorId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    user.mfaEnabled = false;
    user.mfaSecret = undefined;
    user.mfaEnabledAt = undefined;
    state.mfaChallenges = (state.mfaChallenges ?? []).filter(
      (item) => item.userId !== user.id,
    );
    writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
      action: "mfa.reset",
      entity: "admin",
      entityId: user.id,
      summary: options?.force
        ? `Forced MFA reset for ${user.email}`
        : `Reset MFA for ${user.email}`,
    });
    return { ok: true as const, mfaEnabled: false as const };
  });
}

/** Mint a brand-new setup secret for the pending gl_admin_mfa challenge (or actor). */
export async function regenerateAdminMfaSetup(challengeIdRaw?: string) {
  const jar = await cookies();
  const challengeId = challengeIdRaw || jar.get(ADMIN_MFA_COOKIE)?.value;
  if (!challengeId) throw new PlatformError("MFA setup expired. Sign in again.", 401);

  const result = await mutate((state) => {
    const challenge = (state.mfaChallenges ?? []).find((item) => item.id === challengeId);
    if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new PlatformError("MFA setup expired. Sign in again.", 401);
    }
    if (challenge.purpose !== "setup") {
      throw new PlatformError("No MFA setup in progress.", 400);
    }
    const user = state.adminUsers.find((item) => item.id === challenge.userId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    if (user.mfaEnabled) {
      // Stuck enroll UI while flag says enrolled — clear so they can finish.
      user.mfaEnabled = false;
      user.mfaSecret = undefined;
      user.mfaEnabledAt = undefined;
    }
    const pendingSecret = generateTotpSecret();
    challenge.pendingSecret = pendingSecret;
    challenge.createdAt = new Date().toISOString();
    challenge.expiresAt = new Date(Date.now() + MFA_CHALLENGE_MS).toISOString();
    // Drop other setup challenges for this user so only one secret is live.
    state.mfaChallenges = (state.mfaChallenges ?? []).filter(
      (item) => item.id === challenge.id || item.userId !== user.id || item.purpose !== "setup",
    );
    return {
      challengeId: challenge.id,
      secret: pendingSecret,
      otpauthUrl: buildOtpAuthUri({
        secret: pendingSecret,
        email: user.email,
        issuer: resolveSiteName(mergeSettings(state.settings)),
      }),
      email: user.email,
    };
  });

  await setSessionCookie(ADMIN_MFA_COOKIE, result.challengeId, MFA_CHALLENGE_MS, "strict");
  return result;
}

export async function confirmMfaEnrollment(actorId: string, challengeId: string, code: string) {
  return mutate((state) => {
    const user = state.adminUsers.find((item) => item.id === actorId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    const challenge = (state.mfaChallenges ?? []).find(
      (item) => item.id === challengeId && item.userId === actorId && item.purpose === "setup",
    );
    if (!challenge?.pendingSecret || new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new PlatformError("Enrollment expired. Start again.");
    }
    if (!verifyTotpCode(challenge.pendingSecret, code)) {
      throw new PlatformError("Invalid authenticator code.", 401);
    }
    user.mfaSecret = sealSecret(challenge.pendingSecret);
    user.mfaEnabled = true;
    user.mfaEnabledAt = new Date().toISOString();
    state.mfaChallenges = (state.mfaChallenges ?? []).filter((item) => item.id !== challengeId);
    writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
      action: "mfa.enroll",
      entity: "admin",
      entityId: user.id,
      summary: `Enrolled MFA for ${user.email}`,
    });
    return { ok: true as const, mfaEnabled: true as const };
  });
}

export async function disableMfa(actorId: string, code: string) {
  return mutate((state) => {
    const user = state.adminUsers.find((item) => item.id === actorId && item.active);
    if (!user) throw new PlatformError("Account not found.", 404);
    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new PlatformError("MFA is not enabled.");
    }
    if (adminRoleRequiresMfa(user.role)) {
      throw new PlatformError(
        "ADMIN_MFA_REQUIRED is on — owner/admin/staff cannot disable MFA.",
      );
    }
    if (!verifyStoredTotp(user.mfaSecret, code)) {
      throw new PlatformError("Invalid authenticator code.", 401);
    }
    user.mfaEnabled = false;
    user.mfaSecret = undefined;
    user.mfaEnabledAt = undefined;
    writeAudit(state, { id: user.id, email: user.email, role: user.role }, {
      action: "mfa.disable",
      entity: "admin",
      entityId: user.id,
      summary: `Disabled MFA for ${user.email}`,
    });
    return { ok: true as const, mfaEnabled: false as const };
  });
}

export async function getMfaStatus(actorId: string) {
  return readPlatform((state) => {
    const user = state.adminUsers.find((item) => item.id === actorId);
    if (!user) throw new PlatformError("Account not found.", 404);
    return {
      mfaEnabled: Boolean(user.mfaEnabled),
      mfaEnabledAt: user.mfaEnabledAt,
      policyRequired: adminRoleRequiresMfa(user.role),
      role: user.role,
    };
  });
}

export async function previewProductCsv(csvText: string) {
  return readPlatform((state) => {
    const catalog = mergeStockIntoCatalog(state);
    return parseProductCsv(csvText, catalog.products);
  });
}

export async function importProductCsv(csvText: string, actorId: string) {
  const result = await mutate(async (state) => {
    const catalog = mergeStockIntoCatalog(state);
    const parsed = parseProductCsv(csvText, catalog.products);
    if (parsed.errors.length) {
      throw new PlatformError(
        `CSV has ${parsed.errors.length} validation error(s). Fix them before importing.`,
      );
    }
    const built = buildProductsFromCsv(parsed.rows, catalog.products);
    const now = new Date().toISOString();
    for (const product of built.products) {
      const existingIndex = state.catalog.products.findIndex((item) => item.id === product.id);
      if (existingIndex >= 0) state.catalog.products[existingIndex] = product;
      else state.catalog.products.unshift(product);
      for (const variant of product.variants) {
        const previous = state.stock[variant.id];
        state.stock[variant.id] = variant.stock;
        if (previous === undefined || previous !== variant.stock) {
          if (dbInventoryActive()) {
            await dbSetStock(variant.id, variant.stock);
          }
          state.inventoryMovements.unshift({
            id: createId("mov"),
            variantId: variant.id,
            change: previous === undefined ? variant.stock : variant.stock - previous,
            type: "restock",
            actorId,
            reason: "CSV import",
            createdAt: now,
          });
        }
      }
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "product.csv_import",
      entity: "product",
      summary: `CSV import: ${built.created} created, ${built.updated} updated`,
      meta: { created: built.created, updated: built.updated, skus: parsed.rows.map((row) => row.sku) },
    });
    return {
      created: built.created,
      updated: built.updated,
      products: built.products.map((product) => ({
        id: product.id,
        slug: product.slug,
        title: product.title,
        variants: product.variants.length,
      })),
    };
  });
  invalidateStorefrontCatalog();
  return result;
}

export async function exportProductCsv() {
  return readPlatform((state) => productsToCsv(mergeStockIntoCatalog(state).products));
}

/** Orders summary CSV for admin BI export (date, status, payment, totals). */
export async function exportOrdersAnalyticsCsv() {
  return readPlatform((state) => {
    const header = [
      "date",
      "orderNumber",
      "status",
      "paymentMethod",
      "paymentStatus",
      "subtotalPkr",
      "shippingPkr",
      "taxPkr",
      "discountPkr",
      "totalPkr",
      "currency",
    ];
    const escape = escapeCsvCell;
    const rows = [...state.orders]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((order) =>
        [
          order.createdAt,
          order.orderNumber,
          order.status,
          order.paymentMethod,
          order.paymentStatus,
          String(order.subtotalPkr),
          String(order.shippingPkr),
          String(order.taxPkr ?? 0),
          String(order.discountPkr ?? 0),
          String(order.totalPkr),
          order.currency,
        ]
          .map(escape)
          .join(","),
      );
    return [header.join(","), ...rows].join("\n");
  });
}

export async function listAuditLogs(filters?: {
  action?: string;
  actorEmail?: string;
  entity?: string;
  q?: string;
  limit?: number;
}) {
  return readPlatform((state) => {
    const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 500);
    let rows = [...(state.auditLogs ?? [])];
    if (filters?.action) {
      const needle = filters.action.toLowerCase();
      rows = rows.filter((row) => row.action.toLowerCase().includes(needle));
    }
    if (filters?.actorEmail) {
      const needle = filters.actorEmail.toLowerCase();
      rows = rows.filter((row) => row.actorEmail.toLowerCase().includes(needle));
    }
    if (filters?.entity) {
      const needle = filters.entity.toLowerCase();
      rows = rows.filter((row) => row.entity.toLowerCase().includes(needle));
    }
    if (filters?.q) {
      const needle = filters.q.toLowerCase();
      rows = rows.filter(
        (row) =>
          row.summary.toLowerCase().includes(needle) ||
          row.action.toLowerCase().includes(needle) ||
          row.actorEmail.toLowerCase().includes(needle) ||
          (row.entityId ?? "").toLowerCase().includes(needle),
      );
    }
    return rows.slice(0, limit) as AuditEntry[];
  });
}

export async function logout(kind: "customer" | "admin") {
  const name = kind === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE;
  const jar = await cookies();
  const token = jar.get(name)?.value;
  if (token) {
    await mutate((state) => {
      removeSessionByCookieToken(state, token);
    });
  }
  jar.delete(name);
  if (kind === "admin") {
    jar.delete(ADMIN_MFA_COOKIE);
    jar.delete(ADMIN_OAUTH_STATE_COOKIE);
  }
}

async function setSessionCookie(
  name: string,
  value: string,
  maxAgeMs: number,
  sameSite: "lax" | "strict" = "lax",
) {
  const jar = await cookies();
  jar.set(name, value, {
    httpOnly: true,
    sameSite,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(maxAgeMs / 1000),
  });
}

export const getCustomerSession = cache(async () => {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_COOKIE)?.value;
  if (!token) return undefined;
  return readPlatform((state) => {
    const session = findSessionByCookieToken(state, token, "customer");
    if (!session) return undefined;
    const customer = state.customers.find((item) => item.id === session.userId);
    if (!customer) return undefined;
    const addresses = state.addresses.filter((item) => item.customerId === customer.id);
    return { customer, addresses, session };
  });
});

export const getAdminSession = cache(async () => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return undefined;
  return readPlatform((state) => {
    const session = findSessionByCookieToken(state, token, "admin");
    if (!session) return undefined;
    const user = state.adminUsers.find((item) => item.id === session.userId && item.active);
    if (!user) return undefined;
    return { user, session };
  });
});

export async function requireAdmin(permission?: Permission) {
  const session = await getAdminSession();
  if (!session) throw new PlatformError("Sign in required.", 401);

  const lastSeenRaw = session.session.lastSeenAt || session.session.createdAt;
  const lastSeenMs = new Date(lastSeenRaw).getTime();
  if (!Number.isFinite(lastSeenMs) || Date.now() - lastSeenMs > ADMIN_IDLE_MS) {
    await logout("admin");
    throw new PlatformError("Session expired due to inactivity. Sign in again.", 401);
  }
  if (Date.now() - lastSeenMs > ADMIN_IDLE_TOUCH_MS) {
    const storedSessionId = session.session.id;
    await mutate((state) => {
      const row = state.sessions.find(
        (item) => item.id === storedSessionId && item.kind === "admin",
      );
      if (row) row.lastSeenAt = new Date().toISOString();
    });
  }

  if (permission && !can(session.user.role, permission)) {
    throw new PlatformError("You do not have access to this action.", 403);
  }
  return session;
}

export async function listAdminUsers() {
  return readPlatform((state) =>
    state.adminUsers.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      active: user.active,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      mfaEnabled: Boolean(user.mfaEnabled),
    })),
  );
}

export async function saveAdminUser(input: {
  id?: string;
  email: string;
  name: string;
  role: Role;
  password?: string;
  active?: boolean;
  actorRole: Role;
  actorId?: string;
}) {
  if (input.role === "owner" && input.actorRole !== "owner") {
    throw new PlatformError("Only the owner can assign the owner role.", 403);
  }
  return mutate(async (state) => {
    const email = input.email.trim().toLowerCase();
    if (input.id) {
      const user = state.adminUsers.find((item) => item.id === input.id);
      if (!user) throw new PlatformError("User not found.", 404);
      if (user.role === "owner" && input.actorRole !== "owner") {
        throw new PlatformError("The owner account cannot be edited.", 403);
      }
      const nextRole = input.role;
      const nextActive = input.active !== undefined ? input.active : user.active;
      const wasActiveOwner = user.role === "owner" && user.active;
      const remainsActiveOwner = nextRole === "owner" && nextActive;
      if (wasActiveOwner && !remainsActiveOwner) {
        const otherActiveOwners = state.adminUsers.filter(
          (item) => item.id !== user.id && item.role === "owner" && item.active,
        );
        if (otherActiveOwners.length === 0) {
          throw new PlatformError("Cannot remove or deactivate the last owner.", 400);
        }
      }
      const roleChanged = user.role !== nextRole;
      const deactivated = user.active && nextActive === false;
      user.email = email;
      user.name = input.name;
      user.role = nextRole;
      if (input.active !== undefined) user.active = input.active;
      const passwordChanged = Boolean(input.password);
      if (input.password) user.passwordHash = await hashPassword(input.password);
      if (passwordChanged || roleChanged || deactivated) {
        state.sessions = state.sessions.filter(
          (session) => !(session.kind === "admin" && session.userId === user.id),
        );
      }
      writeAudit(state, auditActor(state, input.actorId), {
        action: "user.save",
        entity: "admin_user",
        entityId: user.id,
        summary: `Updated admin user ${user.email}`,
        meta: {
          role: user.role,
          active: user.active,
          sessionsInvalidated: passwordChanged || roleChanged || deactivated,
        },
      });
      return publicAdmin(user);
    }
    if (state.adminUsers.some((item) => item.email === email)) {
      throw new PlatformError("An account with that email already exists.");
    }
    if (!input.password) throw new PlatformError("Set an initial password.");
    const user: AdminUser = {
      id: createId("usr"),
      email,
      name: input.name,
      role: input.role,
      passwordHash: await hashPassword(input.password),
      active: input.active ?? true,
      createdAt: new Date().toISOString(),
    };
    state.adminUsers.push(user);
    writeAudit(state, auditActor(state, input.actorId), {
      action: "user.save",
      entity: "admin_user",
      entityId: user.id,
      summary: `Created admin user ${user.email}`,
      meta: { role: user.role },
    });
    return publicAdmin(user);
  });
}

export async function deleteAdminUser(input: { id: string; actorRole: Role; actorId?: string }) {
  if (input.actorRole !== "owner") {
    throw new PlatformError("Only the owner can delete admin users.", 403);
  }
  return mutate((state) => {
    const index = state.adminUsers.findIndex((item) => item.id === input.id);
    if (index < 0) throw new PlatformError("User not found.", 404);
    const user = state.adminUsers[index]!;
    if (user.role === "owner") {
      throw new PlatformError("Owner accounts cannot be deleted. Demote only when another owner exists.", 400);
    }
    if (input.actorId && user.id === input.actorId) {
      throw new PlatformError("You cannot delete your own account while signed in.", 400);
    }
    const activeOwners = state.adminUsers.filter((item) => item.role === "owner" && item.active);
    if (activeOwners.length === 0) {
      throw new PlatformError("Cannot delete admin users while no active owner remains.", 400);
    }
    state.adminUsers.splice(index, 1);
    state.sessions = state.sessions.filter(
      (session) => !(session.kind === "admin" && session.userId === user.id),
    );
    writeAudit(state, auditActor(state, input.actorId), {
      action: "user.delete",
      entity: "admin_user",
      entityId: user.id,
      summary: `Deleted admin user ${user.email}`,
      meta: { role: user.role },
    });
    return { id: user.id };
  });
}

function publicAdmin(user: AdminUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    mfaEnabled: Boolean(user.mfaEnabled),
  };
}

export async function getDashboardMetrics() {
  return readPlatform((state) => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const todayOrders = state.orders.filter((order) => order.createdAt >= start && order.status !== "cancelled");
    const revenueToday = todayOrders.reduce((sum, order) => sum + order.totalPkr, 0);
    const pending = state.orders.filter(
      (order) => order.status === "pending" || order.status === "confirmed" || order.status === "processing",
    );
    const catalog = mergeStockIntoCatalog(state);
    const lowStock = catalog.products.flatMap((product) =>
      product.variants
        .filter((variant) => variant.stock <= state.settings.lowStockThreshold)
        .map((variant) => ({
          productTitle: product.title,
          variantId: variant.id,
          color: variant.color,
          size: variant.size,
          stock: variant.stock,
        })),
    );
    const counts = new Map<string, { title: string; quantity: number; revenue: number }>();
    for (const order of state.orders) {
      if (order.status === "cancelled") continue;
      for (const line of order.items) {
        const current = counts.get(line.productId) ?? { title: line.productTitle, quantity: 0, revenue: 0 };
        current.quantity += line.quantity;
        current.revenue += line.totalPkr;
        counts.set(line.productId, current);
      }
    }
    const topProducts = [...counts.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    const paidOrders = state.orders.filter(
      (order) => order.paymentStatus === "paid" && order.status !== "cancelled",
    );
    const revenueAllTime = paidOrders.reduce((sum, order) => sum + order.totalPkr, 0);
    const statusBreakdown = state.orders.reduce<Record<string, number>>((acc, order) => {
      acc[order.status] = (acc[order.status] ?? 0) + 1;
      return acc;
    }, {});
    const openReturns = (state.returns ?? []).filter(
      (item) => item.status === "requested" || item.status === "approved",
    ).length;
    const pendingReviews = (state.reviews ?? []).filter((item) => item.status === "pending").length;
    return {
      ordersToday: todayOrders.length,
      revenueToday,
      pendingOrders: pending.length,
      lowStockCount: lowStock.length,
      lowStock,
      recentOrders: state.orders.slice(0, 8),
      topProducts,
      totalOrders: state.orders.length,
      totalCustomers: state.customers.length,
      publishedProducts: catalog.products.filter((product) => product.status !== "archived").length,
      revenueAllTime,
      statusBreakdown,
      openReturns,
      pendingReviews,
      activeDiscounts: state.discounts.filter((item) => item.active).length,
    };
  });
}

export function shippingCostFromSettings(subtotalPkr: number, countryCode: string, settings: StoreSettings) {
  return resolveShippingOption(countryCode, undefined, subtotalPkr, settings).amountPkr;
}

export async function attachStripePaymentIntent(orderNumber: string, paymentIntentId: string) {
  return mutate((state) => {
    const order = state.orders.find(
      (item) => item.orderNumber === orderNumber || item.orderNumber === orderNumber.toUpperCase(),
    );
    if (!order) throw new PlatformError("Order not found.", 404);
    order.stripePaymentIntentId = paymentIntentId;
    order.updatedAt = new Date().toISOString();
    return order;
  });
}

export async function wasStripeWebhookEventProcessed(eventId: string) {
  return readPlatform((state) => isStripeEventProcessed(state.processedStripeEvents, eventId));
}

export async function markStripeWebhookEventProcessed(eventId: string) {
  await mutate((state) => {
    state.processedStripeEvents = markStripeEventProcessed(state.processedStripeEvents, eventId);
  });
}

export async function markOrderPaid(orderNumber: string, stripeSessionId?: string) {
  const result = await mutate((state) => {
    const order = state.orders.find(
      (item) => item.orderNumber === orderNumber || item.orderNumber === orderNumber.toUpperCase(),
    );
    if (!order) throw new PlatformError("Order not found.", 404);
    if (order.paymentMethod === "stripe" && stripeSessionId) {
      const knownPi = order.stripePaymentIntentId;
      const knownSession = order.stripeSessionId;
      if (knownPi && stripeSessionId.startsWith("pi_") && knownPi !== stripeSessionId) {
        throw new PlatformError("Payment intent does not match this order.", 400);
      }
      if (
        knownSession &&
        stripeSessionId.startsWith("cs_") &&
        knownSession !== stripeSessionId
      ) {
        throw new PlatformError("Checkout session does not match this order.", 400);
      }
    }
    const newlyPaid = order.paymentStatus !== "paid";
    order.paymentStatus = "paid";
    if (order.status === "pending") order.status = "confirmed";
    if (stripeSessionId) {
      order.stripeSessionId = stripeSessionId;
      if (stripeSessionId.startsWith("pi_")) {
        order.stripePaymentIntentId = stripeSessionId;
      }
    }
    order.updatedAt = new Date().toISOString();
    return { order, newlyPaid };
  });
  if (result.newlyPaid) {
    const grant =
      (await peekOrderAccessGrant(result.order.orderNumber)) ??
      (await issueOrderAccessGrant(result.order.orderNumber));
    await sendOrderConfirmation(result.order, {
      grantId: grant?.id,
    }).catch((error) => console.error("[email]", error));
    await applyTaxCommit(result.order.orderNumber).catch((error) =>
      console.error("[tax:commit]", error),
    );
  }
  return (await getOrder(result.order.orderNumber)) ?? result.order;
}

export async function listApprovedReviews(productId?: string) {
  return readPlatform((state) => {
    const reviews = (state.reviews ?? []).filter((review) => review.status === "approved");
    return productId ? reviews.filter((review) => review.productId === productId) : reviews;
  });
}

export async function listReviewsForAdmin() {
  return readPlatform((state) => [...(state.reviews ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

export async function submitReview(input: {
  productId: string;
  productSlug: string;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  body: string;
  customerId?: string;
  photoUrls?: string[];
}) {
  if (input.rating < 1 || input.rating > 5) {
    throw new PlatformError("Rating must be between 1 and 5.");
  }
  const photoUrls = (input.photoUrls ?? [])
    .map((url) => url.trim())
    .filter(Boolean)
    .slice(0, 3);
  return mutate((state) => {
    state.reviews = state.reviews ?? [];
    const review: ProductReview = {
      id: createId("rev"),
      productId: input.productId,
      productSlug: input.productSlug,
      authorName: input.authorName.trim(),
      authorEmail: input.authorEmail.trim().toLowerCase(),
      customerId: input.customerId,
      rating: input.rating,
      title: input.title.trim(),
      body: input.body.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      photoUrls: photoUrls.length ? photoUrls : undefined,
    };
    state.reviews.unshift(review);
    return review;
  });
}

export async function moderateReview(
  id: string,
  status: "approved" | "rejected",
  actorId?: string,
) {
  return mutate((state) => {
    const review = (state.reviews ?? []).find((item) => item.id === id);
    if (!review) throw new PlatformError("Review not found.", 404);
    review.status = status;
    review.moderatedAt = new Date().toISOString();
    writeAudit(state, auditActor(state, actorId), {
      action: `review.${status}`,
      entity: "review",
      entityId: id,
      summary: `${status === "approved" ? "Approved" : "Rejected"} review ${id}`,
    });
    return review;
  });
}

export async function replyToReview(id: string, adminReply: string, actorId?: string) {
  return mutate((state) => {
    const review = (state.reviews ?? []).find((item) => item.id === id);
    if (!review) throw new PlatformError("Review not found.", 404);
    review.adminReply = adminReply.trim();
    review.repliedAt = new Date().toISOString();
    writeAudit(state, auditActor(state, actorId), {
      action: "review.reply",
      entity: "review",
      entityId: id,
      summary: `Replied to review ${id}`,
    });
    return review;
  });
}

export async function deleteReview(id: string, actorId?: string) {
  return mutate((state) => {
    const before = (state.reviews ?? []).length;
    state.reviews = (state.reviews ?? []).filter((item) => item.id !== id);
    if (state.reviews.length === before) throw new PlatformError("Review not found.", 404);
    writeAudit(state, auditActor(state, actorId), {
      action: "review.delete",
      entity: "review",
      entityId: id,
      summary: `Deleted review ${id}`,
    });
    return { ok: true };
  });
}

export async function listApprovedQuestions(productId?: string) {
  return readPlatform((state) => {
    const questions = (state.questions ?? []).filter((item) => item.status === "approved");
    return productId ? questions.filter((item) => item.productId === productId) : questions;
  });
}

export async function listQuestionsForAdmin() {
  return readPlatform((state) =>
    [...(state.questions ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function submitQuestion(input: {
  productId: string;
  productSlug: string;
  authorName: string;
  authorEmail: string;
  body: string;
  customerId?: string;
}) {
  return mutate((state) => {
    state.questions = state.questions ?? [];
    const question: ProductQuestion = {
      id: createId("q"),
      productId: input.productId,
      productSlug: input.productSlug,
      authorName: input.authorName.trim(),
      authorEmail: input.authorEmail.trim().toLowerCase(),
      body: input.body.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      customerId: input.customerId,
    };
    state.questions.unshift(question);
    return question;
  });
}

export async function moderateQuestion(
  id: string,
  patch: { status?: QuestionStatus; answer?: string },
  actorId?: string,
) {
  return mutate((state) => {
    const question = (state.questions ?? []).find((item) => item.id === id);
    if (!question) throw new PlatformError("Question not found.", 404);
    if (patch.status) question.status = patch.status;
    if (patch.answer !== undefined) {
      question.answer = patch.answer.trim();
      question.answeredAt = new Date().toISOString();
      if (question.answer && question.status === "pending") {
        question.status = "approved";
      }
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "question.moderate",
      entity: "question",
      entityId: id,
      summary: `Moderated question ${id}`,
      meta: patch,
    });
    return question;
  });
}

export async function deleteQuestion(id: string, actorId?: string) {
  return mutate((state) => {
    const before = (state.questions ?? []).length;
    state.questions = (state.questions ?? []).filter((item) => item.id !== id);
    if ((state.questions ?? []).length === before) {
      throw new PlatformError("Question not found.", 404);
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "question.delete",
      entity: "question",
      entityId: id,
      summary: `Deleted question ${id}`,
    });
    return { ok: true };
  });
}

export async function exportCustomerData(customerId: string) {
  return readPlatform((state) => {
    const customer = state.customers.find((item) => item.id === customerId);
    if (!customer) throw new PlatformError("Customer not found.", 404);
    const email = customer.email.toLowerCase();
    return {
      exportedAt: new Date().toISOString(),
      customer: {
        id: customer.id,
        email: customer.email,
        phone: customer.phone,
        fullName: customer.fullName,
        loyaltyPoints: customer.loyaltyPoints ?? 0,
        createdAt: customer.createdAt,
        lastLoginAt: customer.lastLoginAt,
        tags: customer.tags,
      },
      addresses: state.addresses.filter((item) => item.customerId === customerId),
      orders: state.orders
        .filter(
          (order) =>
            order.customerId === customerId || order.customer.email.toLowerCase() === email,
        )
        .map((order) => ({
          orderNumber: order.orderNumber,
          createdAt: order.createdAt,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          totalPkr: order.totalPkr,
          items: order.items,
          shipping: {
            city: order.customer.city,
            country: order.customer.country,
          },
        })),
      wishlist: state.wishlists?.[customerId] ?? [],
      reviews: (state.reviews ?? []).filter(
        (item) => item.customerId === customerId || item.authorEmail.toLowerCase() === email,
      ),
      returns: (state.returns ?? []).filter(
        (item) => item.customerId === customerId || item.customerEmail.toLowerCase() === email,
      ),
      circular: {
        takeBacks: (state.takeBacks ?? []).filter(
          (item) => item.customerId === customerId || item.customerEmail.toLowerCase() === email,
        ),
        repairs: (state.repairs ?? []).filter(
          (item) => item.customerId === customerId || item.customerEmail.toLowerCase() === email,
        ),
        subscriptions: (state.circularSubscriptions ?? []).filter(
          (item) => item.customerId === customerId || item.customerEmail.toLowerCase() === email,
        ),
      },
      questions: (state.questions ?? []).filter(
        (item) => item.customerId === customerId || item.authorEmail.toLowerCase() === email,
      ),
    };
  });
}

export async function anonymizeCustomer(customerId: string, actorId?: string) {
  return mutate((state) => {
    const customer = state.customers.find((item) => item.id === customerId);
    if (!customer) throw new PlatformError("Customer not found.", 404);
    if (customer.anonymizedAt) return { customer, already: true as const };

    const email = customer.email.toLowerCase();
    const hash = sha256(email).slice(0, 16);
    const anonEmail = `deleted-${hash}@anonymized.local`;
    const now = new Date().toISOString();

    customer.email = anonEmail;
    customer.fullName = "Deleted customer";
    customer.phone = undefined;
    customer.notes = undefined;
    customer.tags = undefined;
    customer.anonymizedAt = now;

    for (const address of state.addresses.filter((item) => item.customerId === customerId)) {
      address.fullName = "Deleted";
      address.phone = "";
      address.address = "[redacted]";
      address.area = "[redacted]";
      address.city = "[redacted]";
      address.postalCode = undefined;
    }

    for (const order of state.orders) {
      if (order.customerId === customerId || order.customer.email.toLowerCase() === email) {
        order.customer = {
          ...order.customer,
          fullName: "Deleted customer",
          email: anonEmail,
          phone: "",
          address: "[redacted]",
          area: "[redacted]",
          city: order.customer.city,
          notes: undefined,
        };
      }
    }

    for (const review of state.reviews ?? []) {
      if (review.customerId === customerId || review.authorEmail.toLowerCase() === email) {
        review.authorName = "Deleted";
        review.authorEmail = anonEmail;
        review.photoUrls = undefined;
      }
    }

    for (const question of state.questions ?? []) {
      if (question.customerId === customerId || question.authorEmail.toLowerCase() === email) {
        question.authorName = "Deleted";
        question.authorEmail = anonEmail;
      }
    }

    for (const item of state.returns ?? []) {
      if (item.customerId === customerId || item.customerEmail.toLowerCase() === email) {
        item.customerName = "Deleted";
        item.customerEmail = anonEmail;
      }
    }

    for (const item of state.takeBacks ?? []) {
      if (item.customerId === customerId || item.customerEmail.toLowerCase() === email) {
        item.customerName = "Deleted";
        item.customerEmail = anonEmail;
        item.phone = undefined;
        item.address = undefined;
      }
    }

    for (const item of state.repairs ?? []) {
      if (item.customerId === customerId || item.customerEmail.toLowerCase() === email) {
        item.customerName = "Deleted";
        item.customerEmail = anonEmail;
        item.phone = undefined;
      }
    }

    for (const item of state.circularSubscriptions ?? []) {
      if (item.customerId === customerId || item.customerEmail.toLowerCase() === email) {
        item.customerName = "Deleted";
        item.customerEmail = anonEmail;
      }
    }

    delete state.wishlists?.[customerId];
    state.sessions = state.sessions.filter(
      (session) => !(session.kind === "customer" && session.userId === customerId),
    );
    state.otp = state.otp.filter((item) => item.email !== email);
    state.customerAuth = (state.customerAuth ?? []).filter((item) => item.email !== email);
    customer.totpSecret = undefined;
    customer.totpEnabled = false;
    customer.totpEnabledAt = undefined;
    customer.totpBackupHashes = undefined;

    writeAudit(state, auditActor(state, actorId), {
      action: "customer.anonymize",
      entity: "customer",
      entityId: customerId,
      summary: `Anonymized customer ${customerId}`,
    });

    return { customer, already: false as const };
  });
}

export async function getWishlist(customerId: string) {
  return readPlatform((state) => state.wishlists?.[customerId] ?? []);
}

export async function setWishlist(customerId: string, entries: WishlistEntry[]) {
  return mutate((state) => {
    state.wishlists = state.wishlists ?? {};
    state.wishlists[customerId] = entries;
    return entries;
  });
}

export async function toggleWishlistProduct(customerId: string, productId: string) {
  return mutate((state) => {
    state.wishlists = state.wishlists ?? {};
    const current = state.wishlists[customerId] ?? [];
    const exists = current.find((item) => item.productId === productId);
    const next = exists
      ? current.filter((item) => item.productId !== productId)
      : [...current, { productId, addedAt: new Date().toISOString() }];
    state.wishlists[customerId] = next;
    return next;
  });
}

export async function listReturns() {
  return readPlatform((state) =>
    [...(state.returns ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function listReturnsForCustomer(customerId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  return readPlatform((state) =>
    [...(state.returns ?? [])]
      .filter(
        (item) =>
          item.customerId === customerId || item.customerEmail.toLowerCase() === normalized,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

function restockReturnItems(state: PlatformState, request: ReturnRequest, now: string) {
  for (const item of request.items) {
    state.stock[item.variantId] = (state.stock[item.variantId] ?? 0) + item.quantity;
    state.inventoryMovements.unshift({
      id: createId("mov"),
      variantId: item.variantId,
      change: item.quantity,
      type: "return",
      relatedOrderNumber: request.orderNumber,
      reason: `RMA ${request.id}`,
      createdAt: now,
    });
  }
}

export async function createReturnRequest(input: {
  orderNumber: string;
  reason: string;
  reasonCode?: ReturnReasonCode;
  type?: "return" | "exchange";
  items?: { variantId: string; quantity: number }[];
  customerId?: string;
  requireDelivered?: boolean;
  source?: "customer" | "admin";
}) {
  const request = await mutate((state) => {
    const order = state.orders.find(
      (item) => item.orderNumber === input.orderNumber || item.orderNumber === input.orderNumber.toUpperCase(),
    );
    if (!order) throw new PlatformError("Order not found.", 404);

    if (input.customerId || input.requireDelivered) {
      if (input.customerId && order.customerId && order.customerId !== input.customerId) {
        throw new PlatformError("You can only return your own orders.", 403);
      }
      if (order.status !== "delivered" && order.status !== "shipped") {
        throw new PlatformError("Returns are available after the order is shipped or delivered.");
      }
      const open = (state.returns ?? []).some(
        (item) =>
          item.orderNumber === order.orderNumber &&
          (item.status === "requested" || item.status === "approved"),
      );
      if (open) {
        throw new PlatformError("A return request is already open for this order.");
      }
    }

    state.returns = state.returns ?? [];
    const lines =
      input.items && input.items.length > 0
        ? input.items.map((item) => {
            const line = order.items.find((entry) => entry.variantId === item.variantId);
            if (!line) throw new PlatformError("Return item not on order.");
            if (item.quantity > line.quantity) {
              throw new PlatformError(`Quantity too high for ${line.productTitle}.`);
            }
            return {
              variantId: line.variantId,
              productTitle: line.productTitle,
              quantity: item.quantity,
            };
          })
        : order.items.map((line) => ({
            variantId: line.variantId,
            productTitle: line.productTitle,
            quantity: line.quantity,
          }));
    if (lines.length === 0) throw new PlatformError("Select at least one item to return.");

    const now = new Date().toISOString();
    const request: ReturnRequest = {
      id: createId("rma"),
      orderNumber: order.orderNumber,
      customerEmail: order.customer.email,
      customerName: order.customer.fullName,
      customerId: input.customerId ?? order.customerId,
      items: lines,
      reason: input.reason.trim(),
      reasonCode: input.reasonCode,
      type: input.type ?? (input.reasonCode === "exchange" ? "exchange" : "return"),
      status: "requested",
      createdAt: now,
      updatedAt: now,
      source: input.source ?? "admin",
    };
    state.returns.unshift(request);
    return request;
  });
  await sendReturnRequestNotice(request).catch((error) => console.error("[email]", error));
  return request;
}

export async function updateReturnRequest(
  id: string,
  action: "approve" | "reject" | "restock" | "refund",
  adminNote?: string,
  actorId?: string,
) {
  // SEC-020: run Stripe reverse outside the platform lock (network RTT).
  let refundNote: string | undefined;
  if (action === "refund") {
    const snapshot = await readPlatform((state) => {
      const request = (state.returns ?? []).find((item) => item.id === id);
      if (!request) return null;
      const order = state.orders.find((item) => item.orderNumber === request.orderNumber);
      return { request, order };
    });
    if (!snapshot) throw new PlatformError("Return not found.", 404);
    if (!snapshot.order) throw new PlatformError("Order not found for this return.", 404);
    if (
      snapshot.request.status === "refunded" ||
      snapshot.order.paymentStatus === "refunded"
    ) {
      throw new PlatformError("This return/order is already marked refunded.", 409);
    }
    const { refundStripePaymentForOrder } = await import("@/lib/stripe");
    const psp = await refundStripePaymentForOrder(snapshot.order);
    if (!psp.ok) throw new PlatformError(psp.error, 502);
    refundNote = psp.mode === "stripe" ? `Stripe refund ${psp.refundId}` : psp.reason;
  }

  const updated = await mutate(async (state) => {
    const request = (state.returns ?? []).find((item) => item.id === id);
    if (!request) throw new PlatformError("Return not found.", 404);
    const now = new Date().toISOString();
    if (adminNote) request.adminNote = adminNote;
    request.updatedAt = now;
    if (action === "approve") {
      // Approve + restock stub in one step for ops speed.
      restockReturnItems(state, request, now);
      if (dbInventoryActive()) {
        await dbIncrementStock(
          request.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        );
      }
      request.status = "restocked";
      const order = state.orders.find((item) => item.orderNumber === request.orderNumber);
      if (order) {
        order.status = "returned";
        order.updatedAt = now;
      }
    } else if (action === "reject") {
      request.status = "rejected";
    } else if (action === "restock") {
      if (request.status === "restocked") {
        throw new PlatformError("This return was already restocked.", 409);
      }
      restockReturnItems(state, request, now);
      if (dbInventoryActive()) {
        await dbIncrementStock(
          request.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        );
      }
      request.status = "restocked";
    } else if (action === "refund") {
      const order = state.orders.find((item) => item.orderNumber === request.orderNumber);
      if (!order) throw new PlatformError("Order not found for this return.", 404);
      if (request.status === "refunded" || order.paymentStatus === "refunded") {
        // Idempotent if Stripe already reversed and a prior attempt partially applied.
        request.status = "refunded";
        order.paymentStatus = "refunded";
      } else {
        request.status = "refunded";
        order.paymentStatus = "refunded";
        order.updatedAt = now;
      }
      const noteBits = [adminNote?.trim(), refundNote].filter(Boolean);
      if (noteBits.length) {
        request.adminNote = noteBits.join(" — ");
      }
    } else {
      const _exhaustive: never = action;
      throw new PlatformError(`Unsupported return action: ${String(_exhaustive)}`);
    }
    writeAudit(state, auditActor(state, actorId), {
      action: `return.${action}`,
      entity: "return",
      entityId: id,
      summary: `Return ${id} → ${action}`,
      meta: { orderNumber: request.orderNumber, status: request.status },
    });
    return request;
  });
  if (action === "approve" || action === "restock") {
    invalidateStorefrontCatalog();
  }
  return updated;
}

/* ─── Circular wardrobe: take-back / repair / subscriptions ─── */

function emailMatches(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export async function listTakeBacks() {
  return readPlatform((state) =>
    [...(state.takeBacks ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function listTakeBacksForCustomer(customerId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  return readPlatform((state) =>
    [...(state.takeBacks ?? [])]
      .filter(
        (item) =>
          item.customerId === customerId || item.customerEmail.toLowerCase() === normalized,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function getTakeBackById(id: string, email?: string) {
  return readPlatform((state) => {
    const item = (state.takeBacks ?? []).find((entry) => entry.id === id);
    if (!item) return null;
    if (email && !emailMatches(item.customerEmail, email)) return null;
    return item;
  });
}

export async function createTakeBackRequest(input: {
  customerEmail: string;
  customerName: string;
  customerId?: string;
  phone?: string;
  items: { description: string; condition: TakeBackCondition; quantity: number }[];
  preferredPickupDate?: string;
  address?: string;
  city?: string;
  notes?: string;
}) {
  if (!input.items.length) throw new PlatformError("Add at least one garment.");
  return mutate((state) => {
    state.takeBacks = state.takeBacks ?? [];
    const now = new Date().toISOString();
    const request: TakeBackRequest = {
      id: createId("tb"),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      customerName: input.customerName.trim(),
      customerId: input.customerId,
      phone: input.phone?.trim() || undefined,
      items: input.items.map((item) => ({
        description: item.description.trim(),
        condition: item.condition,
        quantity: item.quantity,
      })),
      preferredPickupDate: input.preferredPickupDate || undefined,
      address: input.address?.trim() || undefined,
      city: input.city?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      status: "requested",
      createdAt: now,
      updatedAt: now,
    };
    state.takeBacks.unshift(request);
    return request;
  });
}

export async function updateTakeBackRequest(
  id: string,
  patch: {
    status?: TakeBackStatus;
    creditEstimatePkr?: number;
    adminNote?: string;
    preferredPickupDate?: string;
  },
  actorId?: string,
) {
  return mutate((state) => {
    const request = (state.takeBacks ?? []).find((item) => item.id === id);
    if (!request) throw new PlatformError("Take-back not found.", 404);
    const now = new Date().toISOString();
    if (patch.status) request.status = patch.status;
    if (typeof patch.creditEstimatePkr === "number") {
      request.creditEstimatePkr = patch.creditEstimatePkr;
    }
    if (patch.adminNote !== undefined) request.adminNote = patch.adminNote;
    if (patch.preferredPickupDate !== undefined) {
      request.preferredPickupDate = patch.preferredPickupDate || undefined;
    }
    request.updatedAt = now;
    writeAudit(state, auditActor(state, actorId), {
      action: "circular.takeback.update",
      entity: "takeback",
      entityId: id,
      summary: `Updated take-back ${id}`,
      meta: patch as Record<string, unknown>,
    });
    return request;
  });
}

export async function deleteTakeBackRequest(id: string, actorId?: string) {
  return mutate((state) => {
    const before = (state.takeBacks ?? []).length;
    state.takeBacks = (state.takeBacks ?? []).filter((item) => item.id !== id);
    if ((state.takeBacks ?? []).length === before) {
      throw new PlatformError("Take-back not found.", 404);
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "circular.takeback.delete",
      entity: "takeback",
      entityId: id,
      summary: `Deleted take-back ${id}`,
    });
    return { ok: true };
  });
}

export async function listRepairs() {
  return readPlatform((state) =>
    [...(state.repairs ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function listRepairsForCustomer(customerId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  return readPlatform((state) =>
    [...(state.repairs ?? [])]
      .filter(
        (item) =>
          item.customerId === customerId || item.customerEmail.toLowerCase() === normalized,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function getRepairById(id: string, email?: string) {
  return readPlatform((state) => {
    const item = (state.repairs ?? []).find((entry) => entry.id === id);
    if (!item) return null;
    if (email && !emailMatches(item.customerEmail, email)) return null;
    return item;
  });
}

export async function createRepairRequest(input: {
  customerEmail: string;
  customerName: string;
  customerId?: string;
  phone?: string;
  garmentDescription: string;
  issue: string;
  preferredDate?: string;
}) {
  return mutate((state) => {
    state.repairs = state.repairs ?? [];
    const now = new Date().toISOString();
    const request: RepairRequest = {
      id: createId("rp"),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      customerName: input.customerName.trim(),
      customerId: input.customerId,
      phone: input.phone?.trim() || undefined,
      garmentDescription: input.garmentDescription.trim(),
      issue: input.issue.trim(),
      preferredDate: input.preferredDate || undefined,
      status: "requested",
      createdAt: now,
      updatedAt: now,
    };
    state.repairs.unshift(request);
    return request;
  });
}

export async function updateRepairRequest(
  id: string,
  patch: {
    status?: RepairStatus;
    quotePkr?: number;
    appointmentAt?: string;
    adminNote?: string;
  },
  actorId?: string,
) {
  return mutate((state) => {
    const request = (state.repairs ?? []).find((item) => item.id === id);
    if (!request) throw new PlatformError("Repair request not found.", 404);
    const now = new Date().toISOString();
    if (patch.status) request.status = patch.status;
    if (typeof patch.quotePkr === "number") request.quotePkr = patch.quotePkr;
    if (patch.appointmentAt !== undefined) {
      request.appointmentAt = patch.appointmentAt || undefined;
    }
    if (patch.adminNote !== undefined) request.adminNote = patch.adminNote;
    request.updatedAt = now;
    writeAudit(state, auditActor(state, actorId), {
      action: "circular.repair.update",
      entity: "repair",
      entityId: id,
      summary: `Updated repair ${id}`,
      meta: patch as Record<string, unknown>,
    });
    return request;
  });
}

export async function deleteRepairRequest(id: string, actorId?: string) {
  return mutate((state) => {
    const before = (state.repairs ?? []).length;
    state.repairs = (state.repairs ?? []).filter((item) => item.id !== id);
    if ((state.repairs ?? []).length === before) {
      throw new PlatformError("Repair request not found.", 404);
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "circular.repair.delete",
      entity: "repair",
      entityId: id,
      summary: `Deleted repair ${id}`,
    });
    return { ok: true };
  });
}

export async function listCircularSubscriptions() {
  return readPlatform((state) =>
    [...(state.circularSubscriptions ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
  );
}

export async function listCircularSubscriptionsForCustomer(customerId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  return readPlatform((state) =>
    [...(state.circularSubscriptions ?? [])]
      .filter(
        (item) =>
          item.customerId === customerId || item.customerEmail.toLowerCase() === normalized,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function getCircularSubscription(id: string) {
  return readPlatform(
    (state) => (state.circularSubscriptions ?? []).find((item) => item.id === id) ?? null,
  );
}

export function shouldUseMockCircularSubscription() {
  return circularSubscriptionsMockForced() || !stripeConfigured();
}

export async function createCircularSubscription(input: {
  planId: CircularPlanId;
  customerEmail: string;
  customerName: string;
  customerId?: string;
  /** When true (or Stripe unset / CIRCULAR_SUBSCRIPTIONS_MOCK), activate immediately. */
  mock?: boolean;
}) {
  const plan = getCircularPlan(input.planId);
  if (!plan) throw new PlatformError("Unknown circular plan.");
  const mock = input.mock ?? shouldUseMockCircularSubscription();
  return mutate((state) => {
    state.circularSubscriptions = state.circularSubscriptions ?? [];
    const email = input.customerEmail.trim().toLowerCase();
    const existingActive = state.circularSubscriptions.find(
      (item) =>
        item.planId === plan.id &&
        item.customerEmail === email &&
        (item.status === "active" || item.status === "pending"),
    );
    if (existingActive) {
      throw new PlatformError(
        existingActive.status === "active"
          ? "You already have an active subscription for this plan."
          : "A signup for this plan is already in progress.",
      );
    }
    const now = new Date().toISOString();
    const subscription: CircularSubscription = {
      id: createId("sub"),
      planId: plan.id,
      planName: plan.name,
      customerEmail: email,
      customerName: input.customerName.trim(),
      customerId: input.customerId,
      status: mock ? "active" : "pending",
      billingInterval: plan.billingInterval,
      pricePkr: plan.pricePkr,
      mock,
      createdAt: now,
      updatedAt: now,
    };
    state.circularSubscriptions.unshift(subscription);
    return subscription;
  });
}

export async function activateCircularSubscription(
  id: string,
  extras?: {
    stripeSessionId?: string;
    stripeSubscriptionId?: string;
    stripeCustomerId?: string;
  },
) {
  return mutate((state) => {
    const subscription = (state.circularSubscriptions ?? []).find((item) => item.id === id);
    if (!subscription) throw new PlatformError("Subscription not found.", 404);
    const now = new Date().toISOString();
    subscription.status = "active";
    subscription.updatedAt = now;
    if (extras?.stripeSessionId) subscription.stripeSessionId = extras.stripeSessionId;
    if (extras?.stripeSubscriptionId) {
      subscription.stripeSubscriptionId = extras.stripeSubscriptionId;
    }
    if (extras?.stripeCustomerId) subscription.stripeCustomerId = extras.stripeCustomerId;
    subscription.mock = false;
    return subscription;
  });
}

export async function updateCircularSubscription(
  id: string,
  patch: {
    status?: CircularSubscriptionStatus;
    stripeSessionId?: string;
    stripeSubscriptionId?: string;
    stripeCustomerId?: string;
  },
) {
  return mutate((state) => {
    const subscription = (state.circularSubscriptions ?? []).find((item) => item.id === id);
    if (!subscription) throw new PlatformError("Subscription not found.", 404);
    const now = new Date().toISOString();
    if (patch.status) {
      subscription.status = patch.status;
      if (patch.status === "cancelled") subscription.cancelledAt = now;
    }
    if (patch.stripeSessionId) subscription.stripeSessionId = patch.stripeSessionId;
    if (patch.stripeSubscriptionId) {
      subscription.stripeSubscriptionId = patch.stripeSubscriptionId;
    }
    if (patch.stripeCustomerId) subscription.stripeCustomerId = patch.stripeCustomerId;
    subscription.updatedAt = now;
    return subscription;
  });
}

export async function deleteCircularSubscription(id: string, actorId?: string) {
  return mutate((state) => {
    const before = (state.circularSubscriptions ?? []).length;
    state.circularSubscriptions = (state.circularSubscriptions ?? []).filter(
      (item) => item.id !== id,
    );
    if ((state.circularSubscriptions ?? []).length === before) {
      throw new PlatformError("Subscription not found.", 404);
    }
    writeAudit(state, auditActor(state, actorId), {
      action: "circular.subscription.delete",
      entity: "subscription",
      entityId: id,
      summary: `Deleted circular subscription ${id}`,
    });
    return { ok: true };
  });
}

export async function attachStripeSessionToSubscription(id: string, sessionId: string) {
  return updateCircularSubscription(id, { stripeSessionId: sessionId, status: "pending" });
}
