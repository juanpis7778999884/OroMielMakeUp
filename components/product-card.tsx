"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { motion } from "framer-motion"
import { Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatPrice, discountPercent } from "@/lib/format"
import { buildProductWhatsAppUrl } from "@/lib/whatsapp"
import { WhatsAppButton } from "@/components/whatsapp-button"
import { useCart } from "@/components/cart/cart-provider"
import type { Product } from "@/lib/types"

const PLACEHOLDER = "/assorted-cosmetics.png"
const BADGE_BASE = "rounded-none px-2.5 py-1 text-[0.56rem] font-light uppercase tracking-[0.18em]"

function statusBadge(product: Product) {
  if (product.status === "agotado" || product.stock <= 0) return { label: "Agotado", className: "bg-muted text-muted-foreground" }
  if (product.status === "oferta" || (product.compare_at_price && product.compare_at_price > product.price)) return { label: "Oferta", className: "bg-foreground text-background" }
  if (product.status === "nuevo") return { label: "Nuevo", className: "bg-background text-foreground border border-border" }
  return null
}

export function ProductCard({ product, whatsapp }: { product: Product; whatsapp?: string | null }) {
  const { addItem } = useCart()
  const [imageLoaded, setImageLoaded] = useState(false)
  const image = product.product_images?.[0]?.url ?? PLACEHOLDER
  const badge = statusBadge(product)
  const soldOut = product.status === "agotado" || product.stock <= 0
  const discount = discountPercent(product.price, product.compare_at_price)
  const waUrl = buildProductWhatsAppUrl(whatsapp, product.name, product.price)

  return (
    <article className="group flex min-w-0 flex-col">
      <Link href={`/producto/${product.slug}`} className="relative block aspect-[4/5] overflow-hidden border border-border/40 bg-[#f4f0e9] p-2 transition-shadow duration-500 hover:shadow-luxe sm:p-3">
        <div className="relative size-full overflow-hidden bg-secondary/40">
          <Image
            src={image || PLACEHOLDER}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            onLoad={() => setImageLoaded(true)}
            className={`object-contain p-2 transition-[filter,transform] duration-700 ease-out group-hover:scale-[1.035] ${imageLoaded ? "blur-0" : "scale-[1.02] blur-md"}`}
          />
        </div>
        <div className="pointer-events-none absolute inset-3 border border-foreground/5 transition-colors duration-500 group-hover:border-gold/40" />
        <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
          {badge && <Badge className={`${BADGE_BASE} ${badge.className}`}>{badge.label}</Badge>}
          {discount > 0 && !soldOut && <Badge className={`${BADGE_BASE} bg-gold text-gold-foreground`}>{`-${discount}%`}</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 pt-4">
        {product.category?.name && <span className="text-[0.6rem] font-light tracking-[0.2em] uppercase text-muted-foreground/70">{product.category.name}</span>}
        <Link href={`/producto/${product.slug}`} className="line-clamp-2 font-serif text-[1.2rem] font-light leading-snug text-foreground transition-colors duration-300 hover:text-gold">{product.name}</Link>
        <div className="mt-auto flex items-baseline gap-2.5 pt-3">
          <span className="text-[0.95rem] font-normal tracking-tight text-foreground tabular-nums">{formatPrice(product.price)}</span>
          {product.compare_at_price && product.compare_at_price > product.price && <span className="text-[0.78rem] font-light text-muted-foreground/60 line-through tabular-nums">{formatPrice(product.compare_at_price)}</span>}
        </div>
        {!soldOut ? (
          <motion.button
            type="button"
            onClick={() => addItem(product)}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 border border-foreground bg-foreground px-3 py-2.5 text-[0.65rem] font-medium tracking-[0.16em] uppercase text-background transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <Plus className="size-4" /> Agregar
          </motion.button>
        ) : (
          <button type="button" disabled className="mt-3 min-h-11 w-full border border-border/50 px-3 py-2.5 text-[0.65rem] uppercase tracking-widest text-muted-foreground/60">Agotado</button>
        )}
        <div className="pt-1"><WhatsAppButton url={waUrl} productId={product.id} productName={product.name} price={product.price} whatsapp={whatsapp} soldOut={soldOut} /></div>
      </div>
    </article>
  )
}
