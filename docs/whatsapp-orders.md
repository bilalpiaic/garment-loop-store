# WhatsApp order notify (free path)

## What we ship

**No WhatsApp Business API / Twilio.** After checkout, the confirmation page builds a `https://wa.me/<storeDigits>?text=…` deep link with a **rich prefilled order summary** (customer name/phone/email/address, order id, line items, totals, payment method).

1. The buyer (or staff) opens **Continue on WhatsApp**.
2. WhatsApp opens a chat **to the store’s configured number** with the message ready.
3. Sending that message notifies the owner — same UX as a manual forward, zero paid API.

On first confirmation view after place-order (`recordPurchase`), the page also **auto-opens** that link once (session-guarded) so the notify step is hard to miss. Pop-up blockers may require using the button.

If the store WhatsApp number is empty (or the demo placeholder `923001234567`), the CTA is **hidden**.

## Where the number lives

Editable in Admin:

- **Settings → WhatsApp**
- **Navbar & Footer → WhatsApp**

Both sync into MySQL/Neon `platform_state` (`settings.whatsapp` + `settings.chrome.footerWhatsapp`). Optional env fallback: `NEXT_PUBLIC_WHATSAPP_NUMBER`.
