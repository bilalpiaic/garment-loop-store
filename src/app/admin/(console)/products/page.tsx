import Link from "next/link";
import { Forbidden, loadAdminPage } from "@/lib/admin-page";
import { getAdminCatalog } from "@/lib/platform";
import { Button } from "@/components/ui/button";
import { ProductBulkTable } from "@/components/admin/admin-crud";
import { AdminPageHeader } from "@/components/admin/admin-page-header";

export const metadata = { title: "Products" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const access = await loadAdminPage("products.manage");
  if (access.forbidden) return <Forbidden />;
  const { status } = await searchParams;
  const catalog = await getAdminCatalog();
  const products = catalog.products
    .filter((product) => (status ? (product.status ?? "published") === status : true))
    .map((product) => ({
      id: product.id,
      title: product.title,
      slug: product.slug,
      category: product.category,
      status: product.status,
      price: Math.min(...product.variants.map((variant) => variant.salePricePkr ?? variant.pricePkr)),
      stock: product.variants.reduce((sum, variant) => sum + variant.stock, 0),
    }));
  const isOwner = access.session.user.role === "owner";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog"
        title="Products"
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<Link href="/admin/products/import" />}>
              CSV import
            </Button>
            <Button className="btn-lux" nativeButton={false} render={<Link href="/admin/products/new" />}>
              New product
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap gap-2 text-sm">
        {["", "published", "draft", "archived"].map((value) => (
          <Link
            key={value || "all"}
            href={value ? `/admin/products?status=${value}` : "/admin/products"}
            className="admin-chip capitalize" data-active={status === value || (!status && !value) ? "true" : "false"}
          >
            {value || "All"}
          </Link>
        ))}
      </div>
      <ProductBulkTable products={products} isOwner={isOwner} />
    </div>
  );
}
