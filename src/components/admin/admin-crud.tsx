"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Product } from "@/lib/catalog";
import type { Role } from "@/lib/roles";
import { roleLabel } from "@/lib/roles";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-model";
import type { Discount } from "@/lib/identity";

export function ProductBulkTable({
  products,
  isOwner = false,
}: {
  products: {
    id: string;
    title: string;
    slug: string;
    category: string;
    status?: string;
    price: number;
    stock: number;
  }[];
  isOwner?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const allIds = products.map((product) => product.id);

  async function apply(status: "published" | "draft" | "archived") {
    if (selected.length === 0) {
      toast.error("Select at least one product.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected, status }),
      });
      const data = (await response.json()) as { error?: string; updated?: number };
      if (!response.ok) {
        toast.error(data.error ?? "Bulk update failed.");
        return;
      }
      toast.success(`Updated ${data.updated ?? selected.length} products.`);
      setSelected([]);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function archiveOne(id: string) {
    if (!window.confirm("Archive this product? It will be hidden from the storefront.")) return;
    const response = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) toast.error(data.error ?? "Could not archive.");
    else {
      toast.success("Archived.");
      router.refresh();
    }
  }

  async function hardDeleteOne(id: string, title: string) {
    if (
      !window.confirm(
        `Permanently delete “${title}”? This cannot be undone and removes it from MySQL.`,
      )
    ) {
      return;
    }
    const response = await fetch(`/api/admin/products/${id}?hard=1`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) toast.error(data.error ?? "Could not delete.");
    else {
      toast.success("Product deleted permanently.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => setSelected(selected.length === allIds.length ? [] : allIds)}
        >
          {selected.length === allIds.length ? "Clear selection" : "Select all"}
        </Button>
        <Button type="button" size="sm" disabled={pending} onClick={() => apply("published")}>
          Publish
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => apply("draft")}>
          Draft
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`Archive ${selected.length} selected product(s)?`)) return;
            void apply("archived");
          }}
        >
          Archive
        </Button>
        <span className="text-xs text-muted-foreground">{selected.length} selected</span>
      </div>
      <div className="admin-table-wrap">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 w-10" />
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className="border-t">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(product.id)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, product.id]
                          : current.filter((id) => id !== product.id),
                      )
                    }
                  />
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{product.title}</p>
                  <p className="text-xs text-muted-foreground">{product.slug}</p>
                </td>
                <td className="capitalize">{product.category}</td>
                <td>PKR {product.price.toLocaleString("en-PK")}</td>
                <td>{product.stock}</td>
                <td className="capitalize">{product.status ?? "published"}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <a href={`/admin/products/${product.id}`} className="underline underline-offset-4">
                    Edit
                  </a>
                  <button type="button" className="text-xs text-destructive" onClick={() => archiveOne(product.id)}>
                    Archive
                  </button>
                  {isOwner ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-destructive"
                      onClick={() => hardDeleteOne(product.id, product.title)}
                    >
                      Delete
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OrderBulkTable({
  orders,
}: {
  orders: {
    orderNumber: string;
    createdAt: string;
    customerName: string;
    city: string;
    totalPkr: number;
    paymentMethod: string;
    paymentStatus: string;
    status: string;
  }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [status, setStatus] = useState<OrderStatus>("processing");
  const [pending, setPending] = useState(false);

  async function apply() {
    if (selected.length === 0) {
      toast.error("Select at least one order.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/admin/orders/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumbers: selected, status }),
      });
      const data = (await response.json()) as { error?: string; updated?: number };
      if (!response.ok) {
        toast.error(data.error ?? "Bulk update failed.");
        return;
      }
      toast.success(`Updated ${data.updated ?? selected.length} orders.`);
      setSelected([]);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="h-9 rounded-md border px-2 text-sm capitalize"
          value={status}
          onChange={(event) => setStatus(event.target.value as OrderStatus)}
        >
          {ORDER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <Button type="button" size="sm" disabled={pending} onClick={apply}>
          Apply status to selected
        </Button>
        <span className="text-xs text-muted-foreground">{selected.length} selected</span>
      </div>
      <div className="admin-table-wrap">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 w-10" />
              <th>Order</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.orderNumber} className="border-t">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(order.orderNumber)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, order.orderNumber]
                          : current.filter((value) => value !== order.orderNumber),
                      )
                    }
                  />
                </td>
                <td className="px-4 py-3">
                  <a
                    href={`/admin/orders/${order.orderNumber}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {order.orderNumber}
                  </a>
                </td>
                <td>{order.createdAt}</td>
                <td>
                  {order.customerName}
                  <span className="block text-xs text-muted-foreground">{order.city}</span>
                </td>
                <td>PKR {order.totalPkr.toLocaleString("en-PK")}</td>
                <td className="capitalize">
                  {order.paymentMethod.replace("_", " ")} · {order.paymentStatus}
                </td>
                <td className="capitalize">{order.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">No orders match this filter.</p>
        ) : null}
      </div>
    </div>
  );
}

export function CollectionAssignForm({
  slug,
  products,
}: {
  slug: string;
  products: Product[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(() =>
    products.filter((product) => product.collections.includes(slug)).map((product) => product.id),
  );
  const [pending, setPending] = useState(false);
  const count = useMemo(() => selected.length, [selected]);

  async function save() {
    setPending(true);
    try {
      const response = await fetch("/api/admin/collections/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, productIds: selected }),
      });
      const data = (await response.json()) as { error?: string; count?: number };
      if (!response.ok) {
        toast.error(data.error ?? "Could not assign products.");
        return;
      }
      toast.success(`Collection now has ${data.count ?? count} products.`);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3 admin-card p-4">
      <p className="text-sm font-medium">Assign products · {count} selected</p>
      <div className="max-h-56 space-y-2 overflow-y-auto text-sm">
        {products.map((product) => (
          <label key={product.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected.includes(product.id)}
              onChange={(event) =>
                setSelected((current) =>
                  event.target.checked
                    ? [...current, product.id]
                    : current.filter((id) => id !== product.id),
                )
              }
            />
            <span>
              {product.title}
              <span className="ml-2 text-xs text-muted-foreground">{product.status ?? "published"}</span>
            </span>
          </label>
        ))}
      </div>
      <Button type="button" size="sm" disabled={pending} onClick={save}>
        {pending ? "Saving…" : "Save assignments"}
      </Button>
    </div>
  );
}

export function DiscountRowActions({ discount }: { discount: Discount }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  async function remove() {
    if (!window.confirm(`Delete discount “${discount.code}” permanently?`)) return;
    const response = await fetch(`/api/admin/discounts?id=${encodeURIComponent(discount.id)}`, {
      method: "DELETE",
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) toast.error(data.error ?? "Could not delete.");
    else {
      toast.success("Discount deleted.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-2 text-right">
      <div className="flex justify-end gap-3">
        <button type="button" className="text-xs underline underline-offset-4" onClick={() => setEditing((v) => !v)}>
          {editing ? "Hide" : "Edit"}
        </button>
        <button type="button" className="text-xs text-destructive" onClick={remove}>
          Delete
        </button>
      </div>
      {editing ? (
        <div className="text-left">
          {/* Inline edit uses shared DiscountForm via page re-render pattern */}
          <DiscountInlineEdit discount={discount} onDone={() => setEditing(false)} />
        </div>
      ) : null}
    </div>
  );
}

function DiscountInlineEdit({ discount, onDone }: { discount: Discount; onDone: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function onSubmit(formData: FormData) {
    setPending(true);
    try {
      const expiresRaw = String(formData.get("expiresAt") ?? "").trim();
      const expiresAt = expiresRaw
        ? (() => {
            const parsed = new Date(expiresRaw);
            return Number.isNaN(parsed.getTime()) ? expiresRaw : parsed.toISOString();
          })()
        : undefined;
      const response = await fetch("/api/admin/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: discount.id,
          code: String(formData.get("code") ?? ""),
          description: String(formData.get("description") ?? ""),
          type: String(formData.get("type")),
          value: Number(formData.get("value")),
          minOrderPkr: formData.get("minOrderPkr") ? Number(formData.get("minOrderPkr")) : undefined,
          usageLimit: formData.get("usageLimit") ? Number(formData.get("usageLimit")) : undefined,
          expiresAt,
          active: formData.get("active") === "on",
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not save.");
      else {
        toast.success("Discount updated.");
        onDone();
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <form action={onSubmit} className="mt-2 grid gap-2 rounded-lg border p-3 md:grid-cols-2">
      <Input name="code" defaultValue={discount.code} className="h-9" required />
      <Input name="description" defaultValue={discount.description} className="h-9" required />
      <select name="type" defaultValue={discount.type} className="h-9 rounded-md border px-2 text-sm">
        <option value="percentage">Percentage</option>
        <option value="fixed">Fixed PKR</option>
      </select>
      <Input name="value" type="number" defaultValue={discount.value} className="h-9" required />
      <Input name="minOrderPkr" type="number" defaultValue={discount.minOrderPkr} className="h-9" placeholder="Min order" />
      <Input name="usageLimit" type="number" defaultValue={discount.usageLimit} className="h-9" placeholder="Usage limit" />
      <Input
        name="expiresAt"
        type="datetime-local"
        defaultValue={discount.expiresAt ? discount.expiresAt.slice(0, 16) : ""}
        className="h-9"
      />
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" name="active" defaultChecked={discount.active} />
        Active
      </label>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

export function AdminUserRow({
  user,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    active: boolean;
  };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");

  async function patch(
    next: Partial<{ name: string; email: string; role: Role; active: boolean; password: string }>,
  ) {
    setPending(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          name: next.name ?? user.name,
          email: next.email ?? user.email,
          role: next.role ?? user.role,
          active: next.active ?? user.active,
          ...(next.password ? { password: next.password } : {}),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not update user.");
      else {
        toast.success("User updated.");
        setEditing(false);
        setPassword("");
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (
      !window.confirm(
        `Delete admin user “${user.email}” permanently? Their sessions will end immediately.`,
      )
    ) {
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not delete user.");
      else {
        toast.success("User deleted.");
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  async function saveProfile() {
    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    if (!email.trim().includes("@")) {
      toast.error("Enter a valid email.");
      return;
    }
    if (password && password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    await patch({
      name: name.trim(),
      email: email.trim(),
      ...(password ? { password } : {}),
    });
  }

  return (
    <>
      <tr className="border-t">
        <td className="px-4 py-3 font-medium">{user.name}</td>
        <td>{user.email}</td>
        <td>
          <select
            className="h-9 rounded-md border px-2 text-sm"
            disabled={pending || user.role === "owner"}
            value={user.role}
            onChange={(event) => patch({ role: event.target.value as Role })}
          >
            <option value="staff">{roleLabel("staff")}</option>
            <option value="admin">{roleLabel("admin")}</option>
            <option value="owner">{roleLabel("owner")}</option>
          </select>
        </td>
        <td>
          <BadgeLike active={user.active} />
        </td>
        <td className="px-4 py-3 text-right">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setName(user.name);
                setEmail(user.email);
                setPassword("");
                setEditing((value) => !value);
              }}
            >
              {editing ? "Hide" : "Edit"}
            </Button>
            {user.role === "owner" ? (
              <span className="text-xs text-muted-foreground">Owner</span>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => patch({ active: !user.active })}
                >
                  {user.active ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={remove}
                >
                  Delete
                </Button>
              </>
            )}
          </div>
        </td>
      </tr>
      {editing ? (
        <tr className="border-t bg-muted/20">
          <td colSpan={5} className="px-4 py-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Name</Label>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">New password (optional)</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-9"
                  minLength={8}
                  placeholder="Leave blank to keep"
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="button" size="sm" disabled={pending} onClick={saveProfile}>
                {pending ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function BadgeLike({ active }: { active: boolean }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ${active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
      {active ? "Active" : "Disabled"}
    </span>
  );
}

export function CustomerProfileForm({
  customer,
  canEdit,
}: {
  customer: {
    id: string;
    fullName?: string;
    email?: string;
    phone?: string;
    notes?: string;
    tags?: string[];
    anonymizedAt?: string;
  };
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  if (!canEdit) {
    return (
      <div className="admin-card p-5 text-sm">
        <p>
          <span className="text-muted-foreground">Notes:</span> {customer.notes || "—"}
        </p>
        <p className="mt-2">
          <span className="text-muted-foreground">Tags:</span>{" "}
          {(customer.tags ?? []).join(", ") || "—"}
        </p>
      </div>
    );
  }
  async function onSubmit(formData: FormData) {
    setPending(true);
    try {
      const tags = String(formData.get("tags") ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      const response = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: customer.id,
          fullName: String(formData.get("fullName") ?? ""),
          email: String(formData.get("email") ?? ""),
          phone: String(formData.get("phone") ?? "") || undefined,
          notes: String(formData.get("notes") ?? ""),
          tags,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not save customer.");
      else {
        toast.success("Customer updated.");
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }
  async function anonymize() {
    if (
      !window.confirm(
        "Anonymize this customer? Email, name, phone, notes, and addresses will be redacted.",
      )
    ) {
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/admin/customers/anonymize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: customer.id }),
      });
      const data = (await response.json()) as { error?: string; already?: boolean };
      if (!response.ok) toast.error(data.error ?? "Could not anonymize customer.");
      else {
        toast.success(data.already ? "Already anonymized." : "Customer anonymized.");
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }
  if (customer.anonymizedAt) {
    return (
      <div className="admin-card p-5 text-sm text-muted-foreground">
        This customer was anonymized on {customer.anonymizedAt.slice(0, 10)}.
      </div>
    );
  }
  return (
    <form action={onSubmit} className="space-y-3 admin-card p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Full name</Label>
          <Input name="fullName" defaultValue={customer.fullName} className="h-10" />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input name="email" type="email" defaultValue={customer.email} className="h-10" required />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input name="phone" defaultValue={customer.phone} className="h-10" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Tags (comma separated)</Label>
        <Input name="tags" defaultValue={(customer.tags ?? []).join(", ")} className="h-10" placeholder="vip, wholesale" />
      </div>
      <div className="space-y-2">
        <Label>Internal notes</Label>
        <Textarea name="notes" rows={4} defaultValue={customer.notes} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save customer"}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={anonymize}>
          Anonymize / GDPR delete
        </Button>
      </div>
    </form>
  );
}

export function CustomerAddressesEditor({
  customerId,
  addresses,
  canEdit,
}: {
  customerId: string;
  addresses: {
    id: string;
    fullName: string;
    phone: string;
    country: string;
    city: string;
    area: string;
    address: string;
    postalCode?: string;
    isDefault: boolean;
  }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);

  async function save(formData: FormData, id?: string) {
    setPending(true);
    try {
      const response = await fetch("/api/admin/customers/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          customerId,
          fullName: String(formData.get("fullName") ?? ""),
          phone: String(formData.get("phone") ?? ""),
          country: String(formData.get("country") ?? "PK"),
          city: String(formData.get("city") ?? ""),
          area: String(formData.get("area") ?? ""),
          address: String(formData.get("address") ?? ""),
          postalCode: String(formData.get("postalCode") ?? "") || undefined,
          isDefault: formData.get("isDefault") === "on",
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not save address.");
      else {
        toast.success(id ? "Address updated." : "Address added.");
        setEditingId(null);
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this address?")) return;
    setPending(true);
    try {
      const response = await fetch(`/api/admin/customers/addresses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) toast.error(data.error ?? "Could not delete address.");
      else {
        toast.success("Address deleted.");
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  if (!canEdit) {
    return (
      <ul className="mt-3 space-y-2 text-sm">
        {addresses.length === 0 ? (
          <li className="text-muted-foreground">No saved addresses yet.</li>
        ) : (
          addresses.map((address) => (
            <li key={address.id}>
              {address.fullName} · {address.address}, {address.area}, {address.city}
              {address.isDefault ? " (default)" : ""}
            </li>
          ))
        )}
      </ul>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <ul className="space-y-3">
        {addresses.map((address) => (
          <li key={address.id} className="rounded-lg border p-3 text-sm">
            {editingId === address.id ? (
              <AddressEditorForm
                pending={pending}
                defaults={address}
                onCancel={() => setEditingId(null)}
                onSave={(formData) => save(formData, address.id)}
              />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {address.fullName}
                    {address.isDefault ? (
                      <span className="ml-2 text-xs uppercase tracking-wide text-muted-foreground">
                        Default
                      </span>
                    ) : null}
                  </p>
                  <p className="text-muted-foreground">
                    {address.address}, {address.area}, {address.city}, {address.country}
                    {address.postalCode ? ` ${address.postalCode}` : ""}
                  </p>
                  <p className="text-muted-foreground">{address.phone}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setEditingId(address.id)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => remove(address.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editingId === "new" ? (
        <div className="rounded-lg border p-3">
          <AddressEditorForm
            pending={pending}
            onCancel={() => setEditingId(null)}
            onSave={(formData) => save(formData)}
          />
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => setEditingId("new")}>
          Add address
        </Button>
      )}
    </div>
  );
}

function AddressEditorForm({
  pending,
  defaults,
  onCancel,
  onSave,
}: {
  pending: boolean;
  defaults?: {
    fullName: string;
    phone: string;
    country: string;
    city: string;
    area: string;
    address: string;
    postalCode?: string;
    isDefault: boolean;
  };
  onCancel: () => void;
  onSave: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <form
      action={onSave}
      className="grid gap-2 md:grid-cols-2"
    >
      <Input name="fullName" defaultValue={defaults?.fullName} className="h-9" placeholder="Full name" required />
      <Input name="phone" defaultValue={defaults?.phone} className="h-9" placeholder="Phone" required />
      <Input name="address" defaultValue={defaults?.address} className="h-9 md:col-span-2" placeholder="Street address" required />
      <Input name="area" defaultValue={defaults?.area} className="h-9" placeholder="Area" required />
      <Input name="city" defaultValue={defaults?.city} className="h-9" placeholder="City" required />
      <Input name="country" defaultValue={defaults?.country ?? "PK"} className="h-9" placeholder="Country" required />
      <Input name="postalCode" defaultValue={defaults?.postalCode} className="h-9" placeholder="Postal code" />
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={defaults?.isDefault} />
        Default address
      </label>
      <div className="flex gap-2 md:col-span-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save address"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
