import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { QuickPriceList, type PendingProduct } from "@/components/admin/quick-price-list"

export const revalidate = 0

export default async function QuickPricesPage() {
  const supabase = await createClient()

  // Pendientes = sin precio o sin stock (ocultos en la tienda)
  const { data } = await supabase
    .from("products")
    .select("id, name, brand, description, price, stock, category:categories(name), product_images(url, sort_order)")
    .or("price.eq.0,stock.eq.0")
    .order("created_at", { ascending: true })
    .limit(1000)

  const products: PendingProduct[] = (data ?? []).map((p) => {
    const imgs = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)
    const cat = p.category as { name?: string } | { name?: string }[] | null
    return {
      id: p.id,
      name: p.name,
      brand: p.brand,
      description: p.description,
      price: Number(p.price),
      stock: p.stock,
      category: (Array.isArray(cat) ? cat[0]?.name : cat?.name) ?? null,
      image: imgs[0]?.url ?? null,
    }
  })

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-light text-foreground">Precios rápidos</h1>
          <p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">
            {products.length} productos sin precio o sin stock (ocultos en la tienda).
            Escribe precio y cantidad y presiona Enter para publicarlo.
          </p>
        </div>
        <Button variant="outline" render={<Link href="/admin/productos" />}>
          Volver a productos
        </Button>
      </div>

      <QuickPriceList products={products} />
    </div>
  )
}
