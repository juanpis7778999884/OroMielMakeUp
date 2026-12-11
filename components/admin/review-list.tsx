"use client"

import { useMemo, useRef, useState, useTransition } from "react"
import Image from "next/image"
import { Check, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { reviewProduct } from "@/lib/actions/products"
import { inputClass, selectClass, fieldHint } from "@/lib/admin-styles"
import { cn } from "@/lib/utils"

export type ReviewCategory = { id: string; name: string }

export type ReviewProduct = {
  id: string
  name: string
  brand: string | null
  categoryId: string | null
  revisado: boolean
  image: string | null
}

type Estado = "pendientes" | "revisados" | "todos"

const SIN_CATEGORIA = "__sin__"
const TODAS = "__todas__"
const PAGE_SIZE = 24

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

export function ReviewList({
  products,
  categories,
}: {
  products: ReviewProduct[]
  categories: ReviewCategory[]
}) {
  // Copia local para que los cambios se vean al instante
  const [items, setItems] = useState(products)
  const [estado, setEstado] = useState<Estado>("pendientes")
  const [categoria, setCategoria] = useState<string>(TODAS)
  const [busqueda, setBusqueda] = useState("")
  const [visibles, setVisibles] = useState(PAGE_SIZE)
  const [zoom, setZoom] = useState<{ src: string; name: string } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  function actualizar(id: string, cambios: Partial<ReviewProduct>) {
    setItems((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)))
  }

  const total = items.length
  const pendientes = items.filter((p) => !p.revisado).length
  const sinCategoria = items.filter((p) => !p.categoryId).length

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim())
    return items.filter((p) => {
      if (estado === "pendientes" && p.revisado) return false
      if (estado === "revisados" && !p.revisado) return false
      if (categoria === SIN_CATEGORIA && p.categoryId) return false
      if (categoria !== TODAS && categoria !== SIN_CATEGORIA && p.categoryId !== categoria) return false
      if (q && !normalizar(`${p.name} ${p.brand ?? ""}`).includes(q)) return false
      return true
    })
  }, [items, estado, categoria, busqueda])

  const mostrados = filtrados.slice(0, visibles)

  function enfocarSiguiente(idActual: string) {
    const idx = mostrados.findIndex((p) => p.id === idActual)
    const siguiente = mostrados[idx + 1]
    if (siguiente) {
      // Espera a que React quite la tarjeta si el filtro es "pendientes"
      setTimeout(() => {
        const el = document.getElementById(`name-${siguiente.id}`) as HTMLInputElement | null
        el?.focus()
        el?.select()
      }, 60)
    }
  }

  function cambiarFiltro<T>(setter: (v: T) => void, valor: T) {
    setter(valor)
    setVisibles(PAGE_SIZE)
  }

  return (
    <div className="space-y-5">
      {/* Resumen */}
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-[0.82rem] font-light text-muted-foreground">
        <span>
          <strong className="font-normal text-foreground">{pendientes}</strong> por revisar de {total}
        </span>
        <span>
          <strong className="font-normal text-foreground">{sinCategoria}</strong> sin categoría
        </span>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-end gap-3 border border-border/30 bg-background p-3">
        <div className="min-w-[200px] flex-1">
          <span className={fieldHint}>Buscar por nombre o marca</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" strokeWidth={1.5} />
            <input
              className={cn(inputClass, "pl-9")}
              placeholder="labial, brillo, tónico…"
              value={busqueda}
              onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)}
            />
          </div>
        </div>

        <label className="w-56">
          <span className={fieldHint}>Categoría</span>
          <select
            className={selectClass}
            value={categoria}
            onChange={(e) => cambiarFiltro(setCategoria, e.target.value)}
          >
            <option value={TODAS}>Todas</option>
            <option value={SIN_CATEGORIA}>Sin categoría ({sinCategoria})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="w-44">
          <span className={fieldHint}>Mostrar</span>
          <select
            className={selectClass}
            value={estado}
            onChange={(e) => cambiarFiltro(setEstado, e.target.value as Estado)}
          >
            <option value="pendientes">Por revisar</option>
            <option value="revisados">Ya revisados</option>
            <option value="todos">Todos</option>
          </select>
        </label>
      </div>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <div className="border border-border/30 bg-background p-14 text-center">
          <h3 className="text-[0.92rem] font-light text-foreground">
            {estado === "pendientes" && categoria === TODAS && !busqueda
              ? "¡Todo revisado!"
              : "No hay productos con estos filtros"}
          </h3>
          <p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">
            Cambia los filtros para ver otros productos.
          </p>
        </div>
      ) : (
        <>
          <p className={fieldHint}>
            Mostrando {mostrados.length} de {filtrados.length}
          </p>
          <div ref={listRef} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {mostrados.map((p, i) => (
              <ReviewCard
                key={p.id}
                product={p}
                categories={categories}
                autoFocus={i === 0}
                onChange={(c) => actualizar(p.id, c)}
                onDone={() => enfocarSiguiente(p.id)}
                onZoom={() => p.image && setZoom({ src: p.image, name: p.name })}
              />
            ))}
          </div>
          {filtrados.length > mostrados.length && (
            <div className="pt-2 text-center">
              <Button variant="outline" onClick={() => setVisibles((v) => v + PAGE_SIZE)}>
                Mostrar más
              </Button>
            </div>
          )}
        </>
      )}

      {/* Foto ampliada */}
      {zoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-label={`Foto de ${zoom.name}`}
        >
          <button
            type="button"
            className="absolute right-5 top-5 text-white/80 hover:text-white"
            onClick={() => setZoom(null)}
            aria-label="Cerrar"
          >
            <X className="size-7" strokeWidth={1.5} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoom.src}
            alt={zoom.name}
            className="max-h-full max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}

function ReviewCard({
  product,
  categories,
  autoFocus,
  onChange,
  onDone,
  onZoom,
}: {
  product: ReviewProduct
  categories: ReviewCategory[]
  autoFocus: boolean
  onChange: (cambios: Partial<ReviewProduct>) => void
  onDone: () => void
  onZoom: () => void
}) {
  const [name, setName] = useState(product.name)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [isPending, startTransition] = useTransition()

  function guardar(
    cambios: { name?: string; categoryId?: string | null; revisado?: boolean },
    alTerminar?: () => void,
  ) {
    setError(null)
    startTransition(async () => {
      const res = await reviewProduct(product.id, cambios)
      if (!res.ok) {
        setError(res.error)
        return
      }
      onChange({
        ...(cambios.name !== undefined ? { name: cambios.name.trim() } : {}),
        ...(cambios.categoryId !== undefined ? { categoryId: cambios.categoryId } : {}),
        ...(cambios.revisado !== undefined ? { revisado: cambios.revisado } : {}),
      })
      setGuardado(true)
      setTimeout(() => setGuardado(false), 1500)
      alTerminar?.()
    })
  }

  const nombreCambio = name.trim() !== product.name

  return (
    <div
      className={cn(
        "flex flex-col border bg-background",
        product.revisado ? "border-foreground/20" : "border-border/30",
        isPending && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={onZoom}
        className="relative block aspect-square w-full overflow-hidden bg-secondary/60"
        aria-label="Ver foto grande"
      >
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
            className="object-contain"
            unoptimized
          />
        ) : (
          <span className="flex size-full items-center justify-center text-xs text-muted-foreground/40">
            Sin foto
          </span>
        )}
        {product.revisado && (
          <span className="absolute right-2 top-2 flex items-center gap-1 bg-foreground px-2 py-1 text-[0.68rem] font-light text-background">
            <Check className="size-3" strokeWidth={2} /> Revisado
          </span>
        )}
      </button>

      <div className="space-y-3 p-3">
        <label className="block">
          <span className={fieldHint}>Nombre</span>
          <input
            id={`name-${product.id}`}
            className={inputClass}
            value={name}
            autoFocus={autoFocus}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              if (nombreCambio && name.trim()) guardar({ name })
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                if (!name.trim()) return
                guardar({ name, revisado: true }, onDone)
              }
            }}
          />
        </label>

        <label className="block">
          <span className={fieldHint}>Categoría</span>
          <select
            className={selectClass}
            value={product.categoryId ?? ""}
            onChange={(e) => guardar({ categoryId: e.target.value || null })}
          >
            <option value="">— Sin categoría —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="text-[0.75rem] text-destructive">{error}</p>}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.72rem] font-light text-muted-foreground/70">
            {isPending ? "Guardando…" : guardado ? "Guardado ✓" : "Enter = guardar y revisado"}
          </span>
          {product.revisado ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => guardar({ revisado: false })}
            >
              Volver a pendiente
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={isPending || !name.trim()}
              onClick={() => guardar({ name, revisado: true }, onDone)}
            >
              <Check className="size-3.5" strokeWidth={1.8} />
              Revisado
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
