import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import {
  ReviewList,
  type ReviewCategory,
  type ReviewProduct,
} from "@/components/admin/review-list"

export const revalidate = 0

export default async function ProductReviewPage() {
  const supabase = await createClient()

  const [productsRes, categoriesRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, brand, category_id, price, stock, revisado, created_at, product_images(url, sort_order)")
      .order("created_at", { ascending: true })
      .limit(2000),
    supabase.from("categories").select("id, name").order("sort_order"),
  ])

  if (productsRes.error) {
    const falta = /revisado/i.test(productsRes.error.message)
    return (
      <div className="border border-border/30 bg-background p-10">
        <h1 className="font-serif text-xl font-light text-foreground">
          {falta ? "Falta un paso en Supabase" : "No se pudieron cargar los productos"}
        </h1>
        <p className="mt-2 text-[0.85rem] font-light text-muted-foreground">
          {falta
            ? "Ejecuta en el SQL Editor de Supabase el archivo supabase/migrations/20250105000000_products_revisado.sql y recarga esta página."
            : productsRes.error.message}
        </p>
      </div>
    )
  }

  const products: ReviewProduct[] = (productsRes.data ?? []).map((p) => {
    const imgs = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)
    return {
      id: p.id,
      name: p.name,
      brand: p.brand,
      categoryId: p.category_id,
      price: Number(p.price),
      stock: Number(p.stock),
      revisado: Boolean(p.revisado),
      image: imgs[0]?.url ?? null,
    }
  })

  const categories: ReviewCategory[] = (categoriesRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
  }))

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-light text-foreground">Modificador rápido</h1>
          <p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">
            Todo en una sola pantalla: corrige nombre, categoría, precio y cantidad, y pulsa Enter para guardar y pasar al siguiente.
          </p>
        </div>
        <Button variant="outline" render={<Link href="/admin/productos" />}>
          Volver a productos
        </Button>
      </div>

      <ReviewList products={products} categories={categories} />
    </div>
  )
}
