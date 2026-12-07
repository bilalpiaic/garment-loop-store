# GarmentLoop Security Audit

**Repository:** https://github.com/bilalpiaic/garment-loop-store  
**Inspection commit base:** `origin/main` @ `4fbe8f5`  
**Branch:** `cursor/security-hardening-15b5`  
**Date:** 2026-12-07  
**Scope:** Local code inspection + automated unit/integration tests. No production probing.

Evidence labels: **Confirmed** | **Likely** | **Potential** | **N/A** | **Externally managed**

---

## Executive summary

The store already had meaningful controls (server-side price recalculation, order access tokens, `requireAdmin` + roles, Stripe webhook signature verification when configured, `card_demo` production gate, env-only admin seed). This audit confirmed several remaining Critical/High issues—especially **open TOTP enrollment against checkout-created customers**, **TOTP secret leakage via `/api/account`**, and **production DB fail-open to the demo store**. Those are remediated in this branch. Residual risks are documented for the owner (shared rate-limit store, encryption key env, hosting TLS, dependency tooling).

## Stack verification

| Assumption | Verdict |
| --- | --- |
| Next.js App Router + TypeScript | Confirmed |
| MySQL (cPanel) and/or Neon Postgres | Confirmed dual driver |
| Customer email OTP | **N/A (retired)** — free TOTP |
| Admin password + optional MFA | Confirmed; production MFA now default-on |
| Stripe | Confirmed optional |
| Guest checkout + COD | Confirmed; preserved |

---

## Findings

### SEC-001 — Open TOTP enrollment hijacks checkout emails
| | |
| --- | --- |
| Severity | **Critical** |
| Likelihood | High |
| Status | **Confirmed** → **Fixed** |
| Components | `startCustomerAuth` in `src/lib/platform.ts`; `/api/auth/otp/request` |
| Observed | Any caller could start enroll for an email that already placed an order but had not enrolled TOTP, receive QR/secret/backup codes, and take over the account + order history. |
| Risk | Account takeover / PII exposure without phishing the victim’s inbox. |
| Remediation | Enrollment for customers with orders/addresses/phone requires `orderNumber` + `accessToken` proof. Login UI handles `proof_required`. |
| Verification | `npm test` — `customer enroll proof` suite |

### SEC-002 — `/api/account` returned sealed TOTP material
| | |
| --- | --- |
| Severity | **Critical** |
| Likelihood | High (for any authenticated XSS or curious client) |
| Status | **Confirmed** → **Fixed** |
| Components | `src/app/api/account/route.ts` |
| Observed | GET returned `session.customer` including `totpSecret` / `totpBackupHashes`. |
| Risk | Authenticator secret exfiltration → durable ATO. |
| Remediation | `publicCustomer()` strips secrets; orders mapped through `publicOrderView`. |
| Verification | Unit test `publicCustomer`; code review of route |

### SEC-003 — DB failure silently wrote demo store in production
| | |
| --- | --- |
| Severity | **Critical** |
| Likelihood | Medium (outage / misconfig) |
| Status | **Confirmed** → **Fixed** |
| Components | `loadState` / `persistState` in `src/lib/platform.ts`; `src/lib/db-policy.ts` |
| Observed | On DB error, platform logged and continued with memory/file demo — orders/auth could diverge from MySQL/Neon. |
| Risk | Lost orders, split-brain inventory, false “success” UX. |
| Remediation | Production fails closed (`503`) unless `ALLOW_DEMO_FALLBACK=1`. |
| Verification | `demoFallbackAllowed` unit test |

### SEC-004 — Admin MFA optional in production by default
| | |
| --- | --- |
| Severity | **High** |
| Likelihood | High if password phished |
| Status | **Confirmed** → **Fixed** (behaviour change) |
| Components | `adminMfaRequiredByPolicy` in `src/lib/totp.ts` |
| Observed | MFA only when `ADMIN_MFA_REQUIRED=1`. |
| Risk | Password-only admin console access. |
| Remediation | Production defaults MFA **on**; explicit `ADMIN_MFA_REQUIRED=0` for emergency only. Existing enroll-at-login path used. |
| Verification | Unit test; `.env.example` updated |

### SEC-005 — Admin MFA secrets stored plaintext
| | |
| --- | --- |
| Severity | **High** |
| Likelihood | Medium (DB dump / backup leak) |
| Status | **Confirmed** → **Fixed** |
| Components | MFA enroll/confirm paths in `platform.ts` |
| Observed | `user.mfaSecret` stored raw; customer secrets already sealed. |
| Risk | Offline TOTP forgery after state dump. |
| Remediation | Seal with `sealSecret` on write; `openSecret` on verify (legacy plaintext still accepted). |
| Verification | `secretBox` tests + code path review |

### SEC-006 — Missing rate limits on admin login / order email lookup / checkout
| | |
| --- | --- |
| Severity | **High** |
| Likelihood | Medium |
| Status | **Confirmed** → **Fixed** (process-local) |
| Components | `src/lib/rate-limit.ts`; auth-handlers; orders GET; checkout POST |
| Observed | Customer auth had challenge counters; admin login and email order lookup did not. |
| Risk | Password spraying; order/email probing; COD spam. |
| Remediation | In-memory sliding windows. **Externally managed:** multi-instance needs shared store. |
| Verification | `rateLimit` unit tests |

### SEC-007 — Sessions not invalidated on password/role change
| | |
| --- | --- |
| Severity | **Medium** |
| Likelihood | Medium |
| Status | **Confirmed** → **Fixed** |
| Components | `saveAdminUser` in `platform.ts` |
| Observed | Delete cleared sessions; password/role/deactivate did not. |
| Risk | Stale privileged sessions after demotion/password rotate. |
| Remediation | Invalidate admin sessions on password change, role change, or deactivate. |

### SEC-008 — Weak/missing security headers beyond HSTS
| | |
| --- | --- |
| Severity | **Medium** |
| Likelihood | Medium |
| Status | **Confirmed** → **Fixed** |
| Components | `next.config.ts`, `src/proxy.ts`, `src/lib/security-headers.ts` |
| Observed | Only HSTS previously. |
| Remediation | CSP (pragmatic for Next/Stripe/analytics), `X-Frame-Options`, `nosniff`, Referrer-Policy, Permissions-Policy; `Cache-Control: private, no-store` on admin/account/order/api. |

### SEC-009 — Default TOTP encryption key material
| | |
| --- | --- |
| Severity | **High** (if prod unset) |
| Likelihood | Medium |
| Status | **Confirmed** → **Fixed** |
| Components | `src/lib/secret-box.ts` |
| Observed | Production now throws if neither `TOTP_ENCRYPTION_KEY` nor `AUTH_SECRET` is set. Local/dev may still use `ADMIN_PASSWORD` or the local default. |
| Risk | Predictable sealing key on misconfigured production. |
| Remediation | Fail closed in prod; set `TOTP_ENCRYPTION_KEY` or `AUTH_SECRET` on cPanel (name only in docs). Tests cover the production throw. |

### SEC-010 — Process-local inventory lock only
| | |
| --- | --- |
| Severity | **Medium** |
| Likelihood | Low–Medium on multi-node |
| Status | **Confirmed** → **Mitigated** (MySQL + Neon `place_order`) / **Accepted** (demo + platform-state Neon mutate on single-node) |
| Components | `src/lib/lock.ts`, `src/lib/mysql-inventory.ts`, `src/db/migrate.ts` `place_order`, `platform-neon.ts` save |
| Observed | Process lock remains; MySQL checkout uses conditional `UPDATE … AND stock >= ?` in a transaction. Neon SQL `place_order` also conditional. Full-state MySQL saves no longer absolute-overwrite inventory rows (INSERT IGNORE only). |
| Risk | Oversell under concurrent multi-instance checkouts on demo/memory or if helpers are bypassed. |
| Remediation | Live cPanel is MySQL single-node. Multi-instance Node would need shared locking (owner decision). |

### SEC-011 — Guest order access via email + sequential order numbers
| | |
| --- | --- |
| Severity | **Medium** |
| Likelihood | Medium |
| Status | **Confirmed** → **Mitigated** / residual **Accepted** |
| Components | `order-access.ts`, `POST /api/orders/[orderNumber]/lookup`, order email UI |
| Observed | Confirmation emails prefer `?t=` access tokens. Email lookup moved to POST (no email in query/Referer). GET rejects email-only. Tighter IP + orderNumber rate limits (8 / 15 min). Guest COD tracking preserved. |
| Risk | Targeted enumeration of sequential order numbers with a known email still possible within rate limits. |
| Remediation | Prefer token links; POST lookup + rate limits. Removing guest email form would break guest UX without reliable token email delivery — residual **Accepted**. |

### SEC-012 — Stripe present and reasonably wired
| | |
| --- | --- |
| Severity | Informational |
| Status | **Confirmed** (controls present) |
| Components | webhook constructEvent; confirm verifies PI/session; `markOrderPaid` association check tightened |
| N/A when | Keys unset — COD/bank remain |

### SEC-013 — Hardcoded default admin passwords
| | |
| --- | --- |
| Status | **N/A (fixed previously)** |
| Evidence | `ensureSeed` requires `ADMIN_EMAIL` + `ADMIN_PASSWORD`; no admin/staff literal passwords |

### SEC-014 — `card_demo` in production
| | |
| --- | --- |
| Status | **Confirmed mitigated** (pre-existing `card-demo.ts` + schema + checkout gate) |

### SEC-015 — Dependency advisories
| | |
| --- | --- |
| Severity | High → mitigated for drizzle; Critical tooling residual |
| Status | **Confirmed** → **Accepted** (dev tooling) |
| Actions | Upgraded `drizzle-orm` to `0.45.4`. `cross-spawn` critical remains via eslint/shadcn **dev tooling**, not runtime storefront path. Periodic `npm audit` is the owner cadence. |

### SEC-016 — Reviews / UGC XSS
| | |
| --- | --- |
| Severity | Low–Medium |
| Status | **Likely mitigated** |
| Evidence | Zod length limits; React text rendering (no raw HTML for review body observed). Photo URLs https-only. Moderation required for public listing. |

### SEC-017 — No CI workflows / branch protection
| | |
| --- | --- |
| Status | **Externally managed** |
| Evidence | No `.github/workflows` in repo |

---

## Mandatory investigation checklist

| # | Topic | Result |
| --- | --- | --- |
| 1 | Default admin credentials | N/A — env seed only |
| 2 | Admin MFA | Fixed — prod default on + sealed secrets |
| 3 | Role boundaries | Confirmed enforced via `roles.ts` / `requireAdmin` |
| 4 | OTP/TOTP | Fixed enroll proof + rate limits; secrets sealed |
| 5 | DB demo fallback | Fixed fail-closed in production |
| 6 | MySQL vs Postgres | Dual; verified |
| 7 | Ownership checks | Account APIs session-scoped; order access gated |
| 8 | Order duplicates/idempotency | Potential — no client idempotency key; sequential `orderSeq` under lock |
| 9 | Inventory concurrency | MySQL + Neon `place_order` conditional; demo Accepted |
| 10–11 | Stripe / webhooks | Present optional; signatures required when active |
| 12 | Refunds | Stripe PI reverse when configured; COD/bank soft-local |
| 13 | COD | PK-only validation retained |
| 14 | Rate limiting | Added for auth/checkout/order email (process-local Accepted) |
| 15 | PII exposure | SEC-001/002 fixed; guest email lookup residual Accepted |
| 16 | Session invalidation | Fixed for password/role/deactivate |
| 17 | Git secrets | `.env*` ignored; example placeholders only (this workspace) |
| 18 | Env / client exposure | Stripe publishable + analytics public by design |
| 19 | Env separation | Documented owner responsibility |
| 20 | Private caching | `no-store` on sensitive proxy paths |

See `MASTER-THREAT-REGISTER.md` for the living register.
