"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime, formatPkr } from "@/lib/admin-nav";
import type {
  CircularSubscription,
  RepairRequest,
  TakeBackRequest,
} from "@/lib/commerce-types";

const TAKE_BACK_STATUSES = [
  "requested",
  "scheduled",
  "received",
  "credited",
  "rejected",
  "completed",
] as const;

const REPAIR_STATUSES = [
  "requested",
  "quoted",
  "scheduled",
  "in_progress",
  "ready",
  "completed",
  "cancelled",
] as const;

const SUB_STATUSES = ["pending", "active", "paused", "cancelled", "past_due"] as const;

export function CircularQueues({
  takeBacks,
  repairs,
  subscriptions,
}: {
  takeBacks: TakeBackRequest[];
  repairs: RepairRequest[];
  subscriptions: CircularSubscription[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function patch(path: string, body: Record<string, unknown>, key: string) {
    setPending(key);
    try {
      const response = await fetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Update failed.");
        return;
      }
      toast.success("Updated");
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  async function remove(path: string, id: string, key: string) {
    if (!window.confirm("Delete this record permanently?")) return;
    setPending(key);
    try {
      const response = await fetch(`${path}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Delete failed.");
        return;
      }
      toast.success("Deleted");
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-2xl">Take-backs</h2>
          <p className="text-sm text-muted-foreground">
            Schedule pickup, set credit estimates, and close the loop.
          </p>
        </div>
        <form
          className="grid gap-3 admin-card p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void (async () => {
              setPending("tb-create");
              try {
                const response = await fetch("/api/circular/take-backs", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    customerName: String(form.get("customerName") ?? ""),
                    customerEmail: String(form.get("customerEmail") ?? ""),
                    phone: String(form.get("phone") ?? "") || undefined,
                    address: String(form.get("address") ?? "") || undefined,
                    city: String(form.get("city") ?? "") || undefined,
                    items: [
                      {
                        description: String(form.get("description") ?? ""),
                        condition: String(form.get("condition") ?? "good"),
                        quantity: Number(form.get("quantity") ?? 1),
                      },
                    ],
                  }),
                });
                const data = (await response.json()) as { error?: string };
                if (!response.ok) toast.error(data.error ?? "Could not create take-back.");
                else {
                  toast.success("Take-back created");
                  event.currentTarget.reset();
                  router.refresh();
                }
              } finally {
                setPending(null);
              }
            })();
          }}
        >
          <Input name="customerName" className="h-9" placeholder="Customer name" required />
          <Input name="customerEmail" type="email" className="h-9" placeholder="Email" required />
          <Input name="phone" className="h-9" placeholder="Phone" />
          <Input name="city" className="h-9" placeholder="City" />
          <Input name="address" className="h-9 md:col-span-2" placeholder="Pickup address" />
          <Input name="description" className="h-9" placeholder="Garment description" required />
          <div className="flex gap-2">
            <select name="condition" defaultValue="good" className="h-9 flex-1 rounded-md border px-2 text-sm">
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="worn">Worn</option>
              <option value="damaged">Damaged</option>
            </select>
            <Input name="quantity" type="number" min={1} defaultValue={1} className="h-9 w-20" />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" size="sm" disabled={pending === "tb-create"}>
              {pending === "tb-create" ? "Creating…" : "Create take-back"}
            </Button>
          </div>
        </form>
        {takeBacks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No take-back requests yet.</p>
        ) : (
          <ul className="space-y-4">
            {takeBacks.map((item) => (
              <li key={item.id} className="admin-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.id}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.customerName} · {item.customerEmail} · {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {item.status}
                  </Badge>
                </div>
                <ul className="mt-3 text-sm text-muted-foreground">
                  {item.items.map((line, index) => (
                    <li key={`${line.description}-${index}`}>
                      {line.description} · {line.condition} · ×{line.quantity}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select
                      className="flex h-9 rounded-lg border border-input bg-background px-2 text-sm"
                      defaultValue={item.status}
                      onChange={(event) =>
                        void patch(
                          "/api/circular/take-backs",
                          { id: item.id, status: event.target.value },
                          `tb-status-${item.id}`,
                        )
                      }
                      disabled={pending === `tb-status-${item.id}`}
                    >
                      {TAKE_BACK_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      const credit = Number(form.get("credit") ?? 0);
                      void patch(
                        "/api/circular/take-backs",
                        { id: item.id, creditEstimatePkr: credit, status: "credited" },
                        `tb-credit-${item.id}`,
                      );
                    }}
                  >
                    <div className="space-y-1">
                      <Label className="text-xs">Credit PKR</Label>
                      <Input
                        name="credit"
                        type="number"
                        min={0}
                        defaultValue={item.creditEstimatePkr ?? 0}
                        className="h-9 w-28"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={pending === `tb-credit-${item.id}`}>
                      Set credit
                    </Button>
                  </form>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending === `tb-del-${item.id}`}
                    onClick={() => remove("/api/circular/take-backs", item.id, `tb-del-${item.id}`)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-2xl">Repairs</h2>
          <p className="text-sm text-muted-foreground">Quote, schedule, and mark atelier progress.</p>
        </div>
        <form
          className="grid gap-3 admin-card p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void (async () => {
              setPending("rp-create");
              try {
                const response = await fetch("/api/circular/repairs", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    customerName: String(form.get("customerName") ?? ""),
                    customerEmail: String(form.get("customerEmail") ?? ""),
                    phone: String(form.get("phone") ?? "") || undefined,
                    garmentDescription: String(form.get("garmentDescription") ?? ""),
                    issue: String(form.get("issue") ?? ""),
                    preferredDate: String(form.get("preferredDate") ?? "") || undefined,
                  }),
                });
                const data = (await response.json()) as { error?: string };
                if (!response.ok) toast.error(data.error ?? "Could not create repair.");
                else {
                  toast.success("Repair created");
                  event.currentTarget.reset();
                  router.refresh();
                }
              } finally {
                setPending(null);
              }
            })();
          }}
        >
          <Input name="customerName" className="h-9" placeholder="Customer name" required />
          <Input name="customerEmail" type="email" className="h-9" placeholder="Email" required />
          <Input name="phone" className="h-9" placeholder="Phone" />
          <Input name="preferredDate" type="date" className="h-9" />
          <Input
            name="garmentDescription"
            className="h-9 md:col-span-2"
            placeholder="Garment description"
            required
          />
          <Input name="issue" className="h-9 md:col-span-2" placeholder="Issue" required />
          <div className="md:col-span-2">
            <Button type="submit" size="sm" disabled={pending === "rp-create"}>
              {pending === "rp-create" ? "Creating…" : "Create repair"}
            </Button>
          </div>
        </form>
        {repairs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No repair requests yet.</p>
        ) : (
          <ul className="space-y-4">
            {repairs.map((item) => (
              <li key={item.id} className="admin-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.id}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.customerName} · {item.customerEmail} · {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {item.status.replaceAll("_", " ")}
                  </Badge>
                </div>
                <p className="mt-3 text-sm">{item.garmentDescription}</p>
                <p className="text-sm text-muted-foreground">{item.issue}</p>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select
                      className="flex h-9 rounded-lg border border-input bg-background px-2 text-sm"
                      defaultValue={item.status}
                      onChange={(event) =>
                        void patch(
                          "/api/circular/repairs",
                          { id: item.id, status: event.target.value },
                          `rp-status-${item.id}`,
                        )
                      }
                      disabled={pending === `rp-status-${item.id}`}
                    >
                      {REPAIR_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      void patch(
                        "/api/circular/repairs",
                        {
                          id: item.id,
                          quotePkr: Number(form.get("quote") ?? 0),
                          appointmentAt: String(form.get("appointment") ?? "") || undefined,
                          status: "quoted",
                        },
                        `rp-quote-${item.id}`,
                      );
                    }}
                  >
                    <div className="space-y-1">
                      <Label className="text-xs">Quote PKR</Label>
                      <Input
                        name="quote"
                        type="number"
                        min={0}
                        defaultValue={item.quotePkr ?? 0}
                        className="h-9 w-28"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Appointment</Label>
                      <Input
                        name="appointment"
                        type="datetime-local"
                        defaultValue={item.appointmentAt?.slice(0, 16) ?? ""}
                        className="h-9"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={pending === `rp-quote-${item.id}`}>
                      Save quote
                    </Button>
                  </form>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending === `rp-del-${item.id}`}
                    onClick={() => remove("/api/circular/repairs", item.id, `rp-del-${item.id}`)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-2xl">Subscriptions</h2>
          <p className="text-sm text-muted-foreground">
            Care / Repair+ / Recycle Loop memberships (Stripe or mock).
          </p>
        </div>
        <form
          className="grid gap-3 admin-card p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void (async () => {
              setPending("sub-create");
              try {
                const response = await fetch("/api/circular/subscriptions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    customerName: String(form.get("customerName") ?? ""),
                    customerEmail: String(form.get("customerEmail") ?? ""),
                    planId: String(form.get("planId") ?? ""),
                    mock: true,
                  }),
                });
                const data = (await response.json()) as { error?: string };
                if (!response.ok) toast.error(data.error ?? "Could not create subscription.");
                else {
                  toast.success("Subscription created");
                  event.currentTarget.reset();
                  router.refresh();
                }
              } finally {
                setPending(null);
              }
            })();
          }}
        >
          <Input name="customerName" className="h-9" placeholder="Customer name" required />
          <Input name="customerEmail" type="email" className="h-9" placeholder="Email" required />
          <select name="planId" defaultValue="care" className="h-9 rounded-md border px-2 text-sm md:col-span-2">
            <option value="care">Care</option>
            <option value="repair_plus">Repair+</option>
            <option value="recycle_loop">Recycle Loop</option>
          </select>
          <div className="md:col-span-2">
            <Button type="submit" size="sm" disabled={pending === "sub-create"}>
              {pending === "sub-create" ? "Creating…" : "Create mock subscription"}
            </Button>
          </div>
        </form>
        {subscriptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No circular subscriptions yet.</p>
        ) : (
          <ul className="space-y-4">
            {subscriptions.map((item) => (
              <li key={item.id} className="admin-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {item.planName} · {item.id}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.customerName} · {item.customerEmail} · {formatDateTime(item.createdAt)} ·{" "}
                      {formatPkr(item.pricePkr)}/{item.billingInterval}
                      {item.mock ? " · mock" : ""}
                    </p>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {item.status}
                  </Badge>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select
                      className="flex h-9 rounded-lg border border-input bg-background px-2 text-sm"
                      defaultValue={item.status}
                      onChange={(event) =>
                        void patch(
                          "/api/circular/subscriptions",
                          { id: item.id, status: event.target.value },
                          `sub-${item.id}`,
                        )
                      }
                      disabled={pending === `sub-${item.id}`}
                    >
                      {SUB_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending === `sub-del-${item.id}`}
                    onClick={() =>
                      remove("/api/circular/subscriptions", item.id, `sub-del-${item.id}`)
                    }
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
