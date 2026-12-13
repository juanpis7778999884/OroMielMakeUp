"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Search, Pencil, Package, SlidersHorizontal, X } from "lucide-react"
import type { Category, Product } from "@/lib/types"
import { formatPrice } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export function ProductFilters({ products, categories }: { products: Product[]; categories: Category[] }) {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("todos")
  const [status, setStatus] = useState("todos")
  const [stock, setStock] = useState("todos")
  const resultsRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => products.filter((p) => {
    const q = search.trim().toLocaleLowerCase()
    if (q && ![p.name, p.slug, p.brand ?? ""].some(v => v.toLocaleLowerCase().includes(q))) return false
    if (category !== "todos" && p.category_id !== category) return false
    if (status !== "todos" && p.status !== status) return false
    if (stock === "disponible" && p.stock <= 0) return false
    if (stock === "bajo" && (p.stock <= 0 || p.stock > 5)) return false
    if (stock === "agotado" && p.stock > 0) return false
    if (stock === "abundante" && p.stock <= 5) return false
    return true
  }), [products, search, category, status, stock])

  useEffect(() => {
    if (!search && category === "todos" && status === "todos" && stock === "todos") return
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [search, category, status, stock])

  const clear = () => { setSearch(""); setCategory("todos"); setStatus("todos"); setStock("todos") }
  const hasFilters = search || category !== "todos" || status !== "todos" || stock !== "todos"

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-sm border border-border/40 bg-background p-4 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_repeat(3,minmax(150px,1fr))_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nombre, marca o slug..." className="h-10 w-full border border-border/50 bg-background pl-9 pr-3 text-sm outline-none focus:border-foreground/40" />
        </div>
        <select value={category} onChange={e=>setCategory(e.target.value)} className="h-10 border border-border/50 bg-background px-3 text-sm">
          <option value="todos">Todas las categorías</option>
          {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={status} onChange={e=>setStatus(e.target.value)} className="h-10 border border-border/50 bg-background px-3 text-sm">
          <option value="todos">Todos los estados</option><option value="activo">Disponible</option><option value="nuevo">Nuevo</option><option value="oferta">Oferta</option><option value="agotado">Agotado</option>
        </select>
        <select value={stock} onChange={e=>setStock(e.target.value)} className="h-10 border border-border/50 bg-background px-3 text-sm">
          <option value="todos">Todo el inventario</option><option value="disponible">Con existencias</option><option value="bajo">Stock bajo (1–5)</option><option value="agotado">Sin existencias</option><option value="abundante">Stock mayor a 5</option>
        </select>
        <Button type="button" variant="outline" onClick={clear} disabled={!hasFilters} className="h-10"><X className="mr-1 size-4"/>Limpiar</Button>
      </div>

      <div className="flex items-center justify-between text-[0.78rem] text-muted-foreground">
        <span className="inline-flex items-center gap-2"><SlidersHorizontal className="size-3.5"/>Mostrando {filtered.length} de {products.length} productos</span>
        {hasFilters && <span>Filtros activos</span>}
      </div>

      <div ref={resultsRef} id="product-filter-results" className="scroll-mt-24">
      {filtered.length === 0 ? (
        <div className="border border-border/30 p-12 text-center">
          <Package className="mx-auto size-9 text-muted-foreground/30"/>
          <p className="mt-3 text-sm text-foreground">No hay productos con esos filtros.</p>
          <Button variant="outline" className="mt-4" onClick={clear}>Quitar filtros</Button>
        </div>
      ) : (
        <>
          <div className="divide-y divide-border/20 border border-border/30 md:hidden">
            {filtered.map(p => <Link key={p.id} href={`/admin/productos/${p.id}/editar`} className="flex items-center gap-3 p-3 hover:bg-foreground/[0.02]">
              <div className="relative size-16 shrink-0 overflow-hidden bg-secondary/60">{p.product_images?.[0]?.url && <Image src={p.product_images[0].url} alt={p.name} fill sizes="64px" className="object-cover" unoptimized/>}</div>
              <div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm text-foreground">{p.name}</p><p className="text-xs text-muted-foreground">{p.category?.name ?? "Sin categoría"}</p><p className="mt-1 text-xs">{formatPrice(p.price)} · Stock: {p.stock}</p></div>
              <Pencil className="size-4 text-muted-foreground"/>
            </Link>)}
          </div>
          <div className="hidden border border-border/30 md:block">
            <Table><TableHeader><TableRow><TableHead className="w-12"/><TableHead>Nombre</TableHead><TableHead>Categoría</TableHead><TableHead className="text-right">Precio</TableHead><TableHead className="text-right">Stock</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Acciones</TableHead></TableRow></TableHeader>
              <TableBody>{filtered.map(p=><TableRow key={p.id}>
                <TableCell><div className="relative size-10 overflow-hidden bg-secondary/60">{p.product_images?.[0]?.url && <Image src={p.product_images[0].url} alt={p.name} fill sizes="40px" className="object-cover" unoptimized/>}</div></TableCell>
                <TableCell><div className="flex flex-col"><span className="text-sm">{p.name}</span><span className="text-xs text-muted-foreground/60">/{p.slug}</span></div></TableCell>
                <TableCell className="text-sm text-muted-foreground">{p.category?.name ?? "—"}</TableCell>
                <TableCell className="text-right text-sm">{formatPrice(p.price)}</TableCell>
                <TableCell className="text-right text-sm">{p.stock}</TableCell>
                <TableCell><div className="flex gap-1.5"><Badge>{p.status==="activo"?"Disponible":p.status==="nuevo"?"Nuevo":p.status==="oferta"?"Oferta":"Agotado"}</Badge>{p.is_featured&&<Badge variant="outline">Dest.</Badge>}</div></TableCell>
                <TableCell className="text-right"><Button variant="ghost" size="icon-sm" render={<Link href={`/admin/productos/${p.id}/editar`}/>}><Pencil className="size-3.5"/></Button></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </div>
        </>
      )}
      </div>
    </div>
  )
}
