import { ProductRail } from "@/components/home/product-rail"
import { ViewAllLink } from "@/components/home/view-all-link"
import { SectionHeading } from "@/components/deco/section-heading"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import type { Product } from "@/lib/types"

export function FeaturedSection({
  id,
  title,
  note,
  products,
  whatsapp,
  tinted = false,
}: {
  id: string
  title: ReactNode
  note?: string
  products: Product[]
  whatsapp?: string | null
  tinted?: boolean
}) {
  if (!products.length) return null
  return (
    <section id={id} className={cn(tinted ? "bg-porcelain" : "bg-background")}>
      <div className="mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <SectionHeading title={title} note={note} action={<ViewAllLink href="/catalogo" />} />
        <ProductRail products={products} whatsapp={whatsapp} />
      </div>
    </section>
  )
}
