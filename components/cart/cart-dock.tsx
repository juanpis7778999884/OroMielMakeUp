"use client"

import { useState } from "react"
import Image from "next/image"
import { Minus, Plus, ShoppingBag, Trash2, X, MessageCircle } from "lucide-react"
import { useCart } from "@/components/cart/cart-provider"
import { formatPrice } from "@/lib/format"

const WHATSAPP_NUMBER = "573223719868"

function buildOrderMessage(items: ReturnType<typeof useCart>["items"], total: number) {
  const lines = items.map((item) =>
    `• ${item.name} — ${item.quantity} x ${formatPrice(item.price)} = ${formatPrice(item.price * item.quantity)}`
  )
  return [
    "Hola Oromiel Makeup 💛 Quiero realizar este pedido:",
    "",
    ...lines,
    "",
    `*Total de productos: ${formatPrice(total)}*`,
    "",
    "Quedo pendiente para confirmar disponibilidad, envío y forma de pago. ¡Gracias!",
  ].join("\n")
}

export function CartDock() {
  const { items, itemCount, total, setQuantity, removeItem } = useCart()
  const [open, setOpen] = useState(false)

  if (!itemCount) return null

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildOrderMessage(items, total))}`

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-[70] border-t border-border/70 bg-background/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <button type="button" onClick={() => setOpen(true)} className="min-w-0 text-left">
            <span className="block text-[0.62rem] font-medium tracking-[0.16em] uppercase text-muted-foreground">Mi pedido</span>
            <span className="block truncate text-sm font-medium text-foreground">{itemCount} {itemCount === 1 ? "producto" : "productos"} · {formatPrice(total)}</span>
          </button>
          <button type="button" onClick={() => setOpen(true)} className="inline-flex shrink-0 items-center gap-2 bg-foreground px-4 py-3 text-xs font-medium tracking-wide text-background transition hover:bg-gold sm:px-6">
            <ShoppingBag className="size-4" />
            Ver pedido
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="cart-title" className="flex max-h-[88dvh] w-full max-w-xl flex-col bg-background shadow-2xl">
            <header className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 id="cart-title" className="font-serif text-2xl">Mi pedido</h2>
                <p className="text-xs text-muted-foreground">{itemCount} {itemCount === 1 ? "producto" : "productos"}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar pedido" className="p-2"><X className="size-5" /></button>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              {items.map((item) => (
                <article key={item.id} className="flex gap-3 border-b border-border/60 pb-4">
                  <div className="relative size-20 shrink-0 overflow-hidden bg-secondary">
                    {item.image && <Image src={item.image} alt={item.name} fill sizes="80px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 font-serif text-lg">{item.name}</h3>
                    <p className="mt-1 text-sm">{formatPrice(item.price)}</p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center border border-border">
                        <button type="button" aria-label={`Disminuir ${item.name}`} onClick={() => setQuantity(item.id, item.quantity - 1)} className="p-2"><Minus className="size-3" /></button>
                        <span className="min-w-7 text-center text-sm tabular-nums">{item.quantity}</span>
                        <button type="button" aria-label={`Aumentar ${item.name}`} disabled={item.quantity >= item.stock} onClick={() => setQuantity(item.id, item.quantity + 1)} className="p-2 disabled:opacity-30"><Plus className="size-3" /></button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /> Quitar</button>
                    </div>
                  </div>
                  <p className="shrink-0 text-sm font-medium tabular-nums">{formatPrice(item.price * item.quantity)}</p>
                </article>
              ))}
            </div>
            <footer className="border-t border-border bg-secondary/30 p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total de productos</span>
                <strong className="text-lg tabular-nums">{formatPrice(total)}</strong>
              </div>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="flex w-full items-center justify-center gap-2 bg-[#168b52] px-5 py-4 text-sm font-medium text-white transition hover:bg-[#117443]">
                <MessageCircle className="size-4" /> Enviar pedido por WhatsApp
              </a>
              <p className="mt-3 text-center text-[0.68rem] leading-relaxed text-muted-foreground">El envío y la disponibilidad se confirman directamente por WhatsApp.</p>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
