# Security Test Plan

## Principles

- Local / demo store only — never production, never live Stripe refunds, never real customer data.
- Prefer deterministic fixtures via in-memory platform state.
- Record baseline lint failures separately from security regressions.

## Automated suites (`npm test`)

| Suite | Covers |
| --- | --- |
| `rate-limit.test.ts` | Sliding window block + remaining |
| `card-demo` | Production rejection of `card_demo` |
| `db-policy` | Production fail-closed unless opt-in |
| `adminMfaRequiredByPolicy` | Prod default on; explicit off |
| `safe-equal` | Timing-safe token/email compare |
| `publicCustomer` | Secret stripping |
| `secretBox` | Seal/open + legacy plaintext |
| `security-auth.test.ts` | Role matrix; enroll proof after COD checkout; open enroll for new email |

## Manual / exploratory (local)

1. Guest COD checkout → order page with `?t=` → receipt shows.
2. Without token, email lookup works; hammering should 429.
3. Account login for that email without proof → proof step; with order+token → enroll QR.
4. `/api/account` while logged in → JSON has `totpEnabled` but no `totpSecret`.
5. Admin login without MFA in production mode → forced setup when policy on.
6. Staff session cannot hit `/api/admin/users`.
7. With fake `DATABASE_URL` and `NODE_ENV=production`, mutating routes should 503 (optional local drill).

## Commands

```bash
npm test
npx tsc --noEmit
npm run build
npm run lint   # known pre-existing UI hook errors
```

## Results (this PR)

| Command | Result |
| --- | --- |
| `npm test` | **10/10 pass** |
| `npx tsc --noEmit` | **pass** |
| `npm run build` | **pass** |
| `npm run lint` | **pre-existing failures** (unrelated `set-state-in-effect`) |
| `npm audit` | drizzle high **cleared** via 0.45.4; tooling critical residual |

## Not tested here

- Live garmentloop.com
- Multi-instance race on stock
- Real Stripe webhooks / refunds
- cPanel Apache header injection of `X-Forwarded-Proto`
