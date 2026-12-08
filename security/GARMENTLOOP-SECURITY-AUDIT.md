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
| Remediation | Enrollment for customers with orders/addresses/phone requires an **emailed ownership OTP** (`email_proof`). Order numbers / access tokens alone never unlock account setup. Login UI handles `email_proof`. |
| Verification | `npm test` — `customer enroll ownership proof` suite |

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
| Status | **Confirmed** → **Fixed** |
| Components | `src/lib/db-inventory.ts`, `src/lib/lock.ts`, `src/db/migrate.ts` `place_order`, `platform-neon.ts` save |
| Observed | MySQL **and** Neon/Postgres checkout use conditional `UPDATE … AND stock >= ?`. Platform saves use INSERT IGNORE / ON CONFLICT DO NOTHING for inventory. Demo/memory serialized via `withLock("platform")`. |
| Risk | Oversell only if multi-instance Node bypasses DB helpers (not the live cPanel topology). |
| Remediation | Durable conditional inventory on all DB paths; single-node lock for demo. |

### SEC-011 — Guest order access via email + sequential order numbers
| | |
| --- | --- |
| Severity | **Medium** |
| Likelihood | Medium |
| Status | **Confirmed** → **Fixed** |
| Components | `order-access.ts`, `order-session*`, `POST /lookup` (resend), `POST /session`, guest UI |
| Observed | Email no longer authorizes order PII. Guests use short-lived grants / tokens / cookies. Lookup only triggers a uniform resend message. |
| Risk | Inbox access still needed for grant links (expected for guest checkout). |
| Remediation | Token-only / grant / cookie guest access; resend without enumeration. |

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
| Severity | High → Fixed for prod runtime |
| Status | **Confirmed** → **Fixed** (prod) / **Externally managed** (dev drizzle-kit/esbuild) |
| Actions | `overrides.cross-spawn=7.1.2`; shadcn updated; `npm audit --omit=dev` → 0. Residual moderate esbuild via `drizzle-kit` is **dev-only** (force-fix would break schema tooling). |

### SEC-016 — Reviews / UGC XSS
| | |
| --- | --- |
| Severity | Low–Medium |
| Status | **Likely mitigated** |
| Evidence | Zod length limits; React text rendering (no raw HTML for review body observed). Photo URLs https-only. Moderation required for public listing. |

### SEC-017 — No CI workflows / branch protection
| | |
| --- | --- |
| Status | **Fixed** (CI workflow) / **Externally managed** (branch protection UI) |
| Evidence | `.github/workflows/ci.yml`; see `security/BRANCH-PROTECTION.md` |

### SEC-018 — Rate limit durability
| | |
| --- | --- |
| Status | **Confirmed** → **Fixed** |
| Evidence | `.data/rate-limit.json` durable store; restart coverage in tests |

### SEC-019 — Tokens in URLs
| | |
| --- | --- |
| Status | **Confirmed** → **Fixed** |
| Evidence | Short-lived grants + cookie exchange; clean order paths after landing |

### SEC-020 — Refunds
| | |
| --- | --- |
| Status | **Confirmed** → **Fixed** |
| Evidence | Stripe PI refund when configured; COD/bank soft-local by design |

### SEC-026 — Checkout duplicate submit
| | |
| --- | --- |
| Status | **Confirmed** → **Fixed** |
| Evidence | `idempotencyKey` + fingerprint; unit tests |

---

## Mandatory investigation checklist (re-walk 2026-12-07)

| # | Topic | Result |
| --- | --- | --- |
| 1 | Default admin credentials | N/A — env seed only |
| 2 | Admin MFA | Fixed — prod default on + sealed secrets |
| 3 | Role boundaries | Confirmed enforced via `roles.ts` / `requireAdmin` |
| 4 | OTP/TOTP | Fixed enroll proof + rate limits; secrets sealed |
| 5 | DB demo fallback | Fixed fail-closed in production |
| 6 | MySQL vs Postgres | Dual; verified |
| 7 | Ownership checks | Account APIs session-scoped; order access gated (token/grant/cookie) |
| 8 | Order duplicates/idempotency | **Fixed** — client `idempotencyKey` + durable map |
| 9 | Inventory concurrency | **Fixed** — MySQL + Neon conditional helpers; demo `withLock` |
| 10–11 | Stripe / webhooks | Present optional; signatures required when active |
| 12 | Refunds | Stripe PI reverse when configured; COD/bank soft-local |
| 13 | COD | PK-only validation retained |
| 14 | Rate limiting | **Fixed** — durable single-node file store |
| 15 | PII exposure | SEC-001/002 fixed; guest email enumeration removed |
| 16 | Session invalidation | Fixed for password/role/deactivate |
| 17 | Git secrets | `.env*` ignored; example placeholders only |
| 18 | Env / client exposure | Stripe publishable + analytics public by design |
| 19 | Env separation | Documented owner responsibility |
| 20 | Private caching | `no-store` on sensitive proxy paths |

See `MASTER-THREAT-REGISTER.md` for the living register.
