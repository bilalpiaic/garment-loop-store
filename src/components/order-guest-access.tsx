"use client";

import { useState } from "react";
import { toast } from "sonner";
import { OrderReceipt } from "@/components/order-receipt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Order } from "@/lib/order-model";

/**
 * SEC-011 / SEC-019 guest recovery:
 * - Paste confirmation token (from email / prior session) → cookie session
 * - Or request a fresh short-lived email link (uniform non-enumerating response)
 */
export function OrderGuestAccess({
  orderNumber,
  recordPurchase = false,
  whatsappNumber = "",
  siteName = "GarmentLoop",
  autoOpenWhatsApp = false,
}: {
  orderNumber: string;
  recordPurchase?: boolean;
  whatsappNumber?: string;
  siteName?: string;
  autoOpenWhatsApp?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);

  async function onTokenSubmit(formData: FormData) {
    const token = String(formData.get("token") ?? "").trim();
    if (!token) return;
    setPending(true);
    try {
      const session = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/session`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!session.ok) {
        const data = (await session.json()) as { error?: string };
        toast.error(data.error ?? "That confirmation token did not work.");
        return;
      }
      const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, {
        headers: { "x-order-token": token },
      });
      const data = (await response.json()) as { error?: string; order?: Order };
      if (!response.ok || !data.order) {
        toast.error(data.error ?? "We could not open that order.");
        return;
      }
      setOrder(data.order);
      try {
        sessionStorage.setItem(`garmentloop-order:${orderNumber}`, JSON.stringify(data.order));
      } catch {
        /* ignore */
      }
    } catch {
      toast.error("Network error.");
    } finally {
      setPending(false);
    }
  }

  async function onResend(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    if (!email) return;
    setPending(true);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/lookup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Could not send a link right now.");
        return;
      }
      toast.success(
        data.message ??
          "If that order exists for this email, we sent a fresh access link. Check your inbox.",
      );
    } catch {
      toast.error("Network error.");
    } finally {
      setPending(false);
    }
  }

  if (order) {
    return (
      <OrderReceipt
        order={order}
        recordPurchase={recordPurchase}
        whatsappNumber={whatsappNumber}
        siteName={siteName}
        autoOpenWhatsApp={autoOpenWhatsApp}
      />
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-10 px-4 py-16">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Order access</p>
        <h1 className="mt-2 font-serif text-4xl">Open order {orderNumber}</h1>
        <p className="mt-3 text-muted-foreground">
          Prefer the confirmation link from your email. You can also paste the access token from
          that message, or request a fresh short-lived link.
        </p>
      </div>

      <form action={onTokenSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="order-token">Access token</Label>
          <Input
            id="order-token"
            name="token"
            type="text"
            autoComplete="off"
            required
            className="h-11 font-mono text-sm"
            placeholder="From your confirmation email"
          />
        </div>
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending ? "Checking…" : "View order"}
        </Button>
      </form>

      <form action={onResend} className="space-y-4 border-t border-border/60 pt-8">
        <p className="text-sm text-muted-foreground">
          Lost the link? Enter the checkout email. We only send mail when it matches — the
          response never reveals whether the order exists.
        </p>
        <div className="space-y-2">
          <Label htmlFor="order-email">Checkout email</Label>
          <Input id="order-email" name="email" type="email" required className="h-11" />
        </div>
        <Button type="submit" variant="outline" disabled={pending} className="w-full sm:w-auto">
          {pending ? "Sending…" : "Email me a fresh link"}
        </Button>
      </form>
    </div>
  );
}

/** @deprecated Prefer OrderGuestAccess */
export { OrderGuestAccess as OrderEmailLookup };
