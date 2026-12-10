"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { publishProduct } from "@/lib/actions/products"
import { formatPrice } from "@/lib/format"
import { inputClass, fieldHint } from "@/lib/admin-styles"
import { cn } from "@/lib/utils"

export type PendingProduct = {
  id: string
  name: string
  brand: string | null
  description: string | null
  price: number
  stock: number
  category: string | null
  image: string | null
}

export function QuickPriceList({ products }: { products: PendingProduct[] }) {
  const [published, setPublished] = useState<Set<string>>(new Set())
  const pending = products.filter((p) => !published.has(p.id))

  function focusNext(currentId: string) {
    const idx = pending.findIndex((p) => p.id === currentId)
    const next = pending[idx + 1]
    if (next) {
      // Espera a que React quite la fila publicada
      setTimeout(() => document.getElementById(`price-${next.id}`)?.focus(), 50)
    }
  }

  if (pending.length === 0) {
    return (
      <div className="border border-border/30 bg-background p-16 text-center">
        <h3 className="text-[0.92rem] font-light text-foreground">¡Todo publicado!</h3>
        <p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">
          No quedan productos sin precio ni stock.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {published.size > 0 && (
        <p className={fieldHint}>{published.size} publicados en esta sesión.</p>
      )}
      {pending.map((p, i) => (
        <PriceRow
          key={p.id}
          product={p}
          autoFocus={i === 0}
          onPublished={() => {
            focusNext(p.id)
            setPublished((s) => new Set(s).add(p.id))
          }}
        />
      ))}
    </div>
  )
}

function PriceRow({
  product,
  autoFocus,
  onPublished,
}: {
  product: PendingProduct
  autoFocus: boolean
  onPublished: () => void
}) {
  const [price, setPrice] = useState(product.price > 0 ? String(product.price) : "")
  const [stock, setStock] = useState(product.stock > 0 ? String(product.stock) : "1")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const priceNum = Number(price.replace(/[^\d]/g, ""))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const stockNum = parseInt(stock, 10)
    startTransition(async () => {
      const res = await publishProduct(product.id, priceNum, isNaN(stockNum) ? -1 : stockNum)
      if (res.ok) onPublished()
      else setError(res.error)
    })
  }

  return (
    <form
      onSubmit={submit}
      className={cn(
        "flex flex-col gap-4 border border-border/30 bg-background p-3 sm:flex-row sm:items-center",
        isPending && "opacity-60",
      )}
    >
      <div className="relative size-24 shrink-0 overflow-hidden bg-secondary/60 sm:size-20">
        {product.image ? (
          <Image src={product.image} alt={product.name} fill sizes="96px" className="object-cover" unoptimized />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground/30">--</div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <Link
            href={`/admin/productos/${product.id}/editar`}
            className="text-[0.88rem] font-light text-foreground hover:underline"
            target="_blank"
          >
            {product.name}
          </Link>
          <span className="text-[0.72rem] font-light text-muted-foreground/70">
            {[product.brand, product.category].filter(Boolean).join(" · ") || "Sin categoría"}
          </span>
        </div>
        {product.description && (
          <p className="mt-1 line-clamp-2 text-[0.78rem] font-light text-muted-foreground">
            {product.description}
          </p>
        )}
        {error && <p className="mt-1 text-[0.75rem] text-destructive">{error}</p>}
      </div>

      <div className="flex items-end gap-2">
        <label className="w-32">
          <span className={fieldHint}>Precio {priceNum > 0 ? `(${formatPrice(priceNum)})` : ""}</span>
          <input
            id={`price-${product.id}`}
            className={inputClass}
            inputMode="numeric"
            placeholder="25000"
            value={price}
            autoFocus={autoFocus}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
        <label className="w-20">
          <span className={fieldHint}>Cantidad</span>
          <input
            className={inputClass}
            type="number"
            min={0}
            step={1}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            required
          />
        </label>
        <Button type="submit" className="h-11" disabled={isPending || priceNum <= 0}>
          {isPending ? "…" : "Publicar"}
        </Button>
      </div>
    </form>
  )
}
