"use client"

import Link from "next/link"
import { ArrowUpRight, Sparkles } from "lucide-react"
import { motion } from "framer-motion"
import type { Promotion } from "@/lib/types"

export function PromotionHighlight({ promotions }: { promotions: Promotion[] }) {
  const promotion = promotions[0]
  if (!promotion) return null
  return (
    <section className="px-5 py-8 sm:px-8 lg:px-14">
      <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="relative mx-auto max-w-[1600px] overflow-hidden bg-espresso text-background shadow-luxe-lg">
        {promotion.banner_url && <div className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url("${promotion.banner_url}")` }} />}
        <div className="absolute inset-0 bg-gradient-to-r from-espresso via-espresso/90 to-espresso/55" />
        <div className="relative flex flex-col gap-6 px-6 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-12 sm:py-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-[0.62rem] tracking-[0.24em] uppercase text-gold"><Sparkles className="size-3.5" /> Promoción especial</span>
            <h2 className="mt-3 font-serif text-3xl font-light leading-tight sm:text-5xl">{promotion.title}</h2>
            {promotion.subtitle && <p className="mt-2 text-sm font-light text-background/75">{promotion.subtitle}</p>}
            {promotion.description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-background/65">{promotion.description}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
            {promotion.discount_label && <span className="font-serif text-3xl italic text-gold">{promotion.discount_label}</span>}
            <Link href="/promociones" className="inline-flex items-center gap-3 border border-background/50 px-6 py-3 text-[0.65rem] tracking-[0.18em] uppercase transition-colors hover:border-gold hover:bg-gold hover:text-espresso">Ver promoción <ArrowUpRight className="size-4" /></Link>
          </div>
        </div>
      </motion.div>
    </section>
  )
}
