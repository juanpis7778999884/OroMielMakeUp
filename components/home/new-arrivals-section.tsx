"use client"

import Link from "next/link"
import { ArrowRight, MoveRight, Sparkles } from "lucide-react"
import { motion } from "framer-motion"
import { ProductCard } from "@/components/product-card"
import type { Product } from "@/lib/types"

export function NewArrivalsSection({ products, whatsapp }: { products: Product[]; whatsapp?: string | null }) {
  const selection = products.slice(0, 3)
  if (!selection.length) return null

  return (
    <section className="relative isolate overflow-hidden bg-[#f8f5ef]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 -z-10 size-[30rem] rounded-full bg-[radial-gradient(circle,rgba(190,157,94,0.13),transparent_68%)]" />
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <div className="mb-10 flex flex-col gap-6 border-b border-[#c9bda9]/60 pb-7 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <motion.div
              initial={{ opacity: 0, x: -18 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.55 }}
              className="mb-4 flex items-center gap-3"
            >
              <span className="h-px w-8 bg-gold" />
              <span className="text-[0.62rem] tracking-[0.28em] uppercase text-muted-foreground">Una selección especial</span>
              <Sparkles className="size-3.5 text-gold" />
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="font-serif text-4xl font-light tracking-tight text-foreground sm:text-6xl lg:text-7xl"
            >
              Novedades <span className="italic text-gold">para ti</span>
            </motion.h2>
            <p className="mt-3 max-w-md text-sm font-light leading-relaxed text-muted-foreground">
              Tres hallazgos que merecen un lugar en tu rutina.
            </p>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex items-center justify-between gap-5 sm:justify-end"
          >
            <span className="text-[0.62rem] tracking-[0.18em] uppercase text-muted-foreground">01 — 03 / Selección</span>
            <Link href="/catalogo?orden=nuevos" className="group inline-flex items-center gap-2 border-b border-foreground/30 pb-1 text-[0.65rem] tracking-[0.16em] uppercase text-foreground transition-colors hover:border-gold hover:text-gold">
              Ver todo <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-8">
          {selection.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 34, rotate: index === 1 ? 1.2 : -0.7 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, amount: 0.16 }}
              transition={{ duration: 0.7, delay: index * 0.13, ease: [0.22, 1, 0.36, 1] }}
              className={index === 1 ? "lg:translate-y-8" : ""}
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#c9bda9]/50 pb-2">
                <span className="font-serif text-sm italic text-gold">0{index + 1}</span>
                <span className="text-[0.56rem] tracking-[0.2em] uppercase text-muted-foreground">Recién llegado</span>
              </div>
              <ProductCard product={product} whatsapp={whatsapp} />
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, scaleX: 0.7 }}
          whileInView={{ opacity: 1, scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-14 flex items-center justify-center gap-3 text-[0.6rem] tracking-[0.2em] uppercase text-muted-foreground sm:mt-20"
        >
          <span className="h-px w-12 bg-[#c9bda9]" />
          Descubre tu próximo favorito
          <MoveRight className="size-3.5 text-gold" />
          <span className="h-px w-12 bg-[#c9bda9]" />
        </motion.div>
      </div>
    </section>
  )
}
