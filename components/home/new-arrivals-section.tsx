"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { motion } from "framer-motion"
import { ProductCard } from "@/components/product-card"
import type { Product } from "@/lib/types"

export function NewArrivalsSection({ products, whatsapp }: { products: Product[]; whatsapp?: string | null }) {
  if (!products.length) return null
  return (
    <section className="overflow-hidden bg-background">
      <div className="mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <div className="mb-9 flex items-end justify-between gap-5 border-b border-border/50 pb-7">
          <div><span className="eyebrow">Recién llegados</span><h2 className="mt-3 font-serif text-4xl font-light sm:text-6xl">Novedades <span className="italic text-gold">para ti</span></h2></div>
          <Link href="/catalogo?orden=nuevos" className="group mb-1 inline-flex shrink-0 items-center gap-2 border-b border-foreground/30 pb-1 text-[0.65rem] tracking-[0.16em] uppercase transition-colors hover:border-gold hover:text-gold">Ver todo <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" /></Link>
        </div>
        <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-5 [scrollbar-width:thin] sm:-mx-8 sm:gap-6 sm:px-8 lg:-mx-14 lg:px-14">
          {products.map((product, index) => (
            <motion.div key={product.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.04 }} className="w-[68vw] min-w-[68vw] snap-start sm:w-[38vw] sm:min-w-[38vw] md:w-[27vw] md:min-w-[27vw] lg:w-[21vw] lg:min-w-[21vw]">
              <ProductCard product={product} whatsapp={whatsapp} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
