# WhatsApp order notify (free path)

## What we ship

**No WhatsApp Business API / Twilio / Cloud API keys.** Silent push-to-phone without a user click requires paid Cloud API — this store does **not** add that. After checkout, the confirmation page builds free `https://wa.me/<digits>?text=…` deep links:

1. **Owner notify** → chat to the store / owner number with a rich order summary (buyer name/phone, items, totals, order id, payment).
2. **Customer thank-you** → chat to the phone the buyer entered at checkout with a thank-you + order summary.

On first confirmation view after place-order (`recordPurchase`), the page **auto-opens** those links once (session-guarded; owner first, then customer). Pop-up blockers may require using the buttons. The buyer (or staff) still taps **Send** in WhatsApp.

If the store WhatsApp number is empty (or the demo placeholder `923001234567`), the owner CTA is **hidden**. If the checkout phone is missing, the customer thank-you CTA is **hidden**.

## Where the owner number lives

Editable in Admin (preferred):

- **Settings → WhatsApp**
- **Navbar & Footer → WhatsApp**

Both sync into MySQL/Neon `platform_state` (`settings.whatsapp` + `settings.chrome.footerWhatsapp`).

### cPanel / env fallback (optional)

| Name | Purpose |
| --- | --- |
| `WHATSAPP_OWNER_PHONE` | Owner/store digits (country code, digits only). Used when Admin settings are empty. |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Legacy public fallback (same digits). Prefer `WHATSAPP_OWNER_PHONE` or Admin Settings. |

Example: `WHATSAPP_OWNER_PHONE=923001112223`

Resolution order: Admin settings → chrome footer → `WHATSAPP_OWNER_PHONE` → `NEXT_PUBLIC_WHATSAPP_NUMBER`.
