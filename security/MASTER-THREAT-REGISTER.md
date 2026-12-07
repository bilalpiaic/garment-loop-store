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
| SEC-010 | Multi-instance oversell | Medium | Low–Med | **Mitigated** (MySQL conditional UPDATE) | Single-node cPanel OK; Postgres still process-local |
| SEC-011 | Email+orderNumber guest PII | Medium | Medium | **Mitigated** | Prefer `?t=` links; email lookup is POST + tighter limits |
| SEC-012 | Stripe misconfig | High | Low | Mitigated when configured | Set webhook secret; Dashboard methods |
| SEC-014 | card_demo paid in prod | Critical | Low | Mitigated | Never set `ALLOW_CARD_DEMO` in prod; `NEXT_PUBLIC_` flag ignored |
| SEC-015 | Vulnerable deps | High/Crit | Low–Med | Partial | Periodically `npm audit`; tooling cross-spawn residual |
| SEC-017 | No CI / branch protection | Medium | Medium | External | Enable GitHub protection + CI |
| SEC-018 | In-memory rate limits reset on restart | Low | High | **Accepted** (single-node) | Shared store only if multi-instance Node |
| SEC-019 | Access token in URLs/logs | Medium | Medium | Accepted | Short tokens; HTTPS only |
| SEC-020 | Soft refunds without PSP reverse | Medium | Low | Open | Manual Stripe refund process |
| SEC-021 | `accessToken` / PI id not DB-persisted | High | High | **Fixed** (additive migration) | Owner runs migrate / ensureDatabase on deploy |
| SEC-022 | Stripe confirm without metadata match | High | Medium | **Fixed** | None |
| SEC-023 | Payment-intent unauthenticated | Medium | Medium | **Fixed** | Pay page passes access token |
| SEC-024 | Double return restock | Medium | Medium | **Fixed** | None |
| SEC-025 | Staff can mark orders paid | Medium | Medium | **Fixed** | Owner/admin only |

**Legend:** Fixed = remediated in this PR. Open = residual. External = hosting/GitHub/owner config.
