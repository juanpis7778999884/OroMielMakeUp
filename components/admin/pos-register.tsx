"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Search, ShoppingBag, Plus, Minus, Trash2, Store, ReceiptText, PackagePlus, CheckCircle2 } from "lucide-react"
import { formatPrice } from "@/lib/format"

type Product = {
  id: string
  name: string
  slug: string
  price: number
  stock: number
  status: string
  category_id: string | null
  image: string | null
}
type Category = { id: string; name: string }
type CartLine = { product: Product; quantity: number }

export function PosRegister({
  initialProducts,
  categories,
}: {
  initialProducts: Product[]
  categories: Category[]
}) {
  const [products, setProducts] = useState(initialProducts)
  const [search, setSearch] = useState("")
  const [categoryId, setCategoryId] = useState("all")
  const [cart, setCart] = useState<CartLine[]>([])
  const [paymentMethod, setPaymentMethod] = useState("efectivo")
  const [customerName, setCustomerName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState<{ saleNumber: string; total: number } | null>(null)
  const [showNewProduct, setShowNewProduct] = useState(false)
  const [newProduct, setNewProduct] = useState({ name: "", price: "", stock: "1", categoryId: "", description: "" })
  const resultsRef = useRef<HTMLDivElement>(null)

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesSearch = product.name.toLocaleLowerCase("es").includes(search.toLocaleLowerCase("es"))
    const matchesCategory = categoryId === "all" || product.category_id === categoryId
    return matchesSearch && matchesCategory
  }), [products, search, categoryId])

  useEffect(() => {
    if (!search.trim() && categoryId === "all") return
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [search, categoryId])

  const total = cart.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0)
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)

  function addProduct(product: Product) {
    setError("")
    setSuccess(null)
    if (product.stock < 1) return
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      if (existing) {
        if (existing.quantity >= product.stock) return current
        return current.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
      }
      return [...current, { product, quantity: 1 }]
    })
  }

  function changeQuantity(productId: string, amount: number) {
    setCart((current) => current.flatMap((line) => {
      if (line.product.id !== productId) return [line]
      const next = line.quantity + amount
      if (next < 1) return []
      if (next > line.product.stock) return [line]
      return [{ ...line, quantity: next }]
    }))
  }

  async function submitSale() {
    if (!cart.length || busy) return
    setBusy(true)
    setError("")
    setSuccess(null)
    try {
      const response = await fetch("/api/admin/ventas-fisicas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_sale",
          paymentMethod,
          customerName,
          items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo registrar la venta.")
      const sale = result.sale
      setSuccess({ saleNumber: sale.sale_number, total: Number(sale.total) })
      const quantities = new Map(cart.map((line) => [line.product.id, line.quantity]))
      setProducts((current) => current.map((product) => {
        const sold = quantities.get(product.id) ?? 0
        const stock = product.stock - sold
        return sold ? { ...product, stock, status: stock === 0 ? "agotado" : product.status } : product
      }))
      setCart([])
      setCustomerName("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error al registrar la venta.")
    } finally {
      setBusy(false)
    }
  }

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/admin/ventas-fisicas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_product",
          ...newProduct,
          price: Number(newProduct.price),
          stock: Number(newProduct.stock),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo crear el producto.")
      const product: Product = { ...result.product, image: null }
      setProducts((current) => [...current, product].sort((a, b) => a.name.localeCompare(b.name, "es")))
      setCart((current) => [...current, { product, quantity: 1 }])
      setSearch(product.name)
      setCategoryId("all")
      setShowNewProduct(false)
      setNewProduct({ name: "", price: "", stock: "1", categoryId: "", description: "" })
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el producto.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-muted-foreground"><Store className="size-4" /><span className="text-xs uppercase tracking-[0.18em]">OroMiel MakeUp · Caja</span></div>
          <h1 className="mt-2 font-serif text-2xl font-light text-foreground">Venta en punto físico</h1>
          <p className="mt-1 text-sm text-muted-foreground">Catálogo e inventario compartidos con la tienda virtual.</p>
        </div>
        <Link href="/admin/ventas-fisicas/historial" className="inline-flex h-9 items-center gap-2 border border-border/50 px-3 text-sm hover:bg-muted/50">
          <ReceiptText className="size-4" /> Historial de ventas
        </Link>
      </div>

      {error && <div role="alert" className="border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
      {success && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 border border-emerald-600/30 bg-emerald-600/5 px-4 py-3 text-sm">
          <div className="flex items-center gap-2"><CheckCircle2 className="size-5 text-emerald-600" /><span>Venta {success.saleNumber} registrada · {formatPrice(success.total)}</span></div>
          <button type="button" onClick={() => setSuccess(null)} className="text-xs underline">Cerrar</button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar producto por nombre..." className="h-10 w-full border border-border/50 bg-background pl-9 pr-3 text-sm outline-none focus:border-foreground/40" />
            </label>
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="h-10 min-w-44 border border-border/50 bg-background px-3 text-sm">
              <option value="all">Todas las categorías</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <button type="button" onClick={() => { setShowNewProduct((value) => !value); setError("") }} className="inline-flex h-10 items-center justify-center gap-2 border border-foreground/20 px-3 text-sm hover:bg-muted/50">
              <PackagePlus className="size-4" /> Nuevo producto
            </button>
          </div>

          {showNewProduct && (
            <form onSubmit={createProduct} className="space-y-4 border border-border/40 bg-card p-4 sm:p-5">
              <div><h2 className="font-medium">Crear producto rápido</h2><p className="mt-1 text-xs text-muted-foreground">Se guardará en el catálogo general. La fotografía es opcional.</p></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Nombre *
                  <input required minLength={2} maxLength={120} value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground" placeholder="Ej. Mini brillo labial" />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">Precio *
                  <input required type="number" min="0" step="100" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground" placeholder="15000" />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">Existencias iniciales *
                  <input required type="number" min="0" max="100000" step="1" value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground" />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Categoría
                  <select value={newProduct.categoryId} onChange={(e) => setNewProduct({ ...newProduct, categoryId: e.target.value })} className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground">
                    <option value="">Sin categoría</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Descripción (opcional)
                  <textarea rows={2} maxLength={1000} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full border border-border/50 bg-background px-3 py-2 text-sm text-foreground" placeholder="Descripción breve del producto" />
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setShowNewProduct(false)} className="h-9 border border-border/50 px-3 text-sm">Cancelar</button>
                <button disabled={busy} className="h-9 bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50">{busy ? "Guardando..." : "Crear y agregar a la venta"}</button>
              </div>
            </form>
          )}

          <div ref={resultsRef} id="pos-product-results" className="scroll-mt-24 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <button key={product.id} type="button" disabled={product.stock < 1} onClick={() => addProduct(product)} className="group flex min-w-0 items-center gap-3 border border-border/30 bg-card p-3 text-left transition hover:border-foreground/30 hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-45">
                <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden bg-secondary/50">
                  {product.image ? <Image src={product.image} alt={product.name} fill sizes="56px" className="object-contain p-1" unoptimized /> : <ShoppingBag className="size-5 text-muted-foreground/40" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">{product.name}</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">{formatPrice(Number(product.price))}</p>
                  <p className="mt-1 text-[0.68rem] text-muted-foreground">{product.stock} disponibles</p>
                </div>
                <Plus className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
              </button>
            ))}
            {!filteredProducts.length && <div className="border border-dashed border-border/50 p-8 text-center text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">No encontramos productos con esa búsqueda.</div>}
          </div>
        </section>

        <aside className="h-fit border border-border/40 bg-card p-4 sm:p-5 xl:sticky xl:top-5">
          <div className="flex items-center justify-between border-b border-border/30 pb-3">
            <div><h2 className="font-serif text-lg">Venta actual</h2><p className="text-xs text-muted-foreground">{count} unidades · {cart.length} referencias</p></div>
            {cart.length > 0 && <button type="button" onClick={() => setCart([])} className="text-xs text-muted-foreground underline">Vaciar</button>}
          </div>
          <div className="max-h-[420px] space-y-3 overflow-y-auto py-4">
            {cart.map((line) => (
              <div key={line.product.id} className="flex gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{line.product.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatPrice(Number(line.product.price))} c/u</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" aria-label="Restar" onClick={() => changeQuantity(line.product.id, -1)} className="flex size-7 items-center justify-center border border-border/50"><Minus className="size-3" /></button>
                    <span className="min-w-5 text-center text-sm tabular-nums">{line.quantity}</span>
                    <button type="button" aria-label="Sumar" disabled={line.quantity >= line.product.stock} onClick={() => changeQuantity(line.product.id, 1)} className="flex size-7 items-center justify-center border border-border/50 disabled:opacity-30"><Plus className="size-3" /></button>
                    <button type="button" aria-label="Quitar producto" onClick={() => setCart((current) => current.filter((item) => item.product.id !== line.product.id))} className="ml-1 text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
                <p className="shrink-0 text-sm tabular-nums">{formatPrice(Number(line.product.price) * line.quantity)}</p>
              </div>
            ))}
            {!cart.length && <div className="py-10 text-center text-sm text-muted-foreground">Agrega productos para comenzar la venta.</div>}
          </div>
          <div className="space-y-3 border-t border-border/30 pt-4">
            <label className="block space-y-1 text-xs text-muted-foreground">Cliente (opcional)
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={120} placeholder="Nombre del cliente" className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground" />
            </label>
            <label className="block space-y-1 text-xs text-muted-foreground">Método de pago
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="h-9 w-full border border-border/50 bg-background px-3 text-sm text-foreground">
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="datáfono">Datáfono</option>
              </select>
            </label>
            <div className="flex items-center justify-between pt-1"><span className="text-sm text-muted-foreground">Total</span><span className="font-serif text-2xl tabular-nums">{formatPrice(total)}</span></div>
            <button type="button" onClick={submitSale} disabled={!cart.length || busy} className="flex h-11 w-full items-center justify-center gap-2 bg-primary px-4 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40">
              <ShoppingBag className="size-4" /> {busy ? "Registrando..." : "Confirmar venta"}
            </button>
            <p className="text-[0.68rem] leading-relaxed text-muted-foreground">Al confirmar, las existencias se descuentan inmediatamente del inventario compartido con la tienda online.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
