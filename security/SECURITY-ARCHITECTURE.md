# Security Architecture — GarmentLoop

## Trust boundaries

```
[ Browser / mobile ]
        |  HTTPS (externally terminated on cPanel/Vercel)
        v
[ Next.js proxy (src/proxy.ts) ]
  - apex/https redirects
  - cookie presence gates for /admin and /account
  - CSRF: Sec-Fetch-Site + trusted Origin/Referer on mutating /api/*
  - security headers + no-store on private paths
        |
        v
[ Route handlers / RSC — authoritative authz ]
  - requireAdmin(permission)
  - getCustomerSession
  - authorizeOrderAccess (token | email | session | admin)
  - Zod validation on mutations
        |
        v
[ platform.ts mutate/read + withLock ]
        |
   +----+----+
   |         |
   v         v
[ MySQL / Neon ]   [ Demo memory/file — local/dev only ]
   fail-closed in production when DB configured
```

## Identity

| Actor | AuthN | AuthZ |
| --- | --- | --- |
| Guest | None | Browse, cart, checkout, token/email order view |
| Customer | TOTP (+ backup codes); cookies `gl_customer` HttpOnly Secure(prod) SameSite=Lax | Own orders/addresses/wishlist/returns |
| Staff/Admin/Owner | Google OAuth + TOTP (password fail-closed in prod); `gl_admin` SameSite=Strict, 12h TTL, single session | `roles.ts` permission matrix |

## Sensitive operations (centralized)

- Checkout pricing/stock/coupons: server recalculation in `createOrder`
- Payment paid transition: Stripe verify/webhook or gated `card_demo`
- Admin mutations: `requireAdmin` + audit log entries
- Customer privacy: anonymize/export/delete routes session-bound
- Secrets at rest: `secret-box` AES-GCM for TOTP materials

## Secure defaults

- Deny by default on admin APIs
- Fail closed on DB outage in production
- MFA required for owner/admin in production
- `card_demo` off in production
- No seed passwords rendered on `/admin/login`
- Private responses: `Cache-Control: private, no-store`

## Payments

Optional Stripe. Without keys, COD (PK) and bank transfer remain. Webhook inactive responds noop when secrets unset. Browser success alone does not mark paid without server verification path.

## Data stores

| Mode | When |
| --- | --- |
| MySQL | `mysql://` or `MYSQL_*` (cPanel) |
| Postgres/Neon | other `DATABASE_URL` |
| Demo | no DB URL (local) or explicit fallback flag |

No destructive schema migrations shipped in the security hardening PR.
