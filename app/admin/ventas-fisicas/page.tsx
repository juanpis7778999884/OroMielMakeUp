import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { PosRegister } from "@/components/admin/pos-register"

export const revalidate = 0

export default async function PhysicalSalesPage() {
  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc("admin_has_permission", { p_permission: "manage_orders" })
  if (!allowed) redirect("/admin")

  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select("id,name,slug,price,stock,status,category_id,product_images(url,sort_order)")
      .order("name", { ascending: true })
      .limit(2000),
    supabase
      .from("categories")
      .select("id,name")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ])

  return (
    <PosRegister
      initialProducts={(products ?? []).map((product) => ({
        ...product,
        image: product.product_images?.[0]?.url ?? null,
      }))}
      categories={categories ?? []}
    />
  )
}
