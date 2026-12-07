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

### SEC-006 Rate limits
- Process-local (`src/lib/rate-limit.ts`)
- Multi-instance: replace with Redis/Upstash (owner decision)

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

## Residual handling

| Threat | Guidance |
| --- | --- |
| SEC-010 oversella | Run single Node instance or plan DB-level stock transactions |
| SEC-011 email lookup | Prefer token links; monitor 429s |
| SEC-015 tooling deps | Dev-only `cross-spawn`; keep `npm audit` in cadence |
| Soft refunds | Process refunds in Stripe Dashboard; mark RMA in admin |

## Verification commands

```bash
npm test
npx tsc --noEmit
npm run build
```

Do **not** run security tests against https://garmentloop.com.
