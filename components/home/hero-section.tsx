"use client"

import Link from "next/link"
import Image from "next/image"
import { motion } from "framer-motion"
import { ArrowUpRight, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Product } from "@/lib/types"

export function HeroSection({
  title,
  subtitle,
  products = [],
  homepageImages = [],
}: {
  title?: string | null
  subtitle?: string | null
  products?: Product[]
  homepageImages?: { id: string; title: string; image_url: string }[]
}) {
  const showcase = products.filter((product) => product.product_images?.[0]?.url).slice(0, 4)
  const fallbackImages = ["/images/hero-makeup.png", "/images/cat-skincare.png", "/images/cat-maquillaje.png", "/assorted-cosmetics.png"]
  const actualImages = showcase.map((product) => ({ src: product.product_images![0].url, alt: product.name, name: product.name }))
  const fallbackTiles = fallbackImages.slice(actualImages.length).map((src, index) => ({
    src,
    alt: "Productos de belleza Oromiel",
    name: ["Maquillaje", "Skincare", "Belleza", "Colección"][actualImages.length + index],
  }))
  const managedTiles = homepageImages.filter((item) => item.image_url).slice(0, 4).map((item) => ({ src: item.image_url, alt: item.title || "Fotografía de Oromiel", name: item.title || "Oromiel" }))
  const images = (managedTiles.length ? managedTiles : [...actualImages, ...fallbackTiles]).slice(0, 4)

  return (
    <section className="grain relative overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_82%_28%,oklch(0.63_0.112_72/0.1),transparent)]" />
      <div className="relative z-10 mx-auto grid max-w-[1600px] items-center gap-12 px-5 pb-16 pt-14 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:gap-14 md:py-24 lg:px-14">
        <div className="flex flex-col items-start gap-7">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="flex items-center gap-3">
            <span className="h-px w-10 bg-gold" />
            <span className="text-[0.64rem] font-light tracking-[0.3em] uppercase text-muted-foreground">Atelier de Belleza · MMXXVI</span>
          </motion.div>
          <div>
            <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.75 }} className="max-w-2xl text-balance font-serif text-[3.1rem] font-light leading-[0.98] tracking-[-0.02em] text-foreground sm:text-[4.25rem] lg:text-[5.25rem]">
              {title || "Belleza que te hace brillar"}
            </motion.h1>
            <p className="mt-3 font-script text-4xl text-gold sm:text-5xl">belleza auténtica</p>
          </div>
          <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }} className="max-w-md text-pretty text-[0.98rem] font-light leading-[1.9] text-muted-foreground">
            {subtitle || "Tu nuevo lugar favorito para realzar tu belleza y cuidar tu piel."}
          </motion.p>
          <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row">
            <Button render={<Link href="/catalogo" />} className="group flex items-center gap-2.5 rounded-none bg-foreground px-9 py-3 text-[0.7rem] font-light tracking-[0.22em] uppercase text-background transition-colors duration-500 hover:bg-espresso">
              Descubrir la colección <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" strokeWidth={1.5} />
            </Button>
            <Button render={<Link href="/promociones" />} variant="ghost" className="rounded-none border border-border px-9 py-3 text-[0.7rem] font-light tracking-[0.22em] uppercase text-foreground transition-colors duration-500 hover:border-foreground hover:bg-transparent">
              Ver promociones
            </Button>
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs font-light tracking-wide text-muted-foreground">
            <Sparkles className="size-4 text-gold" /> Selección de belleza con atención cercana por WhatsApp
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-2xl">
          <div className="absolute -left-5 -top-8 z-0 font-serif text-[7rem] font-light leading-none text-outline sm:-left-8 sm:text-[9rem]" aria-hidden="true">01</div>
          <div className="relative z-10 grid aspect-[1.12/1] grid-cols-2 grid-rows-2 gap-2 sm:gap-3">
            {images.map((item, index) => (
              <motion.div
                key={`${item.src}-${index}`}
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.65, delay: 0.12 + index * 0.1 }}
                className={`group relative overflow-hidden border border-border/40 bg-[#f3eee6] p-2 shadow-luxe sm:p-3 ${index === 0 ? "row-span-2" : ""}`}
              >
                <div className="relative size-full overflow-hidden bg-secondary/40">
                  <Image src={item.src} alt={item.alt} fill priority={index === 0} sizes="(max-width: 768px) 48vw, 30vw" className="object-contain p-2 transition-transform duration-700 group-hover:scale-[1.04]" />
                </div>
                <span className="absolute bottom-3 left-3 bg-background/90 px-2.5 py-1 text-[0.55rem] tracking-[0.16em] uppercase text-foreground backdrop-blur">{item.name}</span>
              </motion.div>
            ))}
          </div>
          <div className="absolute -bottom-5 left-4 z-20 flex items-center gap-3 border border-border/60 bg-background/95 px-5 py-3 shadow-luxe backdrop-blur">
            <span className="font-serif text-3xl font-light leading-none text-gold">✦</span>
            <span className="text-[0.58rem] font-light leading-tight tracking-[0.16em] uppercase text-muted-foreground">Belleza<br />con amor local</span>
          </div>
        </div>
      </div>
    </section>
  )
}
