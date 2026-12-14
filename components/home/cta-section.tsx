"use client"

import { FaInstagram, FaWhatsapp } from "react-icons/fa"
import { Reveal } from "@/components/reveal"
import { HoneyDrip } from "@/components/deco/honey-drip"
import { GoldGlow } from "@/components/deco/gold-glow"
import { buildWhatsAppUrl, instagramUrl } from "@/lib/whatsapp"

export function CtaSection({ whatsapp, instagram }: { whatsapp?: string | null; instagram?: string | null }) {
  const igUrl = instagramUrl(instagram)
  const handle = igUrl.split("/").filter(Boolean).pop()

  return (
    <section id="pedido" className="relative overflow-hidden bg-espresso text-espresso-foreground">
      <HoneyDrip className="text-honey" />
      <GoldGlow />
      <div className="relative z-10 mx-auto max-w-4xl px-5 pb-24 pt-28 text-center sm:px-8 sm:pb-32 sm:pt-36">
        <Reveal>
          <p className="font-script text-4xl text-champagne sm:text-5xl">escríbenos hoy</p>
          <h2 className="mt-4 text-balance font-serif text-[3.2rem] font-light leading-[0.98] tracking-[-0.025em] sm:text-7xl lg:text-8xl">
            Armemos tu <em className="text-gold">pedido</em>
          </h2>
        </Reveal>
        <Reveal delay={0.15}>
          <p className="mx-auto mt-6 max-w-md text-pretty text-base font-light leading-relaxed text-espresso-foreground/75">
            Cuéntanos por WhatsApp qué estás buscando y te ayudamos a encontrarlo. Las novedades las publicamos en Instagram.
          </p>
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <a href={buildWhatsAppUrl(whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-13 items-center justify-center gap-3 rounded-full bg-gold px-8 text-[0.9rem] font-medium text-espresso transition-colors hover:bg-champagne">
              <FaWhatsapp className="size-5" /> Escribir por WhatsApp
            </a>
            <a href={igUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-13 items-center justify-center gap-3 rounded-full border border-espresso-foreground/30 px-8 text-[0.9rem] transition-colors hover:border-gold">
              <FaInstagram className="size-5" /> @{handle}
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
