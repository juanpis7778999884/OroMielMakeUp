"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { Product } from "@/lib/types"

type CartLine = {
  product: Pick<Product, "id" | "name" | "slug" | "price" | "stock" | "status" | "product_images">
  quantity: number
}
type CartContextValue = {
  items: CartLine[]
  itemCount: number
  total: number
  notice: string | null
  dismissNotice: () => void
  addItem: (product: Product) => void
  setQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clearCart: () => void
}
const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = "oromiel-shopping-cart-v1"

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as CartLine[]
        if (Array.isArray(parsed)) setItems(parsed.filter((line) => line?.product?.id && line.quantity > 0))
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items, ready])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(null), 2600)
    return () => window.clearTimeout(timeout)
  }, [notice])

  const addItem = useCallback((product: Product) => {
    if (product.stock <= 0 || product.status === "agotado") return
    setItems((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      if (existing) {
        return current.map((line) => line.product.id === product.id
          ? { ...line, product, quantity: Math.min(line.quantity + 1, product.stock) }
          : line)
      }
      return [...current, {
        product: {
          id: product.id, name: product.name, slug: product.slug, price: product.price,
          stock: product.stock, status: product.status, product_images: product.product_images,
        },
        quantity: 1,
      }]
    })
    setNotice(`${product.name} agregado al pedido`)
  }, [])

  const setQuantity = useCallback((id: string, quantity: number) => {
    setItems((current) => current.flatMap((line) => {
      if (line.product.id !== id) return [line]
      const next = Math.min(Math.max(0, quantity), line.product.stock)
      return next === 0 ? [] : [{ ...line, quantity: next }]
    }))
  }, [])
  const removeItem = useCallback((id: string) => {
    setItems((current) => current.filter((line) => line.product.id !== id))
    setNotice("Producto eliminado del pedido")
  }, [])
  const clearCart = useCallback(() => {
    setItems([])
    setNotice("Tu carrito está vacío")
  }, [])
  const dismissNotice = useCallback(() => setNotice(null), [])

  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((sum, line) => sum + line.quantity, 0),
    total: items.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
    notice, dismissNotice, addItem, setQuantity, removeItem, clearCart,
  }), [items, notice, dismissNotice, addItem, setQuantity, removeItem, clearCart])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error("useCart debe utilizarse dentro de CartProvider")
  return context
}
