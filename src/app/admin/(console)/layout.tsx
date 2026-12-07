import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { resolveSiteName } from "@/lib/brand";
import { getAdminSession, getSettings } from "@/lib/platform";

export const dynamic = "force-dynamic";

export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  const [session, settings] = await Promise.all([getAdminSession(), getSettings()]);
  if (!session) redirect("/admin/login");
  return (
    <AdminShell user={session.user} siteName={resolveSiteName(settings)}>
      {children}
    </AdminShell>
  );
}
