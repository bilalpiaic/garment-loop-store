import type { Role } from "@/lib/roles";

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
  /** Google subject (`sub`) when the account has signed in with Google. */
  googleSub?: string;
  /** Base32 TOTP secret when MFA is enrolled. Never expose to clients. */
  mfaSecret?: string;
  mfaEnabled?: boolean;
  mfaEnabledAt?: string;
};

export type MfaChallenge = {
  id: string;
  userId: string;
  /** password_ok → needs TOTP; setup → enrollment before full session */
  purpose: "verify" | "setup";
  /** Pending secret while completing setup at login */
  pendingSecret?: string;
  expiresAt: string;
  createdAt: string;
};

export type Customer = {
  id: string;
  email: string;
  phone?: string;
  fullName?: string;
  notes?: string;
  tags?: string[];
  createdAt: string;
  lastLoginAt?: string;
  /** Demo loyalty: 1 point per PKR 100 on delivered orders. */
  loyaltyPoints?: number;
  /** Set when GDPR anonymize runs — email becomes a hashed placeholder. */
  anonymizedAt?: string;
  /** Google subject (`sub`) when the shopper has signed in with Google. */
  googleSub?: string;
  /**
   * AES-GCM sealed TOTP secret (`gl1.…`). Never expose to clients.
   * Required for authenticator login (email OTP retired).
   */
  totpSecret?: string;
  totpEnabled?: boolean;
  totpEnabledAt?: string;
  /** SHA-256 hashes of one-time backup codes. */
  totpBackupHashes?: string[];
};

/**
 * Short-lived customer auth challenge.
 * - `email_proof` — one-time email code proving inbox ownership before first TOTP enroll
 * - `enroll` — pending authenticator secret after ownership is proven (or new email)
 * - `verify` — enrolled customer signing in with TOTP / backup code
 */
export type CustomerAuthChallenge = {
  id: string;
  email: string;
  purpose: "email_proof" | "enroll" | "verify";
  /** SHA-256 of the emailed ownership OTP (email_proof only). */
  codeHash?: string;
  /** Pending TOTP secret while completing enrollment (plaintext, short-lived). */
  pendingSecret?: string;
  /** Plain backup codes shown once during enroll; hashed on confirm. */
  pendingBackupCodes?: string[];
  expiresAt: string;
  createdAt: string;
  attempts: number;
};

export type CustomerAddress = {
  id: string;
  customerId: string;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  area: string;
  address: string;
  postalCode?: string;
  isDefault: boolean;
};

export type SessionRecord = {
  /** SHA-256 hex of the cookie token (legacy rows may still store the raw token). */
  id: string;
  kind: "customer" | "admin";
  userId: string;
  expiresAt: string;
  createdAt: string;
  /** Last activity timestamp (admin idle timeout). Falls back to createdAt when absent. */
  lastSeenAt?: string;
};

export type OtpChallenge = {
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  createdAt: string;
};

export type Discount = {
  id: string;
  code: string;
  description: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderPkr?: number;
  usageLimit?: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
};

export type Warehouse = {
  id: string;
  name: string;
  city?: string;
  country?: string;
};

export type InventoryMovement = {
  id: string;
  variantId: string;
  change: number;
  type: "sale" | "restock" | "return" | "manual" | "cancel";
  reason?: string;
  relatedOrderNumber?: string;
  actorId?: string;
  /** Optional warehouse for demo multi-location; stock totals stay aggregate. */
  warehouseId?: string;
  createdAt: string;
};

export type StorefrontLink = {
  label: string;
  href: string;
};

export type StorefrontFooterColumn = {
  title: string;
  links: StorefrontLink[];
};

/** Owner-editable storefront chrome (navbar + footer). */
export type StorefrontChrome = {
  siteName: string;
  tagline: string;
  announcement: string;
  /** Primary desktop/mobile nav links (Shop, Winter, …). */
  navbarLinks: StorefrontLink[];
  /**
   * Category slugs shown under Navbar → Categories, in order.
   * Empty array = show every catalog category.
   */
  navbarCategorySlugs: string[];
  /** When true, collections appear under the Categories dropdown too. */
  showCollectionsInNav: boolean;
  footerBlurb: string;
  footerEmail: string;
  footerPhone: string;
  footerWhatsapp: string;
  footerColumns: StorefrontFooterColumn[];
  /** When true, list catalog categories under the first Shop-style column. */
  footerShowCategories: boolean;
  footerBottomNote: string;
};

export type StoreSettings = {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  whatsapp: string;
  freeShippingThresholdPkr: number;
  domesticShippingPkr: number;
  internationalShippingPkr: number;
  usdRate: number;
  lowStockThreshold: number;
  /** Demo multi-warehouse locations; inventory remains globally aggregated. */
  warehouses?: Warehouse[];
  /** Navbar + footer copy and links. */
  chrome?: StorefrontChrome;
};

export const DEFAULT_WAREHOUSES: Warehouse[] = [
  { id: "lahore-main", name: "Lahore main", city: "Lahore", country: "PK" },
  { id: "karachi-overflow", name: "Karachi overflow", city: "Karachi", country: "PK" },
];

export const DEFAULT_CHROME: StorefrontChrome = {
  siteName: "GarmentLoop",
  tagline: "Circular wardrobe atelier",
  announcement: "Winter live · Free delivery over PKR 8,000",
  navbarLinks: [
    { label: "Shop", href: "/shop" },
    { label: "Winter", href: "/collection/winter-collection" },
  ],
  navbarCategorySlugs: [],
  showCollectionsInNav: true,
  footerBlurb: "A circular wardrobe atelier — garments made to last and return. Designed in Lahore. Built for winters at home and abroad.",
  footerEmail: "hello@garmentloop.com",
  footerPhone: "",
  footerWhatsapp: "",
  footerColumns: [
    {
      title: "House",
      links: [
        { label: "Sustainability", href: "/sustainability" },
        { label: "Circular programs", href: "/circular" },
        { label: "FAQ", href: "/faq" },
        { label: "Contact", href: "/contact" },
        { label: "Customer login", href: "/account/login" },
      ],
    },
    {
      title: "Policies",
      links: [
        { label: "Shipping & returns", href: "/policies/shipping" },
        { label: "Privacy", href: "/policies/privacy" },
        { label: "Terms", href: "/policies/terms" },
      ],
    },
  ],
  footerShowCategories: true,
  footerBottomNote: "Circular wardrobe atelier · Designed in Lahore.",
};

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "GarmentLoop",
  supportEmail: "hello@garmentloop.com",
  supportPhone: "",
  whatsapp: "",
  freeShippingThresholdPkr: 8000,
  domesticShippingPkr: 300,
  internationalShippingPkr: 7000,
  usdRate: 278,
  lowStockThreshold: 5,
  warehouses: DEFAULT_WAREHOUSES,
  chrome: DEFAULT_CHROME,
};

export const CUSTOMER_COOKIE = "gl_customer";
export const ADMIN_COOKIE = "gl_admin";
export const ADMIN_MFA_COOKIE = "gl_admin_mfa";
/** CSRF state for Google OAuth desk login (value = sha256 of state). */
export const ADMIN_OAUTH_STATE_COOKIE = "gl_admin_oauth_state";
/** CSRF state for Google OAuth customer/storefront login (value = sha256 of state). */
export const CUSTOMER_OAUTH_STATE_COOKIE = "gl_customer_oauth_state";
/** Short-lived post-OAuth return path for storefront (relative path only). */
export const CUSTOMER_OAUTH_NEXT_COOKIE = "gl_customer_oauth_next";
