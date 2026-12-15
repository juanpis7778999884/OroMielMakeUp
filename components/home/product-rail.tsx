"use client"

import { ProductCard } from "@/components/product-card"
import type { Product } from "@/lib/types"

/** En celular es un carrusel con snap; desde tablet, una cuadrícula. */
export function ProductRail({ products, whatsapp }: { products: Product[]; whatsapp?: string | null }) {
  return (
    <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-12 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
      {products.map((product) => (
        <li key={product.id} className="w-[64%] max-w-[17rem] shrink-0 snap-start md:w-auto md:max-w-none">
          <ProductCard product={product} whatsapp={whatsapp} />
        </li>
      ))}
    </ul>
  )
}
