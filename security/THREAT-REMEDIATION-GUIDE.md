# Threat Remediation Guide

Practical how-to for each fixed or residual threat. Placeholders only — never paste real secrets.

## Fixed in-repo

### SEC-001 Enrollment ATO
- **Code:** `startCustomerAuth(email, { orderNumber, accessToken })`
- **UI:** Customer login shows proof step when API returns `proof_required`
- **Ops:** Order confirmation emails/links should keep `?t=` access tokens so shoppers can enroll

### SEC-002 Secret leakage
- Always map customers through `publicCustomer()` before JSON responses
- Never return `mfaSecret` / `totpSecret` / `totpBackupHashes` to clients (`listAdminUsers` already public-shaped)

### SEC-003 DB fail-closed
- Production + configured `DATABASE_URL`/`MYSQL_*`: unavailable DB → `DatabaseUnavailableError` (503)
- Recovery only: `ALLOW_DEMO_FALLBACK=1` (temporary)

### SEC-004 / SEC-005 Admin MFA
- Prod MFA on by default
- On first login after deploy, owner/admin enroll TOTP
- Emergency: `ADMIN_MFA_REQUIRED=0` then re-enable

### SEC-006 / SEC-018 Rate limits
- Process-local (`src/lib/rate-limit.ts`) — acceptable for single-node cPanel/Passenger
- Multi-instance Node only: replace with Redis/Upstash (owner decision; not justified on current host)

### SEC-009 Seal key
- Production throws if `TOTP_ENCRYPTION_KEY` and `AUTH_SECRET` are both unset
- Set one of those names on live (value never in docs/chat)

### SEC-010 Inventory (MySQL + Neon place_order)
- Checkout uses conditional `UPDATE inventory … AND stock >= ?` on MySQL
- Neon SQL `place_order` uses the same conditional pattern
- Full platform MySQL saves no longer absolute-overwrite inventory rows
- Demo/memory Accepted on single-node

### SEC-011 Guest order lookup
- Prefer confirmation links with `?t=`
- Email fallback: `POST /api/orders/:orderNumber/lookup` (not query-string email)
- GET with `?email=` and no token → **400**
- Residual enumeration within rate limits **Accepted** for guest UX

### SEC-020 Refunds
- Admin RMA **Refund** calls `refundStripePaymentForOrder` when `paymentMethod === stripe` and Stripe keys + PI exist
- COD / bank / unset Stripe → soft-local mark only (documented in admin copy)
- Stripe failure → 502; do not soft-mark until Dashboard reverse succeeds (or retry)

### SEC-007 Session invalidation
- Password/role/deactivate clears that admin’s sessions automatically

### SEC-008 Headers
- Central list in `src/lib/security-headers.ts`
- If a third-party script breaks, extend CSP `script-src`/`connect-src` carefully

## Owner / hosting actions (external)

1. Set `TOTP_ENCRYPTION_KEY` (or `AUTH_SECRET`) on cPanel/Vercel — **required for production sealing**.
2. Confirm `ADMIN_EMAIL` / `ADMIN_PASSWORD` only in private env (never commit).
3. Leave `ALLOW_CARD_DEMO` and `ALLOW_DEMO_FALLBACK` unset in production.
4. Configure Stripe webhook signing secret if Stripe is enabled.
5. Ensure Apache/cPanel sets `X-Forwarded-Proto https`.
6. Enable GitHub branch protection + CI running `npm test && npm run build`.
7. Rotate any credentials that may have appeared in historical chat/logs (out of band).

## Residual handling (Accepted)

| Threat | Guidance |
| --- | --- |
| SEC-010 (demo / platform-state Neon mutate) | Live MySQL + Neon `place_order` conditional; single-node OK |
| SEC-011 residual | Sequential order numbers + known email within rate limits — keep POST + limits |
| SEC-015 tooling deps | Dev-only `cross-spawn`; keep `npm audit` in cadence |
| SEC-018 restart reset | Accepted on single-node cPanel; Shared store only if multi-instance |
| SEC-020 non-Stripe | Soft-local by design; Stripe path attempts PI reverse |

## Verification commands

```bash
npm test
npx tsc --noEmit
npm run build
```

Do **not** run security tests against https://garmentloop.com.
