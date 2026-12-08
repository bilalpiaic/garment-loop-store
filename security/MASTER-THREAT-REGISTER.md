# Master Threat Register — GarmentLoop

Living register. IDs align with `GARMENTLOOP-SECURITY-AUDIT.md`.

| ID | Threat | Sev | Likelihood | Status | Owner action |
| --- | --- | --- | --- | --- | --- |
| SEC-001 | TOTP enroll ATO on checkout emails | Critical | High | **Fixed** | Ownership proof is emailed OTP (not order number). Prod needs SMTP/Resend for that step. |
| SEC-002 | Account API leaks TOTP secrets | Critical | High | **Fixed** | None |
| SEC-003 | Prod DB fail-open to demo store | Critical | Medium | **Fixed** | Keep `ALLOW_DEMO_FALLBACK` unset in prod |
| SEC-004 | Admin MFA off by default | High | High | **Fixed** | Confirm MFA enroll after deploy; use `ADMIN_MFA_REQUIRED=0` only for recovery |
| SEC-005 | Admin MFA plaintext at rest | High | Medium | **Fixed** | Set `TOTP_ENCRYPTION_KEY` before rotate |
| SEC-006 | Auth/checkout brute force | High | Medium | **Fixed** | Durable limiter on login/checkout/lookup; MFA verify/setup + review submit rate limits in tester-handoff follow-up — redeploy before pen-test |
| SEC-007 | Stale admin sessions after role/password change | Medium | Medium | **Fixed** | None |
| SEC-008 | Clickjacking / missing headers | Medium | Medium | **Fixed** | Tune CSP if a script breaks |
| SEC-009 | Default seal key | High | Medium | **Fixed** (prod fail-closed) | Keep `TOTP_ENCRYPTION_KEY` or `AUTH_SECRET` set on live |
| SEC-010 | Multi-instance oversell | Medium | Low–Med | **Fixed** | Live MySQL + Neon inventory use conditional UPDATE; demo/memory serialized via `withLock` |
| SEC-011 | Email+orderNumber guest PII / enumeration | Medium | Medium | **Fixed** | Token/grant/cookie guest access; lookup only resends link with uniform response |
| SEC-012 | Stripe misconfig | High | Low | **Mitigated** / **Externally managed** | Set webhook secret; Dashboard methods |
| SEC-014 | card_demo paid in prod | Critical | Low | **Mitigated** / **Externally managed** | Never set `ALLOW_CARD_DEMO` in prod |
| SEC-015 | Vulnerable deps | High/Crit | Low | **Fixed** (prod) / **Externally managed** (dev) | Prod `npm audit --omit=dev` clean; residual esbuild via `drizzle-kit` is **dev-only** |
| SEC-017 | No CI / branch protection | Medium | Medium | **Fixed** (CI) / **Externally managed** (protection) | CI workflow landed; owner enables GitHub branch protection (API often blocked) |
| SEC-018 | In-memory rate limits reset on restart | Low | High | **Fixed** | Durable `.data/rate-limit.json` for single-node; shared store only if multi-instance |
| SEC-019 | Access token in URLs/logs | Medium | Medium | **Fixed** | Short-lived `?g=` grants + HttpOnly cookie exchange; clean paths after landing |
| SEC-020 | Soft refunds without PSP reverse | Medium | Low | **Fixed** | Stripe PI refund when configured; COD/bank soft-local by design (documented) |
| SEC-021 | `accessToken` / PI id not DB-persisted | High | High | **Fixed** (additive migration) | Owner runs migrate / ensureDatabase on deploy |
| SEC-022 | Stripe confirm without metadata match | High | Medium | **Fixed** | None |
| SEC-023 | Payment-intent unauthenticated | Medium | Medium | **Fixed** | Pay page passes access token / cookie |
| SEC-024 | Double return restock | Medium | Medium | **Fixed** | None |
| SEC-025 | Staff can mark orders paid | Medium | Medium | **Fixed** | Owner/admin only |
| SEC-026 | Checkout duplicate submit | Medium | Medium | **Fixed** | Client `idempotencyKey` + durable map |
| SEC-027 | Order number as account takeover secret | Critical | High | **Fixed** | Existing checkout emails require emailed ownership OTP before TOTP enroll; order# alone never unlocks accounts |

**Legend:** Fixed = remediated in code. Mitigated = reduced risk with residual noted. Externally managed = hosting/GitHub/owner config outside repo. Open = still needs work.

## Checkbox-perfect gate (GAR-91)

- **Critical / High:** none Open. Prod dependency audit clean. SEC-012 / SEC-014 remain **Externally managed** env/Dashboard controls.
- **Medium:** Fixed or Externally managed only (SEC-017 branch protection is External).
- **Low:** SEC-018 Fixed for single-node durable file store.
