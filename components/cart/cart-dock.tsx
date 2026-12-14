"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowUpRight, ShoppingBasket } from "lucide-react"
import { useCart } from "@/components/cart/cart-provider"
import { formatPrice } from "@/lib/format"

const PLACEHOLDER = "/assorted-cosmetics.png"
/** Permite abrir el pedido desde otra barra (la de compra del producto). */
export const OPEN_CART_EVENT = "oromiel:abrir-pedido"

export function CartDock() {
  const { items, itemCount, total, setQuantity, removeItem, clearCart } = useCart()
  const [expanded, setExpanded] = useState(false)
  // en la página de producto, en celular, manda la barra de compra
  const onProduct = usePathname().startsWith("/producto/")

  useEffect(() => {
    const open = () => setExpanded(true)
    window.addEventListener(OPEN_CART_EVENT, open)
    return () => window.removeEventListener(OPEN_CART_EVENT, open)
  }, [])

  useEffect(() => {
    if (!expanded) return
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false)
    }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [expanded])

  return (
    <>
      <AnimatePresence>
        {expanded && (
          <>
            <motion.button
              type="button"
              aria-label="Cerrar carrito"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setExpanded(false)}
              className="fixed inset-0 z-[70] cursor-default bg-espresso/45 backdrop-blur-[3px]"
            />
            <motion.section
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-x-2 bottom-[5.25rem] z-[80] mx-auto flex max-h-[min(76vh,46rem)] max-w-xl flex-col overflow-hidden border border-border/70 bg-background shadow-[0_24px_90px_rgba(31,23,15,0.24)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[min(29rem,calc(100vw-3rem))]"
              aria-label="Carrito de compras"
            >
              <div className="flex items-center justify-between border-b border-border/60 px-5 py-5 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center bg-foreground text-background"><ShoppingBag className="size-5" strokeWidth={1.4}/></span>
                  <div>
                    <p className="eyebrow">Tu selección</p>
                    <h2 className="font-serif text-2xl font-light">Mi carrito <span className="font-sans text-xs text-muted-foreground">({itemCount})</span></h2>
                  </div>
                </div>
                <button type="button" onClick={() => setExpanded(false)} aria-label="Cerrar carrito" className="flex size-11 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:bg-secondary hover:text-foreground"><X className="size-4"/></button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-6">
                {items.map(({ product, quantity }) => (
                  <motion.div layout key={product.id} className="flex gap-3 border-b border-border/50 py-4">
                    <div className="relative size-[5.25rem] shrink-0 overflow-hidden border border-border/50 bg-[#f3eee6] p-1.5">
                      <Image src={product.product_images?.[0]?.url || PLACEHOLDER} alt={product.name} fill sizes="84px" className="object-contain p-1.5"/>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="line-clamp-2 font-serif text-[1.05rem] leading-snug">{product.name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{formatPrice(product.price)} <span className="text-[0.65rem]">/ unidad</span></p>
                        </div>
                        <button type="button" onClick={() => removeItem(product.id)} aria-label={`Eliminar ${product.name}`} className="-mr-2 flex size-11 shrink-0 items-center justify-center text-muted-foreground transition hover:text-destructive"><Trash2 className="size-4"/></button>
                      </div>
                      <div className="flex items-end justify-between gap-3">
                        <div className="inline-flex items-center border border-border/70">
                          <button type="button" onClick={() => setQuantity(product.id, quantity - 1)} aria-label={`Disminuir ${product.name}`} className="flex size-11 items-center justify-center transition hover:bg-secondary"><Minus className="size-3"/></button>
                          <span className="min-w-8 text-center text-xs tabular-nums">{quantity}</span>
                          <button type="button" onClick={() => setQuantity(product.id, quantity + 1)} disabled={quantity >= product.stock} aria-label={`Aumentar ${product.name}`} className="flex size-11 items-center justify-center transition hover:bg-secondary disabled:opacity-30"><Plus className="size-3"/></button>
                        </div>
                        <strong className="text-sm font-medium tabular-nums">{formatPrice(product.price * quantity)}</strong>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="border-t border-border/70 bg-secondary/25 px-5 py-5 sm:px-6">
                <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Subtotal · {itemCount} {itemCount === 1 ? "producto" : "productos"}</span>
                  <span>{formatPrice(total)}</span>
                </div>
                <div className="mb-4 flex items-end justify-between">
                  <span className="text-[0.68rem] tracking-[0.18em] uppercase text-muted-foreground">Total del pedido</span>
                  <strong className="font-serif text-3xl font-light tabular-nums">{formatPrice(total)}</strong>
                </div>
                <Link href="/finalizar-pedido" onClick={() => setExpanded(false)} className="group flex min-h-12 w-full items-center justify-center gap-2 bg-foreground px-5 py-3 text-[0.68rem] font-semibold tracking-[0.17em] uppercase text-background transition hover:bg-gold hover:text-espresso">
                  <ShoppingBag className="size-4"/> Finalizar pedido <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-0.5"/>
                </Link>
                <div className="mt-3 flex items-center justify-between">
                  <p className="text-[0.65rem] leading-relaxed text-muted-foreground">Envío y disponibilidad se confirman por WhatsApp.</p>
                  <button type="button" onClick={clearCart} className="min-h-11 shrink-0 px-2 text-xs text-muted-foreground underline underline-offset-4 transition hover:text-destructive">Vaciar</button>
                </div>
              </div>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {itemCount > 0 && (
        <motion.div data-cartbar initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={`fixed inset-x-0 bottom-0 z-[75] pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-border/70 bg-background/95 px-3 pt-3 shadow-[0_-8px_35px_rgba(0,0,0,0.09)] backdrop-blur-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[min(29rem,calc(100vw-3rem))] sm:rounded-full sm:border sm:pb-3 sm:shadow-[0_12px_45px_rgba(31,23,15,0.16)] ${onProduct ? "max-lg:hidden" : ""}`}>
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <button type="button" onClick={() => setExpanded(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-espresso text-espresso-foreground"><ShoppingBasket className="size-5"/><motion.span key={itemCount} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gold text-[0.62rem] font-semibold text-espresso">{itemCount}</motion.span></span>
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Tu pedido</span>
                <span className="block truncate text-base font-medium tabular-nums">{formatPrice(total)}</span>
              </span>
            </button>
            <button type="button" onClick={() => setExpanded(true)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-espresso px-5 py-3 text-[0.8rem] font-medium text-espresso-foreground transition hover:bg-gold hover:text-espresso">
              Ver pedido <ArrowUpRight className="size-4"/>
            </button>
          </div>
        </motion.div>
      )}
    </>
  )
}
