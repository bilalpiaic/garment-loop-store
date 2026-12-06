import type { Permission } from "@/lib/roles";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingBag,
  RotateCcw,
  Recycle,
  Package,
  Star,
  Warehouse,
  Tags,
  Layers3,
  Users,
  BarChart3,
  Percent,
  FileText,
  UserCog,
  ClipboardList,
  Shield,
  Settings2,
  PanelTop,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  permission: Permission;
  icon: LucideIcon;
  group: "Commerce" | "Catalog" | "Programs" | "Studio";
};

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", permission: "dashboard.view", icon: LayoutDashboard, group: "Commerce" },
  { href: "/admin/orders", label: "Orders", permission: "orders.view", icon: ShoppingBag, group: "Commerce" },
  { href: "/admin/returns", label: "Returns", permission: "orders.manage", icon: RotateCcw, group: "Commerce" },
  { href: "/admin/customers", label: "Customers", permission: "customers.view", icon: Users, group: "Commerce" },
  { href: "/admin/analytics", label: "Analytics", permission: "dashboard.view", icon: BarChart3, group: "Commerce" },
  { href: "/admin/products", label: "Products", permission: "products.manage", icon: Package, group: "Catalog" },
  { href: "/admin/inventory", label: "Inventory", permission: "inventory.manage", icon: Warehouse, group: "Catalog" },
  { href: "/admin/categories", label: "Categories", permission: "categories.manage", icon: Tags, group: "Catalog" },
  { href: "/admin/collections", label: "Collections", permission: "collections.manage", icon: Layers3, group: "Catalog" },
  { href: "/admin/reviews", label: "Reviews", permission: "products.manage", icon: Star, group: "Catalog" },
  { href: "/admin/discounts", label: "Discounts", permission: "discounts.manage", icon: Percent, group: "Catalog" },
  { href: "/admin/circular", label: "Circular", permission: "orders.manage", icon: Recycle, group: "Programs" },
  { href: "/admin/content", label: "Content", permission: "products.manage", icon: FileText, group: "Studio" },
  { href: "/admin/navigation", label: "Navbar & Footer", permission: "settings.manage", icon: PanelTop, group: "Studio" },
  { href: "/admin/users", label: "Users", permission: "users.manage", icon: UserCog, group: "Studio" },
  { href: "/admin/audit", label: "Audit log", permission: "audit.view", icon: ClipboardList, group: "Studio" },
  { href: "/admin/security", label: "Security", permission: "dashboard.view", icon: Shield, group: "Studio" },
  { href: "/admin/settings", label: "Settings", permission: "settings.manage", icon: Settings2, group: "Studio" },
];

export const ADMIN_NAV_GROUPS = ["Commerce", "Catalog", "Programs", "Studio"] as const;

export function formatPkr(amount: number) {
  return `PKR ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(amount)}`;
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
