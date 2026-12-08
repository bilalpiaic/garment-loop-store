# Threat Remediation Guide

Practical how-to for each fixed or residual threat. Placeholders only — never paste real secrets.

## Fixed in-repo

### SEC-001 / SEC-027 Enrollment ATO
- **Code:** `startCustomerAuth(email)` → `email_proof` OTP when checkout history exists; then TOTP enroll
- **UI:** Customer login shows email-code step when API returns `email_proof` (order numbers are never accepted as account secrets)
- **Ops:** Production needs SMTP/Resend for ownership codes; guest order links still use short-lived `?g=` grants

### SEC-002 Secret leakage
- Always map customers through `publicCustomer()` before JSON responses
- Never return `mfaSecret` / `totpSecret` / `totpBackupHashes` to clients

### SEC-003 DB fail-closed
- Production + configured `DATABASE_URL`/`MYSQL_*`: unavailable DB → `DatabaseUnavailableError` (503)
- Recovery only: `ALLOW_DEMO_FALLBACK=1` (temporary)

### SEC-004 / SEC-005 Admin MFA
- Prod MFA on by default
- On first login after deploy, owner/admin enroll TOTP
- Emergency: `ADMIN_MFA_REQUIRED=0` then re-enable

### SEC-006 / SEC-018 Rate limits
- Durable single-node store: `.data/rate-limit.json` (`src/lib/rate-limit.ts`)
- Survives process restart; override path with `RATE_LIMIT_STORE_PATH` if needed
- Multi-instance Node only: replace with Redis/Upstash (owner decision)

### SEC-009 Seal key
- Production throws if `TOTP_ENCRYPTION_KEY` and `AUTH_SECRET` are both unset

### SEC-010 Inventory concurrency
- MySQL **and** Neon/Postgres: conditional `UPDATE … AND stock >= ?` via `src/lib/db-inventory.ts`
- Platform saves no longer absolute-overwrite inventory rows (INSERT IGNORE / ON CONFLICT DO NOTHING)
- Demo/memory: serialized with `withLock("platform")` (single Node on cPanel)

### SEC-011 Guest order access
- Email+orderNumber no longer grants PII in the HTTP response
- Guests use: confirmation `?g=` grant → HttpOnly cookie, pasted access token → `/session`, or resend-link (`POST /lookup`) with **uniform** message
- GET with `?email=` and no token/grant → **400**

### SEC-019 URL tokens
- Short-lived grants (`?g=`, 48h, one-time exchange)
- Checkout navigates to clean paths after `POST /api/orders/:id/session`
- Long-lived `accessToken` stays off the address bar after first landing

### SEC-020 Refunds
- Admin RMA **Refund** calls `refundStripePaymentForOrder` when `paymentMethod === stripe` and Stripe keys + PI exist
- COD / bank / unset Stripe → soft-local mark only (documented in admin copy)
- Stripe failure → 502; do not soft-mark until Dashboard reverse succeeds (or retry)

### SEC-026 Checkout idempotency
- Client sends `idempotencyKey` (UUID) on `POST /api/checkout`
- Server stores fingerprint → orderNumber; duplicate key reuses order; mismatched payload → 409

### SEC-007 Session invalidation
- Password/role/deactivate clears that admin’s sessions automatically

### SEC-008 Headers
- Central list in `src/lib/security-headers.ts`

### SEC-015 Dependencies
- `overrides.cross-spawn = 7.1.2`
- Production audit: `npm audit --omit=dev` → **0**
- Remaining moderate esbuild advisory is **dev-only** via `drizzle-kit` (do not `--force` to ancient drizzle-kit)

### SEC-017 CI
- `.github/workflows/ci.yml` — `npm test` + `npm run build`
- Branch protection: see `security/BRANCH-PROTECTION.md` (Externally managed)

## Owner / hosting actions (external)

1. Set `TOTP_ENCRYPTION_KEY` (or `AUTH_SECRET`) on cPanel — **required for production sealing**.
2. Confirm `ADMIN_EMAIL` / `ADMIN_PASSWORD` only in private env (never commit).
3. Leave `ALLOW_CARD_DEMO` and `ALLOW_DEMO_FALLBACK` unset in production.
4. Configure Stripe webhook signing secret if Stripe is enabled.
5. Ensure Apache/cPanel sets `X-Forwarded-Proto https`.
6. Enable GitHub branch protection per `BRANCH-PROTECTION.md` (UI; API often cannot).
7. Rotate any credentials that may have appeared in historical chat/logs (out of band).

## Externally managed (not Accepted code residuals)

| Threat | Guidance |
| --- | --- |
| SEC-012 Stripe Dashboard | Webhook secret + allowed methods |
| SEC-014 card_demo flag | Keep unset in prod |
| SEC-015 drizzle-kit/esbuild | Dev-only; periodic `npm audit` |
| SEC-017 branch protection | Owner enables in GitHub UI |

## Verification commands

```bash
npm test
npm run build
npm audit --omit=dev
```
