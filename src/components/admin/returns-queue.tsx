"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type { ReturnRequest } from "@/lib/commerce-types";
import { formatDateTime } from "@/lib/admin-nav";

function ReturnActions({
  item,
  pending,
  onAct,
}: {
  item: ReturnRequest;
  pending: boolean;
  onAct: (action: "approve" | "reject" | "restock" | "refund", adminNote?: string) => void;
}) {
  const [adminNote, setAdminNote] = useState(item.adminNote ?? "");
  return (
    <div className="mt-4 space-y-2">
      <Textarea
        rows={2}
        value={adminNote}
        onChange={(event) => setAdminNote(event.target.value)}
        placeholder="Admin note (optional)"
      />
      <div className="flex flex-wrap gap-2">
        {item.status === "requested" ? (
          <>
            <Button size="sm" disabled={pending} onClick={() => onAct("approve", adminNote)}>
              Approve + restock
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => onAct("reject", adminNote)}
            >
              Reject
            </Button>
          </>
        ) : null}
        {item.status === "approved" || item.status === "received" ? (
          <Button size="sm" disabled={pending} onClick={() => onAct("restock", adminNote)}>
            Restock inventory
          </Button>
        ) : null}
        {item.status === "restocked" || item.status === "approved" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => onAct("refund", adminNote)}
          >
            Refund (Stripe if charged)
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ReturnsQueue({ returns }: { returns: ReturnRequest[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function createReturn(formData: FormData) {
    setPending(true);
    try {
      const response = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: String(formData.get("orderNumber") ?? "").trim(),
          reason: String(formData.get("reason") ?? "").trim(),
          reasonCode: String(formData.get("reasonCode") ?? "") || undefined,
          type: String(formData.get("type") ?? "") || undefined,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Could not create RMA.");
        return;
      }
      toast.success("Return request created");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function act(
    id: string,
    action: "approve" | "reject" | "restock" | "refund",
    adminNote?: string,
  ) {
    const target = returns.find((item) => item.id === id);
    const response = await fetch("/api/returns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, adminNote: adminNote || undefined }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      toast.error(data.error ?? "Could not update return.");
      return;
    }
    if (action === "refund" && target) {
      // Full-transaction refund (no items array) so GA4 matches purchase item_ids.
      const { trackRefund } = await import("@/lib/analytics");
      void trackRefund(target.orderNumber);
    }
    toast.success(`Return ${action}d`);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <form action={createReturn} className="max-w-xl space-y-3 admin-card p-5">
        <h2 className="font-serif text-2xl">Open RMA</h2>
        <div className="space-y-2">
          <Label htmlFor="orderNumber">Order number</Label>
          <Input id="orderNumber" name="orderNumber" className="h-10" placeholder="GL-0001" required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <select id="type" name="type" defaultValue="return" className="h-10 w-full rounded-lg border px-3 text-sm">
              <option value="return">Return</option>
              <option value="exchange">Exchange</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reasonCode">Reason code</Label>
            <select id="reasonCode" name="reasonCode" defaultValue="other" className="h-10 w-full rounded-lg border px-3 text-sm">
              <option value="size_fit">Size / fit</option>
              <option value="damaged">Damaged</option>
              <option value="wrong_item">Wrong item</option>
              <option value="changed_mind">Changed mind</option>
              <option value="quality">Quality</option>
              <option value="exchange">Exchange</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reason">Reason</Label>
          <Textarea id="reason" name="reason" rows={3} required />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create return request"}
        </Button>
      </form>

      {returns.length === 0 ? (
        <p className="text-sm text-muted-foreground">No return requests yet.</p>
      ) : (
        <ul className="space-y-4">
          {returns.map((item) => (
            <li key={item.id} className="admin-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {item.id} · {item.orderNumber}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.customerName} · {item.customerEmail} · {formatDateTime(item.createdAt)}
                    {item.source ? ` · via ${item.source}` : ""}
                    {item.reasonCode ? ` · ${item.reasonCode}` : ""}
                    {item.type ? ` · ${item.type}` : ""}
                  </p>
                </div>
                <Badge variant="secondary" className="capitalize">
                  {item.status}
                </Badge>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{item.reason}</p>
              {item.adminNote ? (
                <p className="mt-2 text-sm">
                  <span className="font-medium">Admin note:</span> {item.adminNote}
                </p>
              ) : null}
              <ul className="mt-2 text-sm">
                {item.items.map((line) => (
                  <li key={line.variantId}>
                    {line.productTitle} ×{line.quantity}
                  </li>
                ))}
              </ul>
              <ReturnActions
                item={item}
                pending={pending}
                onAct={(action, adminNote) => act(item.id, action, adminNote)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
