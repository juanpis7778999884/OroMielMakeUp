import Link from "next/link"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { ProductFilters } from "@/components/admin/product-filters"
import type { Product, Category } from "@/lib/types"

export const revalidate = 0

export default async function AdminProductsPage() {
  const supabase = await createClient()
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from("products").select("*, category:categories(*), product_images(id, product_id, url, sort_order)").order("created_at", { ascending: false }),
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
  ])
  return <div className="admin-products">
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="font-serif text-2xl font-light text-foreground">Productos</h1><p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">{products?.length ?? 0} productos en total</p></div>
      <div className="flex gap-2">
        <Button variant="outline" render={<Link href="/admin/productos/revision" />}>Modificador rápido</Button>
        <Button render={<Link href="/admin/productos/nuevo" />}><Plus className="size-4"/>Nuevo producto</Button>
      </div>
    </div>
    <ProductFilters products={(products ?? []) as Product[]} categories={(categories ?? []) as Category[]} />
  </div>
}
