import Link from "next/link";
import { ArrowUpRight, PackagePlus, Percent, RotateCcw, FileText } from "lucide-react";
import { Forbidden, loadAdminPage } from "@/lib/admin-page";
import { getDashboardMetrics } from "@/lib/platform";
import { formatDateTime, formatPkr } from "@/lib/admin-nav";
import { Badge } from "@/components/ui/badge";
import { AdminPageHeader } from "@/components/admin/admin-page-header";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const access = await loadAdminPage("dashboard.view");
  if (access.forbidden) return <Forbidden />;
  const metrics = await getDashboardMetrics();

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Overview"
        title="Today at the house"
        description="Orders, stock, and the pieces moving through the atelier desk."
      />

      {metrics.lowStockCount > 0 ? (
        <div className="admin-card border-destructive/25 bg-[color-mix(in_oklab,var(--destructive)_6%,white)] px-4 py-3.5 text-sm">
          <p className="font-medium text-destructive">
            Low-stock alert · {metrics.lowStockCount} SKU{metrics.lowStockCount === 1 ? "" : "s"} at or
            below threshold
          </p>
          <p className="mt-1 text-muted-foreground">
            Review inventory before the next drop.{" "}
            <Link href="/admin/inventory?low=1" className="font-medium text-olive underline-offset-4 hover:underline">
              Open low-stock inventory
            </Link>
          </p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Orders today" value={String(metrics.ordersToday)} href="/admin/orders" />
        <Metric label="Revenue today" value={formatPkr(metrics.revenueToday)} href="/admin/analytics" />
        <Metric
          label="Open orders"
          value={String(metrics.pendingOrders)}
          href="/admin/orders?status=pending"
        />
        <Metric
          label="Low stock"
          value={String(metrics.lowStockCount)}
          href="/admin/inventory?low=1"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="admin-kicker">Pipeline</p>
              <h2 className="mt-1 font-serif text-2xl tracking-tight">Recent orders</h2>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-sm text-olive underline-offset-4 hover:underline"
            >
              View all
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          {metrics.recentOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No orders yet. Guest COD checkout is live on the storefront.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {metrics.recentOrders.map((order) => (
                <li key={order.orderNumber} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/orders/${order.orderNumber}`}
                      className="font-medium text-ink hover:text-olive"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {order.customer.fullName} · {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums">{formatPkr(order.totalPkr)}</p>
                    <Badge variant="secondary" className="mt-1 capitalize">
                      {order.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card p-5">
          <div className="mb-4">
            <p className="admin-kicker">Inventory</p>
            <h2 className="mt-1 font-serif text-2xl tracking-tight">Low stock</h2>
          </div>
          {metrics.lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              All published variants are above the alert threshold.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {metrics.lowStock.slice(0, 8).map((item) => (
                <li key={item.variantId} className="flex justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.productTitle}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.color} · {item.size}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-destructive">{item.stock} left</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <QuickLink href="/admin/products/new" icon={PackagePlus} label="New product" />
            <QuickLink href="/admin/discounts" icon={Percent} label="Discounts" />
            <QuickLink href="/admin/returns" icon={RotateCcw} label="Returns" />
            <QuickLink href="/admin/content" icon={FileText} label="Content" />
          </div>
        </section>
      </div>

      <section className="admin-card overflow-hidden">
        <div className="border-b border-border/60 px-5 py-4">
          <p className="admin-kicker">Performance</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Best sellers</h2>
        </div>
        {metrics.topProducts.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            Sales will rank here after the first confirmed orders.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[color-mix(in_oklab,var(--secondary)_50%,transparent)] text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">Units</th>
                  <th className="px-5 py-3 font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {metrics.topProducts.map((item) => (
                  <tr key={item.title} className="border-t border-border/55 hover:bg-[color-mix(in_oklab,var(--champagne-soft)_35%,transparent)]">
                    <td className="px-5 py-3 font-medium">{item.title}</td>
                    <td className="px-5 py-3 tabular-nums">{item.quantity}</td>
                    <td className="px-5 py-3 tabular-nums">{formatPkr(item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <Link href={href} className="admin-metric group">
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-serif text-3xl tracking-tight text-ink">{value}</p>
      <p className="mt-3 inline-flex items-center gap-1 text-xs text-olive opacity-80 transition group-hover:opacity-100">
        Open list
        <ArrowUpRight className="size-3.5" />
      </p>
    </Link>
  );
}

function QuickLink({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof PackagePlus;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-cream/50 px-2.5 py-2 text-xs font-medium text-ink transition hover:border-olive/35 hover:bg-olive/5 hover:text-olive"
    >
      <Icon className="size-3.5 opacity-70" />
      {label}
    </Link>
  );
}
