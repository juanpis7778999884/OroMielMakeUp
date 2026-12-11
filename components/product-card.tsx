"use client"

import Link from "next/link"
import Image from "next/image"
import { ShoppingBag } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatPrice, discountPercent } from "@/lib/format"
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

export function ProductCard({ product }: { product: Product; whatsapp?: string | null }) {
  const { addItem, items } = useCart()
  const image = product.product_images?.[0]?.url ?? PLACEHOLDER
  const badge = statusBadge(product)
  const soldOut = product.status === "agotado" || product.stock <= 0
  const discount = discountPercent(product.price, product.compare_at_price)
  const quantityInCart = items.find((item) => item.id === product.id)?.quantity ?? 0

  return (
    <article className="group flex min-w-0 flex-col">
      <Link href={`/producto/${product.slug}`} aria-label={`Ver ${product.name}`} className="relative block aspect-[4/5] overflow-hidden bg-secondary/50 transition-shadow duration-500 hover:shadow-luxe">
        <Image src={image} alt={product.name} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]" />
        <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
          {badge && <Badge className={`${BADGE_BASE} ${badge.className}`}>{badge.label}</Badge>}
          {discount > 0 && !soldOut && <Badge className={`${BADGE_BASE} bg-gold text-gold-foreground`}>{`-${discount}%`}</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 pt-3 sm:pt-4">
        {product.category?.name && <span className="text-[0.58rem] font-light tracking-[0.16em] uppercase text-muted-foreground/70">{product.category.name}</span>}
        <Link href={`/producto/${product.slug}`} className="line-clamp-2 min-h-[2.8em] font-serif text-[1.05rem] font-light leading-snug text-foreground transition-colors hover:text-gold sm:text-[1.2rem]">{product.name}</Link>
        <div className="mt-auto flex flex-wrap items-baseline gap-2 pt-2">
          <span className="text-[0.9rem] font-medium tracking-tight text-foreground tabular-nums sm:text-[0.95rem]">{formatPrice(product.price)}</span>
          {product.compare_at_price && product.compare_at_price > product.price && <span className="text-[0.75rem] font-light text-muted-foreground/60 line-through tabular-nums">{formatPrice(product.compare_at_price)}</span>}
        </div>
        <button
          type="button"
          disabled={soldOut}
          onClick={() => addItem(product)}
          className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 border border-foreground/35 bg-transparent px-2 py-2.5 text-[0.62rem] font-medium tracking-[0.12em] uppercase text-foreground transition-colors hover:bg-foreground hover:text-background disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground sm:text-[0.68rem]"
        >
          <ShoppingBag className="size-3.5" />
          {soldOut ? "Agotado" : quantityInCart ? `Agregado · ${quantityInCart}` : "+ Agregar"}
        </button>
      </div>
    </article>
  )
}
