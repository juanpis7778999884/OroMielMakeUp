"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { Product } from "@/lib/types"

export type CartItem = {
  id: string
  name: string
  slug: string
  price: number
  image: string | null
  quantity: number
  stock: number
}

type CartContextValue = {
  items: CartItem[]
  itemCount: number
  total: number
  addItem: (product: Product) => void
  setQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clearCart: () => void
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = "oromiel-cart-v1"

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as CartItem[]
        if (Array.isArray(parsed)) setItems(parsed.filter((item) =>
          item && typeof item.id === "string" && typeof item.price === "number" &&
          typeof item.quantity === "number" && item.quantity > 0
        ))
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  function addItem(product: Product) {
    if (product.stock <= 0 || product.status === "agotado") return
    setItems((current) => {
      const existing = current.find((item) => item.id === product.id)
      if (existing) {
        return current.map((item) => item.id === product.id
          ? { ...item, quantity: Math.min(item.quantity + 1, product.stock), stock: product.stock }
          : item)
      }
      return [...current, {
        id: product.id,
        name: product.name,
        slug: product.slug,
        price: product.price,
        image: product.product_images?.[0]?.url ?? null,
        quantity: 1,
        stock: product.stock,
      }]
    })
  }

  function setQuantity(id: string, quantity: number) {
    setItems((current) => current.map((item) => item.id === id
      ? { ...item, quantity: Math.max(1, Math.min(Math.floor(quantity) || 1, item.stock)) }
      : item))
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id))
  }

  function clearCart() {
    setItems([])
  }

  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    addItem,
    setQuantity,
    removeItem,
    clearCart,
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error("useCart debe usarse dentro de CartProvider")
  return context
}
