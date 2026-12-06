import { Forbidden, loadAdminPage } from "@/lib/admin-page";
import { getAdminCatalog, getSettings } from "@/lib/platform";
import { DEFAULT_CHROME } from "@/lib/identity";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { StorefrontChromeForm } from "@/components/admin/storefront-chrome-form";

export const metadata = { title: "Navbar & Footer" };

export default async function AdminNavigationPage() {
  const access = await loadAdminPage("settings.manage");
  if (access.forbidden) return <Forbidden />;
  const [settings, catalog] = await Promise.all([getSettings(), getAdminCatalog()]);
  const chrome = settings.chrome ?? DEFAULT_CHROME;
  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Storefront"
        title="Navbar & Footer"
        description="Owner control over site name, announcement, nav links, category menu, footer email, and footer columns."
      />
      <StorefrontChromeForm chrome={chrome} categories={catalog.categories} />
    </div>
  );
}
