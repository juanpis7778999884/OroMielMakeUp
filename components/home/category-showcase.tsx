"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { SectionHeading } from "@/components/deco/section-heading"
import type { Category } from "@/lib/types"

export function CategoryShowcase({ categories }: { categories: Category[] }) {
  const visibleCategories = categories.slice(0, 6)
  if (!visibleCategories.length) return null

  return (
    <section id="categorias" className="relative overflow-hidden bg-porcelain">
      <div aria-hidden="true" className="honeycomb pointer-events-none absolute -right-24 top-0 h-full w-1/2 opacity-50" />
      <div className="relative mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <SectionHeading
          title={<>Explora por <em className="text-gold">categorías</em></>}
          note="Encuentra ese detalle que va contigo. Tu próximo favorito está más cerca de lo que imaginas."
          action={
            <Link href="/catalogo" className="group inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-gold-ink">
              Ver todo el catálogo
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          }
        />

        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
          {visibleCategories.map((category, index) => (
            <li key={category.id} className={index === 0 ? "col-span-2 lg:col-span-1" : ""}>
              <Reveal delay={(index % 3) * 0.08} className="h-full">
                <Link
                  href={`/catalogo?categoria=${encodeURIComponent(category.slug)}`}
                  className="group relative block h-full min-h-44 overflow-hidden rounded-[4px] bg-background shadow-luxe transition-shadow duration-500 hover:shadow-luxe-lg sm:min-h-56 lg:min-h-72"
                >
                  {category.image_url ? (
                    <Image
                      src={category.image_url}
                      alt={category.name}
                      fill
                      sizes="(max-width: 639px) 90vw, (max-width: 1023px) 45vw, 32vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="honeycomb flex h-full min-h-44 items-center justify-center bg-gradient-to-br from-[#f7f0e4] via-[#eee2ce] to-[#dfc9a8] sm:min-h-56 lg:min-h-72">
                      <span className="font-serif text-7xl font-light italic text-gold-ink/35 sm:text-8xl">{category.name.charAt(0).toUpperCase()}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/10 to-transparent transition-opacity duration-500 group-hover:from-espresso/90" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-6">
                    <div className="min-w-0">
                      <span className="mb-1 block text-[0.62rem] font-medium uppercase tracking-[0.24em] text-champagne/90">Colección {String(index + 1).padStart(2, "0")}</span>
                      <h3 className="break-words font-serif text-2xl font-medium leading-tight text-white sm:text-3xl lg:text-4xl">{category.name}</h3>
                    </div>
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/50 text-white transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-espresso">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
        {categories.length > visibleCategories.length && (
          <p className="mt-5 text-center text-xs font-light text-muted-foreground">
            Descubre más de {visibleCategories.length} categorías en nuestro catálogo.
          </p>
        )}
      </div>
    </section>
  )
}
