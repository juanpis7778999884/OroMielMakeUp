"use client"

import { useState } from "react"
import { Minus, Plus, ShoppingBag, Trash2, X, MessageCircle } from "lucide-react"
import { useCart } from "@/components/cart/cart-provider"
import { formatPrice } from "@/lib/format"

const WHATSAPP_NUMBER = "573223719868"

export function CartDock() {
  const { items, itemCount, total, setQuantity, removeItem, clearCart } = useCart()
  const [expanded, setExpanded] = useState(false)

  if (itemCount === 0) return null

  function sendOrder() {
    const lines = items.map(({ product, quantity }) =>
      `• ${product.name} x${quantity} — ${formatPrice(product.price * quantity)}`)
    const message = [
      "Hola Oromiel Makeup, quiero realizar este pedido:",
      "",
      ...lines,
      "",
      `Total de productos: ${itemCount}`,
      `Total: ${formatPrice(total)}`,
      "",
      "Quedo pendiente de confirmar disponibilidad, envío y forma de pago.",
    ].join("\n")
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer")
  }

  return (
    <>
      {expanded && (
        <div className="fixed inset-0 z-[70] bg-espresso/35 backdrop-blur-[2px]" onClick={() => setExpanded(false)} />
      )}
      {expanded && (
        <section className="fixed inset-x-3 bottom-[5.5rem] z-[80] mx-auto max-h-[65vh] max-w-xl overflow-y-auto border border-border bg-background p-4 shadow-2xl sm:inset-x-auto sm:right-6 sm:w-[28rem] sm:p-6" aria-label="Carrito de compras">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">Tu selección</p>
              <h2 className="font-serif text-2xl font-light">Mi carrito</h2>
            </div>
            <button type="button" onClick={() => setExpanded(false)} aria-label="Cerrar carrito" className="p-2 text-muted-foreground hover:text-foreground"><X className="size-5" /></button>
          </div>
          <div className="divide-y divide-border/70">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{product.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{formatPrice(product.price)} c/u</p>
                  <div className="mt-2 flex items-center gap-3">
                    <button type="button" onClick={() => setQuantity(product.id, quantity - 1)} aria-label={`Disminuir ${product.name}`} className="border border-border p-1"><Minus className="size-3" /></button>
                    <span className="min-w-4 text-center text-xs tabular-nums">{quantity}</span>
                    <button type="button" onClick={() => setQuantity(product.id, quantity + 1)} disabled={quantity >= product.stock} aria-label={`Aumentar ${product.name}`} className="border border-border p-1 disabled:opacity-30"><Plus className="size-3" /></button>
                    <button type="button" onClick={() => removeItem(product.id)} aria-label={`Eliminar ${product.name}`} className="ml-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
                <p className="shrink-0 text-sm tabular-nums">{formatPrice(product.price * quantity)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Total</span>
            <strong className="text-lg tabular-nums">{formatPrice(total)}</strong>
          </div>
          <button type="button" onClick={clearCart} className="mt-3 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">Vaciar carrito</button>
        </section>
      )}
      <div className="fixed inset-x-0 bottom-0 z-[75] border-t border-border/70 bg-background/95 px-3 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-xl sm:inset-x-auto sm:bottom-5 sm:right-6 sm:w-[min(34rem,calc(100vw-3rem))] sm:border">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <button type="button" onClick={() => setExpanded((value) => !value)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center bg-foreground text-background"><ShoppingBag className="size-4" /></span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium">{itemCount} {itemCount === 1 ? "producto" : "productos"}</span>
              <span className="block text-sm font-semibold tabular-nums">{formatPrice(total)}</span>
            </span>
          </button>
          <button type="button" onClick={sendOrder} className="inline-flex shrink-0 items-center gap-2 bg-[#25D366] px-4 py-3 text-[0.65rem] font-semibold tracking-wider uppercase text-white transition hover:bg-[#1fb85a]">
            <MessageCircle className="size-4" /> Enviar pedido
          </button>
        </div>
      </div>
    </>
  )
}
