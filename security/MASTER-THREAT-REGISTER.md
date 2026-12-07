# Master Threat Register — GarmentLoop

Living register. IDs align with `GARMENTLOOP-SECURITY-AUDIT.md`.

| ID | Threat | Sev | Likelihood | Status | Owner action |
| --- | --- | --- | --- | --- | --- |
| SEC-001 | TOTP enroll ATO on checkout emails | Critical | High | **Fixed** | None |
| SEC-002 | Account API leaks TOTP secrets | Critical | High | **Fixed** | None |
| SEC-003 | Prod DB fail-open to demo store | Critical | Medium | **Fixed** | Keep `ALLOW_DEMO_FALLBACK` unset in prod |
| SEC-004 | Admin MFA off by default | High | High | **Fixed** | Confirm MFA enroll after deploy; use `ADMIN_MFA_REQUIRED=0` only for recovery |
| SEC-005 | Admin MFA plaintext at rest | High | Medium | **Fixed** | Set `TOTP_ENCRYPTION_KEY` before rotate |
| SEC-006 | Auth/checkout brute force | High | Medium | **Fixed** (node-local) | Shared rate-limit store if multi-instance |
| SEC-007 | Stale admin sessions after role/password change | Medium | Medium | **Fixed** | None |
| SEC-008 | Clickjacking / missing headers | Medium | Medium | **Fixed** | Tune CSP if a script breaks |
| SEC-009 | Default seal key | High | Medium | **Fixed** (prod fail-closed) | Keep `TOTP_ENCRYPTION_KEY` or `AUTH_SECRET` set on live |
| SEC-010 | Multi-instance oversell | Medium | Low–Med | **Mitigated** / **Accepted** | Live MySQL: conditional UPDATE. Neon `place_order`: conditional. Demo/memory + platform-state Neon mutate: **Accepted** single-node |
| SEC-011 | Email+orderNumber guest PII | Medium | Medium | **Mitigated** / **Accepted** | GET email-only → 400; POST `/lookup` + dual limits + uniform 404. Residual enumeration within limits **Accepted** for guest UX |
| SEC-012 | Stripe misconfig | High | Low | Mitigated when configured | Set webhook secret; Dashboard methods |
| SEC-014 | card_demo paid in prod | Critical | Low | Mitigated | Never set `ALLOW_CARD_DEMO` in prod; `NEXT_PUBLIC_` flag ignored |
| SEC-015 | Vulnerable deps | High/Crit | Low–Med | **Accepted** (dev tooling) | Periodic `npm audit`; residual `cross-spawn` via eslint/shadcn is **dev-only** |
| SEC-017 | No CI / branch protection | Medium | Medium | **Accepted** (External) | Enable GitHub protection + CI when ready |
| SEC-018 | In-memory rate limits reset on restart | Low | High | **Accepted** (single-node) | Shared store only if multi-instance Node |
| SEC-019 | Access token in URLs/logs | Medium | Medium | **Accepted** | Short tokens; HTTPS only |
| SEC-020 | Soft refunds without PSP reverse | Medium | Low | **Mitigated** | Stripe PI refund attempted when configured; COD/bank remain soft-local by design |
| SEC-021 | `accessToken` / PI id not DB-persisted | High | High | **Fixed** (additive migration) | Owner runs migrate / ensureDatabase on deploy |
| SEC-022 | Stripe confirm without metadata match | High | Medium | **Fixed** | None |
| SEC-023 | Payment-intent unauthenticated | Medium | Medium | **Fixed** | Pay page passes access token |
| SEC-024 | Double return restock | Medium | Medium | **Fixed** | None |
| SEC-025 | Staff can mark orders paid | Medium | Medium | **Fixed** | Owner/admin only |

**Legend:** Fixed = remediated in code. Mitigated = reduced risk with residual noted. Accepted = residual retained with rationale (single-node / guest UX / external / free-stack). Open = still needs work. External = hosting/GitHub/owner config.

## Closeout gate (GAR-89)

- **Critical / High:** none Open. SEC-015 Accepted (dev tooling). SEC-012 / SEC-014 Mitigated when configured.
- **Medium residuals:** SEC-010 / SEC-011 / SEC-017 / SEC-019 / SEC-020 closed as Mitigated or Accepted with rationale above.
- **Low:** SEC-018 Accepted for single-node cPanel.
