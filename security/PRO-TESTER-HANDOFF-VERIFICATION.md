# Pro-tester handoff — sober re-verification

**When:** 2026-12-08 ~05:20 UTC  
**Tone:** Evidence only. Not a “fully secure” claim.  
**Security tip on live (BUILD_ID match):** standalone built from `d264013` (#49).  
**GitHub `main` tip at verify time:** `1d6d787` (#50 SEO) — **not yet confirmed deployed** to cPanel.  
**Public proxy:** `public_html/.htaccess` → `http://127.0.0.1:3089/`  
**No secrets in this file.**

## Verdict for the pro tester

Treat this as a **hardened store with known external/ops residuals**, not a clean sheet. Code-side Critical/High from the GAR-91 register are Fixed or Externally managed. Several **operational** gaps will show up in a professional pen-test / QA pass — listed below without sugarcoating.

---

## Part IX — mandatory investigations (re-checked)

| # | Investigation | Status | Evidence / residual |
| --- | --- | --- | --- |
| 1 | Default admin credentials / seeded accounts | **Mitigated + External** | Seed only when `adminUsers` empty via `ADMIN_EMAIL`/`ADMIN_PASSWORD`. Live login page has **no seed password text** (placeholder email only). Live env has `ADMIN_PASSWORD=SET` — **owner must ensure it is strong/rotated**; agent did not verify password strength. |
| 2 | Admin MFA enforcement | **Fixed** (policy) | `adminMfaRequiredByPolicy()` defaults on unless `ADMIN_MFA_REQUIRED=0`. Live `ADMIN_MFA_REQUIRED=SET`. MFA enroll/manage under `requireAdmin`. **Gap found this pass:** login MFA verify/setup lacked rate limits → fixed in follow-up PR (not on live until deploy). |
| 3 | Owner/Admin/Staff boundaries | **Fixed** | `roles.ts` staff cannot `users.manage` / `settings.manage`. Mark-paid blocked for staff in `updateOrder`. Admin API routes use `requireAdmin` (27/27; login/logout/mfa challenge handlers by design). |
| 4 | TOTP visibility / replay / rate limits | **Fixed** with residual | Customer start/verify rate-limited. Secrets not in account API (prior Fixed). **Residual:** admin MFA verify/setup rate limits were missing until follow-up; live may still lack them until that ships. |
| 5 | DB failure / demo fallback | **Fixed** (config) | `ALLOW_DEMO_FALLBACK` **UNSET** on live. Fail-closed when DB configured. **Residual:** `~/garment-loop-runtime/.data/garmentloop-store.json` still present (deploy artifact); should stay unused while fallback is off. |
| 6 | MySQL vs Postgres | **Confirmed** | Live env: `MYSQL_*` + `DATABASE_URL` both **SET**. Inventory paths cover MySQL + Neon conditional UPDATE. |
| 7 | Customer ownership / private resources | **Fixed** | Account/export/delete → **401** unauth. Guest order: email-only **400**; token/grant/cookie path. Lookup POST uniform **200** (no PII). Wishlist unauth returns empty `{authenticated:false}` (intentional). |
| 8 | Order creation / idempotency | **Fixed** | Client `idempotencyKey` + durable map; unit tests pass (22/22). |
| 9 | Inventory concurrency | **Fixed** | `db-inventory.ts` conditional UPDATE; demo `withLock`. Not load-tested against live (forbidden). |
| 10 | Stripe payment verification | **N/A on live** | Stripe keys **UNSET**. PI route returns **400** “not configured”. Webhook returns **200 noop**. Code path exists with signature verify when configured. |
| 11 | Webhook signatures / duplicates | **Code Fixed / Live N/A** | `constructStripeWebhookEvent` when secrets set. Live inactive. |
| 12 | Refund authorization | **Fixed** (design) | Stripe PI refund when configured; COD/bank soft-local by design. Untested live (no Stripe). |
| 13 | COD validation / abuse | **Fixed** (partial) | Checkout Zod + rate limit + server price recompute. COD remains available (by product requirement). |
| 14 | Rate limits auth + critical routes | **Mostly Fixed** | Durable `.data/rate-limit.json` present and updating on live. Covers checkout, order lookup/session, admin login, customer auth. **Was missing:** admin MFA verify/setup + review submit (follow-up). Limiter is **single-node file** — not multi-instance safe. |
| 15 | Customer info exposure | **Fixed** (APIs checked) | Order/account denials as above. CSP/HSTS/nosniff/frame deny present on HTML. **Residual:** CSP allows `'unsafe-inline'` + `'unsafe-eval'` (Next/Stripe reality). |
| 16 | Session invalidation | **Fixed** | Logout clears cookies; password/role/deactivate clears admin sessions in platform state. |
| 17 | Repo / git history secrets | **OK (sampled)** | No `.env` / pem additions found in history sample. Never paste live secrets into git. |
| 18 | Env / client exposure | **OK** | `NEXT_PUBLIC_*` limited to site URL, analytics, WhatsApp, Stripe publishable (unset live). |
| 19 | Prod/dev separation | **Mostly OK** | Live `NODE_ENV=production`. Demo fallback unset. **Residual:** many orphan Node listeners on `3060`–`3088` still answer locally — public htaccess targets **3089** only. |
| 20 | Caching private responses | **Fixed** | `proxy.ts` sets `Cache-Control: private, no-store` for `/admin`, `/account`, `/order/`, `/api/`. Confirmed on live order HTML. |

---

## Live smoke (this pass)

| Check | Result |
| --- | --- |
| HTTPS apex / www redirect | Working (prior + headers) |
| `GET /` `/admin/login` `/checkout` `/shop` via :3089 | **200** |
| `GET /api/admin/products` unauth | **401** |
| `GET /api/account` unauth | **401** |
| `GET /api/account/export` | **401** |
| `POST /api/account/delete` | **401** |
| `GET /api/orders/GL-9999` | **404** |
| `GET /api/orders/GL-9999?email=` | **400** moved message |
| `POST /api/orders/…/lookup` | **200** uniform (prior) |
| `POST /api/stripe/payment-intent` | **400** not configured |
| `POST /api/stripe/webhook` | **200** noop |
| Admin pages without cookie | **307** → `/admin/login` |
| Account pages without cookie | **307** → `/account/login` |
| Security headers | HSTS, CSP, `X-Frame-Options: DENY`, nosniff, Referrer-Policy, Permissions-Policy, `cache-control: private, no-store` |
| `npm test` (repo) | **22 pass / 0 fail** |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| GitHub `main` branch protection | **`protected: false`** (External — owner action) |

---

## What a pro tester will still reasonably flag

1. **Branch protection off** on `main` (`protected: false`).  
2. **Stripe not configured** — payment / webhook / refund paths untested in production.  
3. **SMTP unset** on live — guest order email / grant-link delivery may fail; tester should not assume email magic links work until SMTP is set.  
4. **Orphan Node ports** (`3060`, `3088`, many `307x`) still listening on localhost beside **3089**. Public site uses 3089; orphans are ops hygiene / confusion risk.  
5. **Demo JSON file** still on disk under runtime `.data/`.  
6. **CSP `unsafe-eval` / `unsafe-inline`** — common for Next, still a finding.  
7. **Guest reviews** accept unauthenticated POST (moderated) — spam surface; rate limit added in follow-up.  
8. **Admin MFA step-up rate limits** were missing on live until follow-up deploy.  
9. **Single-node rate-limit file** — not shared across multiple Node workers.  
10. **Seed admin password** exists as env — strength/rotation not proven by this agent.  
11. **No destructive/auth-bypass pentest** was run against production (master-plan forbidden).  

---

## Follow-up code (this handoff branch)

- Rate-limit admin MFA verify, setup-complete, and MFA manage actions.  
- Rate-limit review submissions.  
- Write rate-limit store as mode `0600`.  

Until that PR is merged **and** redeployed past current live standalone, items 6–8 above still apply to the live site the tester will hit.

---

## Owner checklist before / during tester engagement

- [ ] Enable GitHub branch protection on `main` (CI required).  
- [ ] Confirm admin password rotated; MFA enrolled for owner/admin.  
- [ ] Decide SMTP: configure or tell tester email flows are out of scope.  
- [ ] Decide Stripe: configure webhook + keys or mark payments out of scope.  
- [ ] Kill or document orphan listeners; keep only intended app port.  
- [ ] Remove or ignore `garmentloop-store.json` on prod disk.  
- [ ] Merge + deploy MFA/review rate-limit follow-up before tester deep-dives auth.  
- [ ] Share **scope** with tester: guest COD must keep working; no DoS load tests.  

Register: `docs/security/MASTER-THREAT-REGISTER.md`  
Prior closeout: `docs/security/GAR91-SECURITY-CHECKBOX-PERFECT-CLOSEOUT.md` (code gate) — this document overrides overconfident “perfect” language for tester handoff.
