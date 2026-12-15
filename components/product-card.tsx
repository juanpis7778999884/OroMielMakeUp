"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import Image from "next/image"
import { Check, Plus } from "lucide-react"
import { formatPrice, discountPercent } from "@/lib/format"
import { buildProductWhatsAppUrl } from "@/lib/whatsapp"
import { WhatsAppButton } from "@/components/whatsapp-button"
import { useCart } from "@/components/cart/cart-provider"
import { cn } from "@/lib/utils"
import type { Product } from "@/lib/types"

const PLACEHOLDER = "/assorted-cosmetics.png"
const BADGE = "rounded-full px-2.5 py-1 text-[0.68rem] font-medium leading-none"

function statusBadge(product: Product) {
  if (product.status === "agotado" || product.stock <= 0) return { label: "Agotado", className: "bg-muted text-muted-foreground" }
  if (product.status === "oferta" || (product.compare_at_price && product.compare_at_price > product.price)) return { label: "Oferta", className: "bg-espresso text-espresso-foreground" }
  if (product.status === "nuevo") return { label: "Nuevo", className: "bg-background text-foreground border border-gold/50" }
  return null
}

export function ProductCard({ product, whatsapp }: { product: Product; whatsapp?: string | null }) {
  const { addItem } = useCart()
  const [added, setAdded] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(null)
  const image = product.product_images?.[0]?.url || PLACEHOLDER
  const badge = statusBadge(product)
  const soldOut = product.status === "agotado" || product.stock <= 0
  const discount = discountPercent(product.price, product.compare_at_price)
  const waUrl = buildProductWhatsAppUrl(whatsapp, product.name, product.price)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  function handleAdd() {
    addItem(product)
    setAdded(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setAdded(false), 1400)
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12, margin: "0px 0px -36px 0px" }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
      className="product-card-motion group flex h-full min-w-0 flex-col"
    >
      <Link href={`/producto/${product.slug}`} className={cn("product-visual relative block aspect-[4/5] overflow-hidden rounded-[4px] bg-porcelain", !imageLoaded && "animate-shimmer-premium")}
        data-loaded={imageLoaded}>
        <Image
          src={image}
          alt={product.name}
          fill
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageLoaded(true)}
          sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, (max-width: 1600px) 25vw, 380px"
          className={cn("product-image object-contain p-3 transition-[transform,opacity] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.075]", imageLoaded ? "opacity-100" : "opacity-0")}
        />
        <span aria-hidden="true" className="product-image-glint pointer-events-none absolute inset-0 z-[1]" />
        <span className="absolute left-2 top-2 z-[2] flex flex-col items-start gap-1">
          {badge && <span className={cn(BADGE, badge.className)}>{badge.label}</span>}
          {discount > 0 && !soldOut && <span className={cn(BADGE, "bg-gold text-espresso")}>-{discount}%</span>}
        </span>
      </Link>
      <div className="flex flex-1 flex-col pt-3">
        {product.category?.name && <span className="truncate text-xs font-light text-muted-foreground">{product.category.name}</span>}
        <Link href={`/producto/${product.slug}`} className="mt-0.5 line-clamp-2 break-words font-serif text-[1.15rem] font-medium leading-[1.2] text-foreground transition-colors hover:text-gold-ink">
          {product.name}
        </Link>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-[0.95rem] font-medium tabular-nums">{formatPrice(product.price)}</span>
          {product.compare_at_price && product.compare_at_price > product.price && (
            <span className="text-xs text-muted-foreground line-through tabular-nums">{formatPrice(product.compare_at_price)}</span>
          )}
        </div>
        {soldOut ? (
          <button type="button" disabled className="mt-3 min-h-11 w-full rounded-full border border-border text-sm text-muted-foreground">Agotado</button>
        ) : (
          <div className="mt-3 flex gap-1.5 sm:gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              onClick={handleAdd}
              aria-label={`Agregar ${product.name} al pedido`}
              className={cn(
                "inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-[0.8rem] font-medium transition-[color,background-color,transform] duration-200 active:scale-[0.97]",
                added ? "bg-gold text-espresso" : "bg-espresso text-espresso-foreground hover:bg-gold hover:text-espresso",
              )}
            >
              {added ? <Check className="size-4" /> : <Plus className="size-4" />}
              {added ? "Agregado" : "Agregar"}
            </motion.button>
            <WhatsAppButton url={waUrl} productId={product.id} productName={product.name} />
          </div>
        )}
      </div>
    </motion.article>
  )
}
