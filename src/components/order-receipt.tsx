"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { taxLabel } from "@/lib/tax";
import { whatsappOrderNotifyLink, type Order } from "@/lib/order-model";
import { PurchaseTracker } from "@/components/analytics/purchase-tracker";

export function OrderReceipt({
  order,
  emailNote,
  recordPurchase = false,
  whatsappNumber = "",
  siteName = "GarmentLoop",
  autoOpenWhatsApp = false,
}: {
  order: Order;
  emailNote?: string;
  /** Only true on post-checkout confirmation — never on account order history. */
  recordPurchase?: boolean;
  /** Store WhatsApp digits from platform settings (Settings / Navbar & Footer). */
  whatsappNumber?: string;
  /** Chrome / Settings store name for WhatsApp + receipt copy. */
  siteName?: string;
  /** After checkout success, open the owner-notify wa.me link once. */
  autoOpenWhatsApp?: boolean;
}) {
  const brand = siteName.trim() || "GarmentLoop";
  const wa = whatsappOrderNotifyLink(order, whatsappNumber, brand);

  useEffect(() => {
    if (!autoOpenWhatsApp || !wa || !recordPurchase) return;
    const key = `garmentloop-wa-opened:${order.orderNumber}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* still attempt open */
    }
    const handle = window.setTimeout(() => {
      window.open(wa, "_blank", "noopener,noreferrer");
    }, 400);
    return () => window.clearTimeout(handle);
  }, [autoOpenWhatsApp, wa, recordPurchase, order.orderNumber]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      {recordPurchase ? <PurchaseTracker order={order} /> : null}
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
        {order.paymentStatus === "paid" || order.status === "confirmed" ? "Confirmed" : "Received"}
      </p>
      <h1 className="mt-2 font-serif text-4xl">Thank you, {order.customer.fullName.split(" ")[0]}.</h1>
      <p className="mt-3 text-muted-foreground">
        Order <span className="font-medium text-foreground">{order.orderNumber}</span> is{" "}
        {order.status}
        {order.paymentStatus === "pending" ? " · payment pending" : ""}. We will email{" "}
        {order.customer.email}
        {wa ? " and follow up on WhatsApp." : "."}
      </p>
      {emailNote ? <p className="mt-2 text-xs text-muted-foreground">{emailNote}</p> : null}
      {wa && recordPurchase ? (
        <p className="mt-3 rounded-lg border border-olive/30 bg-secondary/40 px-4 py-3 text-sm text-muted-foreground">
          Notify the store: tap{" "}
          <span className="font-medium text-foreground">Continue on WhatsApp</span> to send this
          order summary to {brand} (prefilled message — review and send). No paid WhatsApp API
          required.
        </p>
      ) : null}
      <div className="mt-8 rounded-xl border p-5 text-sm">
        <div className="flex justify-between">
          <span>Payment</span>
          <span className="capitalize">
            {order.paymentMethod.replace("_", " ")} · {order.paymentStatus}
          </span>
        </div>
        <div className="mt-2 flex justify-between">
          <span>Delivery to</span>
          <span className="text-right">
            {order.customer.area}, {order.customer.city}
          </span>
        </div>
        {order.shippingLabel ? (
          <div className="mt-2 flex justify-between">
            <span>Shipping</span>
            <span className="text-right">{order.shippingLabel}</span>
          </div>
        ) : null}
        <ul className="mt-4 space-y-2 border-t pt-4">
          {order.items.map((item) => (
            <li key={item.variantId} className="flex justify-between gap-3">
              <span>
                {item.productTitle}
                <span className="block text-xs text-muted-foreground">
                  {item.color} · {item.size} · ×{item.quantity}
                </span>
              </span>
              <span>{formatMoney(item.totalPkr, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1 border-t pt-4">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotalPkr, order.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span>{order.shippingLabel ?? "Shipping"}</span>
            <span>
              {order.shippingPkr === 0 ? "Free" : formatMoney(order.shippingPkr, order.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{taxLabel(order.customer.country)}</span>
            <span>
              {!order.taxPkr ? "—" : formatMoney(order.taxPkr, order.currency)}
            </span>
          </div>
          {!order.taxPkr &&
          order.customer.country !== "PK" &&
          !["AE", "SA", "QA", "KW", "BH", "OM"].includes(order.customer.country) ? (
            <p className="text-xs text-muted-foreground">
              Import duties or VAT may apply on arrival for international deliveries.
            </p>
          ) : null}
          {order.discountPkr ? (
            <div className="flex justify-between text-muted-foreground">
              <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
              <span>-{formatMoney(order.discountPkr, order.currency)}</span>
            </div>
          ) : null}
          <div className="flex justify-between pt-2 font-medium">
            <span>Total</span>
            <span>{formatMoney(order.totalPkr, order.currency)}</span>
          </div>
        </div>
        {order.paymentMethod === "bank_transfer" ? (
          <p className="mt-4 text-muted-foreground">
            Transfer to {brand} (demo IBAN PK00 GARL 0000 0000 0000) using the order number as
            reference. We confirm packing once funds clear.
          </p>
        ) : null}
        {order.paymentMethod === "stripe" && order.paymentStatus === "pending" ? (
          <p className="mt-4 text-muted-foreground">
            Complete payment in Stripe if you were not redirected. This page updates once payment is
            confirmed.
          </p>
        ) : null}
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {wa ? (
          <Button
            className="h-11 w-full px-6 sm:w-auto"
            render={<a href={wa} target="_blank" rel="noreferrer" />}
          >
            Continue on WhatsApp
          </Button>
        ) : null}
        <Button
          variant="outline"
          className="h-11 w-full px-6 sm:w-auto"
          render={<Link href="/shop" />}
        >
          Continue shopping
        </Button>
      </div>
    </div>
  );
}
