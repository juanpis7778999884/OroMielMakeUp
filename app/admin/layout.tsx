import { AdminChrome } from "@/components/admin/admin-chrome"
import { requireAdmin } from "@/lib/supabase/admin"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAdmin()
  return <AdminChrome>{children}</AdminChrome>
}
