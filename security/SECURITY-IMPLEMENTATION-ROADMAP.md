# Security Implementation Roadmap

Ordered plan executed on branch `cursor/security-hardening-15b5`.

## Wave A — Critical (completed)

1. Strip customer secrets from APIs (`publicCustomer`).
2. Require order `accessToken` proof before TOTP enroll for existing checkout customers.
3. Fail closed when configured DB is down in production.
4. Preserve guest checkout, COD, and token-based order receipt.

**Rollback:** Revert PR; if fail-closed blocks outages, temporary `ALLOW_DEMO_FALLBACK=1` (document incident).

## Wave B — High (completed)

1. Production default admin MFA on.
2. Seal admin MFA secrets at rest.
3. Rate-limit admin login, customer auth, checkout, email order lookup.
4. Upgrade `drizzle-orm` past identifier SQL injection advisory.

**Rollback:** `ADMIN_MFA_REQUIRED=0` emergency; pin drizzle if ORM break (not observed).

## Wave C — Medium (completed)

1. Invalidate admin sessions on password/role/deactivate.
2. Security headers + private cache on sensitive routes.
3. Tighten `markOrderPaid` Stripe ID association.
4. Automated security unit/integration tests + `npm test`.

## Wave D — Deferred / external

| Item | Why deferred |
| --- | --- |
| Shared rate-limit / inventory lock | Needs Redis/DB design; ask before infra |
| Non-sequential public order numbers | Business/UX change |
| Remove email-only order lookup | Breaks guest UX without token email delivery |
| Force seal-key in prod (hard fail) | Could lock out existing sealed secrets if key missing mid-migrate |
| GitHub Actions + branch protection | Externally managed |
| Live Stripe refund automation | Out of scope; no live refunds |

## Dependencies

- No destructive DB migrations in this PR.
- MFA default-on uses existing enroll-at-login flow.
- Encryption key change re-seals on next MFA enroll; legacy plaintext still opens.

## Test gates per wave

`npx tsc --noEmit` · `npm test` · `npm run build` · (lint pre-existing failures noted, not blocking)
