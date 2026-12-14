"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { useCart } from "@/components/cart/cart-provider"
import { OPEN_CART_EVENT } from "@/components/cart/cart-dock"
import { ProductRail } from "@/components/home/product-rail"
import { formatPrice, discountPercent } from "@/lib/format"
import { buildProductWhatsAppUrl } from "@/lib/whatsapp"
import type { Product } from "@/lib/types"
import { ChevronLeft, ChevronRight, Check, Plus, Share2, ShoppingBasket } from "lucide-react"
import { FaWhatsapp } from "react-icons/fa"
import { cn } from "@/lib/utils"

const PLACEHOLDER = "/assorted-cosmetics.png"

function Accordion({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-border">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-serif text-xl [&::-webkit-details-marker]:hidden">
        {title}
        <Plus aria-hidden="true" className="size-4 shrink-0 text-gold-ink transition-transform group-open:rotate-45" />
      </summary>
      <div className="whitespace-pre-line break-words pb-5 text-sm font-light leading-[1.85] text-muted-foreground">{children}</div>
    </details>
  )
}

function statusInfo(product: Product) {
  if (product.status === "agotado" || product.stock <= 0)
    return { label: "Agotado", className: "bg-muted text-muted-foreground" }
  if (product.status === "oferta" || (product.compare_at_price && product.compare_at_price > product.price))
    return { label: "Oferta", className: "bg-espresso text-espresso-foreground" }
  if (product.status === "nuevo")
    return { label: "Nuevo", className: "bg-background text-foreground border border-gold/50" }
  return { label: "Disponible", className: "bg-foreground/10 text-foreground" }
}

type Props = {
  product: Product
  related: Product[]
  whatsapp?: string | null
}

export function ProductDetail({ product, related, whatsapp }: Props) {
  const { addItem, itemCount } = useCart()
  const images = useMemo(
    () =>
      (product.product_images ?? [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order),
    [product.product_images],
  )

  const [activeIdx, setActiveIdx] = useState(0)
  const [added, setAdded] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(null)
  const slides = images.length > 0 ? images : [{ id: "placeholder", url: PLACEHOLDER }]

  const discount = discountPercent(product.price, product.compare_at_price)
  const status = statusInfo(product)
  const soldOut = product.status === "agotado" || product.stock <= 0

  const waUrl = buildProductWhatsAppUrl(whatsapp, product.name, product.price)
  function handleWhatsAppClick() {
  const blob = new Blob(
    [
      JSON.stringify({
        productId: product.id,
        type: "whatsapp",
      }),
    ],
    { type: "application/json" },
  )

  navigator.sendBeacon("/api/track", blob)
}


  useEffect(() => {
    navigator.sendBeacon("/api/track", JSON.stringify({ productId: product.id, type: "view" }))
  }, [product.id])

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  function goTo(index: number) {
    const track = trackRef.current
    if (!track) return
    const target = (index + slides.length) % slides.length
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    track.scrollTo({ left: target * track.clientWidth, behavior: reduce ? "auto" : "smooth" })
  }

  function handleScroll() {
    const track = trackRef.current
    if (track?.clientWidth) setActiveIdx(Math.round(track.scrollLeft / track.clientWidth))
  }

  function handleAdd() {
    addItem(product)
    setAdded(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setAdded(false), 1400)
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({
        title: product.name,
        text: product.description?.slice(0, 120) ?? product.name,
        url: window.location.href,
      }).catch(() => {})
    } else {
      navigator.clipboard?.writeText(window.location.href)
    }
  }

  const comparePrice = product.compare_at_price && product.compare_at_price > product.price ? product.compare_at_price : null
  const addClass = cn(
    "inline-flex min-h-13 items-center justify-center gap-2 rounded-full text-sm font-medium transition-[color,background-color,transform] active:scale-[0.98] disabled:bg-muted disabled:text-muted-foreground",
    added ? "bg-gold text-espresso" : "bg-espresso text-espresso-foreground hover:bg-gold hover:text-espresso",
  )
  const addLabel = soldOut ? "Agotado" : added ? "Agregado" : "Agregar al pedido"

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-12 pt-3 sm:px-8 sm:pt-6 lg:px-14">
      <nav aria-label="Ruta" className="mb-3 flex min-w-0 items-center gap-2 text-sm font-light text-muted-foreground sm:mb-6">
        <Link href="/catalogo" className="inline-flex min-h-11 shrink-0 items-center hover:text-foreground">Catálogo</Link>
        {product.category && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/catalogo?categoria=${product.category.slug}`} className="inline-flex min-h-11 max-w-[40%] items-center hover:text-foreground">
              <span className="truncate">{product.category.name}</span>
            </Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="min-w-0 truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[1fr_1fr] lg:items-start lg:gap-14">
        {/* Galería: se desliza con el dedo */}
        <div className="-mx-5 min-w-0 sm:mx-auto sm:w-full sm:max-w-xl lg:max-w-none">
          <div className="relative">
            <div
              ref={trackRef}
              onScroll={handleScroll}
              tabIndex={slides.length > 1 ? 0 : undefined}
              aria-label={`Fotos de ${product.name}`}
              role="group"
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto bg-porcelain sm:rounded-[4px]"
            >
              {slides.map((slide, i) => (
                <div key={slide.id} className="relative aspect-square w-full shrink-0 snap-center sm:aspect-[4/5]">
                  <Image
                    src={slide.url}
                    alt={slides.length > 1 ? `${product.name}, foto ${i + 1}` : product.name}
                    fill
                    priority={i === 0}
                    sizes="(max-width: 639px) 100vw, (max-width: 1023px) 576px, (max-width: 1400px) 50vw, 640px"
                    className="object-contain p-5"
                  />
                </div>
              ))}
            </div>
            <div className="pointer-events-none absolute left-4 top-4 flex flex-col items-start gap-1.5 text-xs font-medium">
              <span className={cn("rounded-full px-3 py-1", status.className)}>{status.label}</span>
              {discount > 0 && !soldOut && <span className="rounded-full bg-gold px-3 py-1 text-espresso">-{discount}%</span>}
            </div>
            {slides.length > 1 && (
              <>
                <button type="button" onClick={() => goTo(activeIdx - 1)} aria-label="Foto anterior" className="absolute left-3 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 sm:flex">
                  <ChevronLeft className="size-5" strokeWidth={1.5} />
                </button>
                <button type="button" onClick={() => goTo(activeIdx + 1)} aria-label="Foto siguiente" className="absolute right-3 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 sm:flex">
                  <ChevronRight className="size-5" strokeWidth={1.5} />
                </button>
                <span aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-background/90 px-3 py-1 text-xs tabular-nums">
                  {activeIdx + 1} / {slides.length}
                </span>
              </>
            )}
          </div>
          {slides.length > 1 && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-5 py-1 sm:px-1">
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Ver foto ${i + 1}`}
                  aria-current={i === activeIdx}
                  className={cn("relative size-16 shrink-0 overflow-hidden rounded-[4px] bg-porcelain ring-1", i === activeIdx ? "ring-2 ring-gold" : "ring-border")}
                >
                  <Image src={slide.url} alt="" fill sizes="64px" className="object-contain p-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Información */}
        <div className="min-w-0">
          {product.brand && <p className="font-serif text-lg italic text-gold-ink">{product.brand}</p>}
          <h1 className="text-balance break-words font-serif text-4xl font-light leading-[1.05] tracking-[-0.015em] sm:text-5xl">{product.name}</h1>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-light tabular-nums">{formatPrice(product.price)}</span>
            {comparePrice && <span className="text-base text-muted-foreground line-through tabular-nums">{formatPrice(comparePrice)}</span>}
          </div>
          <p className={cn("mt-2 text-sm", soldOut ? "font-medium text-destructive" : "text-muted-foreground")}>
            {soldOut ? "Agotado por ahora" : `${product.stock} ${product.stock === 1 ? "unidad disponible" : "unidades disponibles"}`}
            {product.is_bestseller && " · Uno de los más vendidos"}
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button type="button" onClick={handleAdd} disabled={soldOut} className={cn(addClass, "hidden lg:inline-flex")}>
              {added && <Check className="size-4" />}
              {addLabel}
            </button>
            <div className="flex gap-3">
              <a href={waUrl} target="_blank" rel="noopener noreferrer" onClick={handleWhatsAppClick} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-gold/60 px-5 text-sm font-medium transition-colors hover:bg-gold/10">
                <FaWhatsapp className="size-5 text-[#128c4a]" aria-hidden="true" /> Consultar por WhatsApp
              </a>
              <button type="button" onClick={handleShare} aria-label="Compartir producto" className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border hover:border-gold">
                <Share2 className="size-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="mt-8 border-t border-border">
            {product.description && <Accordion title="Descripción" open>{product.description}</Accordion>}
            {product.ingredients && <Accordion title="Ingredientes">{product.ingredients}</Accordion>}
            <Accordion title="Detalles">
              {[
                product.brand && `Marca: ${product.brand}`,
                product.category && `Categoría: ${product.category.name}`,
                "La entrega y la disponibilidad se confirman por WhatsApp.",
              ].filter(Boolean).join("\n")}
            </Accordion>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16 sm:mt-24">
          <h2 className="mb-6 font-serif text-3xl font-light sm:text-5xl">También te puede <em className="text-gold">gustar</em></h2>
          <ProductRail products={related} whatsapp={whatsapp} />
        </section>
      )}

      {/* Barra de compra fija en celular y tablet */}
      <div data-buybar className="fixed inset-x-0 bottom-0 z-[60] border-t border-gold/30 bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_rgba(50,35,20,0.1)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <span className="block truncate text-lg font-medium leading-tight tabular-nums">{formatPrice(product.price)}</span>
            {comparePrice && <span className="block truncate text-xs text-muted-foreground line-through tabular-nums">{formatPrice(comparePrice)}</span>}
          </div>
          {itemCount > 0 && (
            <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CART_EVENT))} aria-label={`Ver pedido, ${itemCount} ${itemCount === 1 ? "producto" : "productos"}`} className="relative flex size-12 shrink-0 items-center justify-center rounded-full border border-border">
              <ShoppingBasket className="size-5" strokeWidth={1.5} />
              <span key={itemCount} className="animate-fade-up absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-gold text-[0.65rem] font-semibold text-espresso">{itemCount}</span>
            </button>
          )}
          <button type="button" onClick={handleAdd} disabled={soldOut} className={cn(addClass, "shrink-0 px-5")}>
            {added && <Check className="size-4" />}
            {addLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
