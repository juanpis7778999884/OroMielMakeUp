import { ProductRail } from "@/components/home/product-rail"
import { ViewAllLink } from "@/components/home/view-all-link"
import { SectionHeading } from "@/components/deco/section-heading"
import type { Product } from "@/lib/types"

export function NewArrivalsSection({ products, whatsapp }: { products: Product[]; whatsapp?: string | null }) {
  if (!products.length) return null
  return (
    <section id="novedades" className="bg-background">
      <div className="mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <SectionHeading
          title={<>Recién <em className="text-gold">llegados</em></>}
          note="Lo último que entró a la tienda."
          action={<ViewAllLink href="/catalogo" />}
        />
        <ProductRail products={products.slice(0, 4)} whatsapp={whatsapp} />
      </div>
    </section>
  )
}
