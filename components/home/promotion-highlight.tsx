"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { HoneyDrip } from "@/components/deco/honey-drip"
import type { Promotion } from "@/lib/types"

export function PromotionHighlight({ promotions }: { promotions: Promotion[] }) {
  const promotion = promotions[0]
  if (!promotion) return null
  return (
    <section id="promocion" className="bg-background px-5 pb-10 sm:px-8 lg:px-14">
      <Reveal className="relative mx-auto max-w-[1600px] overflow-hidden rounded-t-[2rem] bg-espresso text-espresso-foreground shadow-luxe-lg">
        {promotion.banner_url && <div className="absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: `url("${promotion.banner_url}")` }} />}
        <div className="absolute inset-0 bg-gradient-to-r from-espresso via-espresso/90 to-espresso/60" />
        <HoneyDrip className="text-honey" />
        <div className="relative flex flex-col gap-7 px-6 pb-10 pt-16 sm:flex-row sm:items-end sm:justify-between sm:px-12 sm:pb-14 sm:pt-20">
          <div className="min-w-0 max-w-2xl">
            {promotion.discount_label && <p className="font-serif text-6xl italic leading-none text-champagne sm:text-8xl">{promotion.discount_label}</p>}
            <h2 className="mt-4 text-balance font-serif text-4xl font-light leading-tight sm:text-5xl">{promotion.title}</h2>
            {promotion.subtitle && <p className="mt-2 text-base font-light text-espresso-foreground/85">{promotion.subtitle}</p>}
            {promotion.description && <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-espresso-foreground/75">{promotion.description}</p>}
          </div>
          <Link href="/promociones" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-full bg-gold px-7 text-[0.85rem] font-medium text-espresso transition-colors hover:bg-champagne">
            Ver promoción <ArrowRight className="size-4" />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}
