# GarmentLoop — Admin Spec

## Auth

- Staff/Owner/Admin: `/admin/login` via **Google (Gmail) OAuth + authenticator TOTP**. First owner is still seeded with `ADMIN_EMAIL` + `ADMIN_PASSWORD` for bootstrap — **do not display passwords on the login page**.
- **Owner allowlist:** desk factor-1 only succeeds when the Google (or emergency password) email is on `OWNER_EMAIL` / `ADMIN_ALLOWED_EMAILS` / `ADMIN_EMAIL`. Non-allowlisted accounts get a generic failure (no enumeration). Production fails closed if none of those env vars are set.
- Password desk login is disabled in production (override only with `ADMIN_ALLOW_PASSWORD_LOGIN=1`; still allowlist + MFA).
- Shoppers: `/account/login` via **Google (Gmail) OAuth** (no staff TOTP) or authenticator TOTP. Same `GOOGLE_CLIENT_*` as desk; separate redirect `/api/auth/oauth/google/callback`. Customer Google is **not** gated by the desk allowlist.
- Production: `ADMIN_MFA_REQUIRED` defaults on so owner/admin/staff enroll and verify TOTP.

## Roles (RBAC)

| Role | Access |
| --- | --- |
| Owner | Full CRUD including Users |
| Admin | Catalog, orders, customers, discounts, content, settings — not Users |
| Staff | Dashboard, orders (manage), inventory, customers (view) |

## Sidebar

Dashboard · Orders · Returns · Circular · Products · Reviews · Inventory · Categories · Collections · Customers · Analytics · Discounts · **Content** · Users · **Audit log** · **Security** · Settings

Mobile: full nav via Menu (not a truncated 5-link strip).

## Owner CRUD (works on demo store, cPanel MySQL, or Neon)

All mutations go through `platform.ts` → `mutate` → MySQL `platform_state` when `MYSQL_*` / mysql `DATABASE_URL` is set.

| Module | Create | Read | Update | Delete/Archive | Bulk / extras |
| --- | --- | --- | --- | --- | --- |
| Products + variants | Yes | Yes | Yes (images, prices, stock, publish/draft) | Archive (all with products.manage); **Owner hard Delete** (confirm; removes from MySQL `platform_state` + `inventory`) | Bulk publish/draft/archive; stock syncs inventory movements; CSV import/export |
| Categories | Yes | Yes | Yes | Delete | Audited |
| Collections | Yes | Yes | Yes + **assign products** | Delete | Audited |
| Inventory | — | Yes + movements | Adjust qty + reason | — | Low-stock filter |
| Orders | — | List/detail + filters | Status, payment, tracking, notes; cancel restocks | — | Bulk status |
| Customers | — | List/profile + orders | Notes, tags, name, phone (owner/admin) | Anonymize (GDPR) | Audited; addresses CRUD |
| Discounts | Yes | Yes | Yes (inline) | Delete | Audited |
| Reviews / Q&A | — | Queue | Approve/reject + reply/answer | Delete | Audited |
| Returns/RMA | Admin open RMA | Queue | Approve (+restock), reject, restock, refund | — | Audited; Stripe PI reverse when configured; COD/bank soft-local |
| Content pages | Yes | Yes | Edit About/Sustainability/FAQ/Policies | Delete | MySQL platform_state |
| Users | Invite/create | Yes | Role / profile / activate | Delete non-owner (block last owner) | Owner-only |
| Settings | — | Persistence/Stripe/email status | Store settings + warehouses | Remove warehouse (keep ≥1) | Shows **MySQL / Neon / demo** mode |
| Analytics | — | Revenue, status breakdown, queues, top products | — | — | Links into filtered admin lists |
| Circular | Admin create | Take-backs / repairs / subscriptions | Status + notes | Delete | Audited |
| Dashboard | — | KPIs | — | — | Cards link to filtered lists |

## CSV import / MFA / audit

- **CSV:** `/admin/products/import` — validate → preview → commit (owner/admin). Export via `/api/admin/products/export`.
- **MFA:** TOTP on `/admin/security`. Login challenges when enrolled. `ADMIN_MFA_REQUIRED=1` (prod default) forces owner/admin/staff enroll+verify after Google (or emergency password).
- **Audit:** `/admin/audit` lists who/what/when for admin mutations (products, inventory, orders, users, settings, CSV, categories, collections, discounts, customers, content, reviews, returns, circular).

## Deferred (Phase 2+)

Carrier label print (API stub 501), multi-warehouse, Ctrl+K command palette, saved views, homepage block CMS scheduling.

## Seeds

Set `ADMIN_EMAIL` / `ADMIN_PASSWORD` in private env for the first owner. Sample orders + pending review on first boot in demo mode. No hardcoded admin/staff passwords in source.
