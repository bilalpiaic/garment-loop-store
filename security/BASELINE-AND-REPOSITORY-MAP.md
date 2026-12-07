# GarmentLoop — Baseline and Repository Map

**Repo:** https://github.com/bilalpiaic/garment-loop-store  
**Branch at inspection:** `cursor/security-hardening-15b5` (from `main` @ `4fbe8f5`)  
**Date:** 2026-12-07  
**Mode:** Local clone only — no production access, no deploy, no live Stripe/email.

## 1. Project root and Git

| Item | Value |
| --- | --- |
| Root | `/agent/repos/garment-loop-store` |
| Default branch | `main` |
| Working tree at start | Clean; fast-forwarded to latest `origin/main` |
| Feature branch | `cursor/security-hardening-15b5` |

## 2. Actual stack (verified from code)

| Layer | Evidence | Status |
| --- | --- | --- |
| Framework | Next.js `16.4.6` App Router (`package.json`, `src/app/`) | Confirmed |
| Runtime | Node (Passenger `server.js` + `next start`) | Confirmed |
| Language | TypeScript strict (`tsconfig.json`) | Confirmed |
| UI | React 19, Tailwind 4, shadcn/ui | Confirmed |
| Cart | Zustand + localStorage (`src/store/`) | Confirmed |
| Validation | Zod 4 | Confirmed |
| ORM | Drizzle ORM `0.44.7` | Confirmed |
| Database | Dual: MySQL/`mysql2` **or** Neon Postgres (`src/db/client.ts`); demo memory/file when unset | Confirmed |
| Auth (customer) | Free TOTP (authenticator); email OTP retired (`platform.ts`, `totp.ts`, routes under `/api/auth/otp/*`) | Confirmed |
| Auth (admin) | Email + scrypt password; optional TOTP MFA (`ADMIN_MFA_REQUIRED`) | Confirmed |
| Payments | Optional Stripe (`stripe` + webhook); COD / bank always; `card_demo` gated by `card-demo.ts` | Confirmed |
| Email | Optional Resend/SMTP; mock console when unset | Confirmed |
| Shipping/tax | Zone rates default; optional EasyPost / Avalara / TaxJar | Confirmed |
| Deploy | cPanel (`.cpanel.yml`, `docs/cpanel-deploy.md`) + Vercel (`vercel.json`) | Confirmed |
| CI | No `.github/workflows` present | Confirmed |

**Do not assume Neon-only or Stripe-required.** Production path for garmentloop.com is documented as cPanel MySQL; Vercel may use Neon. Local default is demo store.

## 3. Commands

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server port **43123** |
| `npm run build` | Production build |
| `npm start` / `npm run start:passenger` | Production serve |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Drizzle migrate (`tsx src/db/run-migrate.ts`) |
| *(none)* | No `test` script existed at baseline |

### Baseline check results (pre-change)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | **Pass** (exit 0) |
| `npm run build` | **Pass** |
| `npm run lint` | **Fail (pre-existing)** — 17 errors / 2 warnings, mostly `react-hooks/set-state-in-effect` in storefront components (e.g. `recently-viewed-shelf.tsx`, `reveal.tsx`). Not security regressions. |
| `npm audit` | **10 vulns** (1 critical `cross-spawn` via eslint/shadcn tooling, 1 high `drizzle-orm` SQL identifier injection &lt;0.45.2, 8 moderate mostly `esbuild`/`minimatch` via drizzle-kit/shadcn). Prod omit-dev still reports drizzle-orm high. |

## 4. Application map

### Storefront (App Router)

- `(storefront)/` — home, shop, PDP, cart, checkout, search, circular, account, order confirmation/pay, policies, wishlist
- Middleware/proxy: `src/proxy.ts` — HTTPS/apex redirects in production; cookie presence gate for `/admin/*` and `/account/*` (not cryptographic session validation)

### API surface (~53 `route.ts` handlers)

**Auth:** `/api/auth/otp/request`, `/verify`, `/logout`  
**Commerce:** `/api/checkout`, `/api/orders/[orderNumber]`, shipping/tax/search/address, wishlist, reviews, questions, returns  
**Stripe:** `/api/stripe/payment-intent`, `/confirm`, `/webhook`  
**Account:** `/api/account`, `/export`, `/delete`, `/returns`, `/circular`  
**Admin:** `/api/admin/*` (products, orders, customers, inventory, discounts, users, settings, MFA, audit, analytics export, shipping label)  
**Circular:** take-backs, repairs, subscriptions (+ confirm)  
**Other:** `/api/rum`

### Core libraries

| Module | Role |
| --- | --- |
| `src/lib/platform.ts` | Central commerce + auth mutations (large) |
| `src/lib/platform-neon.ts` | MySQL/Postgres persistence of `platform_state` + orders/inventory |
| `src/lib/platform-memory.ts` / `platform-file.ts` | Demo fallback |
| `src/lib/identity.ts` | Types, cookie names |
| `src/lib/roles.ts` | Owner/Admin/Staff permissions |
| `src/lib/order-access.ts` | Guest/token/email/session/admin order authorization |
| `src/lib/card-demo.ts` | Production `card_demo` gate |
| `src/lib/stripe.ts` | Stripe client + webhook construct |
| `src/lib/totp.ts` / `secret-box.ts` | TOTP + AES-GCM seal for customer secrets |
| `src/db/client.ts` | Dialect selection |
| `src/db/schema.ts` / `schema-mysql.ts` | Dual schemas |
| `drizzle/0000_init.sql` | Initial migration |

### Sensitive data flows / trust boundaries

```
Browser (untrusted)
  → Next.js route handlers / RSC (trust boundary)
      → platform mutate/read + withLock (process-local)
          → MySQL or Neon  OR  demo memory/file (FAIL-OPEN today)
  ← HttpOnly cookies gl_customer / gl_admin / gl_admin_mfa
  ← Order accessToken in URL/email for guest receipt
```

| Flow | Boundary notes |
| --- | --- |
| Checkout | Client sends line items + coupon; **server recalculates** prices/stock/tax/shipping |
| Guest order view | Token **or** matching email **or** customer session **or** admin |
| Customer login | TOTP enroll/verify; secrets sealed at rest (customer) |
| Admin | `requireAdmin(permission)` on API routes; role matrix in `roles.ts` |
| Stripe | Webhook signature required when configured; confirm verifies PI/session before `markOrderPaid` |
| Payments marked paid | Server-side only (`card_demo` gated; Stripe after verify) |

## 5. Environment variables (names only)

From `.env.example` (placeholders only): `DATABASE_URL` / `MYSQL_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_MFA_REQUIRED`, `TOTP_ENCRYPTION_KEY`, `AUTH_SECRET`, `ALLOW_CARD_DEMO`, `STRIPE_*`, `RESEND_*` / `SMTP_*`, `EASYPOST_*`, Avalara/TaxJar, `NEXT_PUBLIC_SITE_URL`, analytics IDs, WhatsApp digits.

`.env*` gitignored except `.env.example`. No `.env` / `.env.local` present in this workspace.

## 6. Tests and conventions

- **No automated tests** in repo at baseline (`*.test.*` / `*.spec.*` absent).
- Conventions: Zod on mutations; `requireAdmin` + permission; no seed passwords on admin login UI; guest checkout + COD must keep working.

## 7. Pre-existing vs security work

Track separately:

1. Lint `set-state-in-effect` failures (pre-existing UI).
2. Dependency advisories (drizzle-orm high; tooling cross-spawn).
3. Security findings and remediations in Phase 1–3 docs.

## 8. Mandatory investigation snapshot (quick)

| # | Topic | Preliminary |
| --- | --- | --- |
| 1 | Default admin credentials | Env-only owner seed; **no** hardcoded admin/staff passwords in current `ensureSeed` |
| 2 | Admin MFA | Optional unless `ADMIN_MFA_REQUIRED`; secrets stored **plaintext** in state |
| 3 | Role boundaries | `roles.ts` + `requireAdmin`; owner-only user delete |
| 4 | TOTP | Free enroll/verify; attempt limits; **open enroll for existing checkout customers** is Critical |
| 5 | DB fail → demo | **Confirmed fail-open** in `loadState` / `persistState` |
| 6 | MySQL vs Postgres | Dual driver; `neonAvailable()` == `databaseAvailable()` |
| 7 | Ownership | Account APIs session-gated; order API uses `authorizeOrderAccess` |
| 8–9 | Orders / inventory | Server prices; process-local `withLock` (not cross-instance) |
| 10–11 | Stripe | Present optional; webhook constructs event; confirm verifies |
| 12 | Refunds | Soft RMA refund flag (no live PSP reverse in code path reviewed) |
| 13 | COD | PK-only in schema |
| 14 | Rate limits | Customer auth only; **no** admin login / order-lookup IP limits |
| 15 | PII APIs | Order gated; **account GET may return totpSecret** |
| 16 | Session invalidation | Logout + user delete; **not** on password/role change |
| 17–19 | Secrets / env / sep | Example placeholders OK; production MFA/encryption keys external |
| 20 | Caching | `force-dynamic` on sensitive routes observed |

Detailed findings: `GARMENTLOOP-SECURITY-AUDIT.md` / `MASTER-THREAT-REGISTER.md`.
