# Cursor Security Instructions — GarmentLoop

Use these rules on future security or commerce changes.

## Always

1. Inspect actual code before claiming a vulnerability or applying a checklist item.
2. Preserve guest checkout, COD (PK), auth checkout, roles, coupons, inventory, returns/reviews.
3. Never deploy, SSH to cPanel, hit https://garmentloop.com for attacks, or use live Stripe/refunds/bulk email from an agent session without explicit owner approval.
4. Never print or commit secrets. `.env.example` placeholders only.
5. Prefer small, evidence-based remediations with tests.
6. Ask before destructive migrations or irreversible business behaviour changes.

## Patterns to keep

- Server recalculation of money and stock
- `requireAdmin(permission)` on admin APIs
- `authorizeOrderAccess` + `publicOrderView` for order APIs
- `publicCustomer` for any customer JSON
- Enrollment proof for existing commerce customers
- Fail closed when DB configured and production
- Rate limits on auth and checkout (upgrade to shared store if multi-node)
- Seal TOTP secrets; do not log OTP/TOTP material

## Anti-patterns

- Trusting client prices/roles/userIds
- Returning full `Customer` / `AdminUser` records to the browser
- Silently writing demo state when production DB fails
- Disabling MFA/rate limits “to make tests pass”
- Open redirects or unbounded SSRF fetches (address suggest already pinned to Photon)

## Docs to update when changing security

- `security/MASTER-THREAT-REGISTER.md`
- `security/GARMENTLOOP-SECURITY-AUDIT.md` (append finding)
- `security/FINAL-SECURITY-IMPLEMENTATION-REPORT.md` (when closing a hardening wave)
