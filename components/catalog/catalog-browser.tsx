"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { motion } from "framer-motion"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react"
import { ProductCard } from "@/components/product-card"
import { DEFAULT_FILTERS, FilterSheet, SORT_OPTIONS, STATUS_OPTIONS, type Filters } from "@/components/catalog/filter-sheet"
import { useCart } from "@/components/cart/cart-provider"
import { loadMoreProducts } from "@/lib/actions/catalog"
import { whatsappUrl } from "@/lib/whatsapp"
import type { Category, Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 12

type Props = {
  initialProducts: Product[]
  categories: Category[]
  initialTotal: number
  initialCategory?: string
  initialSearch?: string
  initialSort?: string
  initialStatus?: string
  whatsapp?: string | null
}

export function CatalogBrowser({
  initialProducts,
  categories,
  initialTotal,
  initialCategory,
  initialSearch,
  initialSort,
  initialStatus,
  whatsapp,
}: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { itemCount } = useCart()
  const [pending, startTransition] = useTransition()

  const [source, setSource] = useState(initialProducts)
  const [products, setProducts] = useState(initialProducts)
  const [total, setTotal] = useState(initialTotal)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  // Cuando el servidor manda resultados nuevos (otro filtro), se reemplaza la lista
  // durante el render, sin pasar por un efecto.
  if (source !== initialProducts) {
    setSource(initialProducts)
    setProducts(initialProducts)
    setTotal(initialTotal)
    setLoadError(false)
  }

  const sourceRef = useRef(initialProducts)
  useEffect(() => {
    sourceRef.current = initialProducts
  }, [initialProducts])

  const filters: Filters = {
    categoria: initialCategory ?? "todos",
    estado: initialStatus ?? "todos",
    orden: initialSort ?? "recientes",
  }
  const activeSearch = initialSearch ?? ""
  const filterCount = [filters.categoria !== "todos", filters.estado !== "todos", filters.orden !== "recientes"].filter(Boolean).length
  const hasFilters = filterCount > 0 || Boolean(activeSearch)
  const offset = products.length
  const hasMore = offset < total

  const [searchInput, setSearchInput] = useState(activeSearch)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  function navigate(changes: Record<string, string>) {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(changes)) {
      if (value && value !== "todos" && value !== "recientes") params.set(key, value)
      else params.delete(key)
    }
    const query = params.toString()
    startTransition(() => router.push(query ? `/catalogo?${query}` : "/catalogo", { scroll: false }))
  }

  function handleSearchInput(value: string) {
    setSearchInput(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => navigate({ q: value.trim() }), 400)
  }

  function clearSearch() {
    setSearchInput("")
    navigate({ q: "" })
  }

  function clearAll() {
    setSearchInput("")
    navigate({ q: "", ...DEFAULT_FILTERS })
  }

  function applyFilters(next: Filters) {
    setSheetOpen(false)
    navigate(next)
    resultsRef.current?.scrollIntoView({ block: "start" })
  }

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current) }, [])

  const handleLoadMore = useCallback(async () => {
    if (loading || offset >= total) return
    const startedWith = sourceRef.current
    setLoading(true)
    setLoadError(false)
    try {
      const result = await loadMoreProducts(
        { category: initialCategory, search: initialSearch, sort: initialSort, status: initialStatus },
        offset,
        PAGE_SIZE,
      )
      // si cambiaron los filtros mientras cargaba, se descarta
      if (sourceRef.current !== startedWith) return
      if (result.products.length === 0) {
        setLoadError(true)
        return
      }
      setProducts((previous) => [...previous, ...result.products])
      setTotal(result.total)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [initialCategory, initialSearch, initialSort, initialStatus, loading, offset, total])

  useEffect(() => {
    const target = loadMoreRef.current
    if (!target || !hasMore || loading || loadError) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void handleLoadMore()
      },
      { rootMargin: "500px 0px" },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [handleLoadMore, hasMore, loading, loadError])

  const chips = [{ slug: "todos", name: "Todo" }, ...categories]

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-16 sm:px-8 lg:px-14">
      <header className="arch-in relative flex flex-col gap-5 overflow-hidden pb-6 pt-8 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:pb-8 sm:pt-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full border border-gold/20 bg-[radial-gradient(circle,rgba(184,135,58,0.10),transparent_68%)] sm:size-64" />
        <div className="relative min-w-0">
          <p className="eyebrow mb-3 text-gold-ink">MAQUILLAJE · SKINCARE · ACCESORIOS</p>
          <h1 className="font-serif text-4xl font-light leading-[0.98] tracking-[-0.025em] sm:text-6xl lg:text-7xl">
            Encuentra tus <em className="text-gold">favoritos</em>
          </h1>
          <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-muted-foreground sm:text-base">
            Explora nuestra selección y descubre productos para cada versión de ti.
          </p>
        </div>
        <div className="relative flex shrink-0 items-center gap-3 self-start rounded-full border border-gold/30 bg-porcelain/70 px-4 py-2.5 shadow-luxe transition-all duration-500 hover:border-gold/60 hover:shadow-luxe-lg sm:self-auto">
          <span aria-hidden="true" className="size-2 rounded-full bg-gold" />
          <p aria-live="polite" className="text-sm font-medium tabular-nums">
            {total} {total === 1 ? "producto" : "productos"}
          </p>
        </div>
      </header>

      {/* Búsqueda y categorías siempre a la mano, justo debajo de la barra del sitio */}
      <div className="sticky top-16 z-30 -mx-4 border-b border-border/70 bg-background/95 px-4 py-2 backdrop-blur-md sm:top-[4.5rem] sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
        <div className="flex gap-2">
          <div role="search" className="relative min-w-0 flex-1">
            <label htmlFor="catalog-search" className="sr-only">Buscar productos</label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
            <input
              id="catalog-search"
              type="search"
              enterKeyHint="search"
              value={searchInput}
              onChange={(event) => handleSearchInput(event.target.value)}
              placeholder="¿Qué estás buscando?"
              className="h-12 w-full rounded-full border border-border bg-background pl-11 pr-12 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput && (
              <button type="button" onClick={clearSearch} aria-label="Borrar búsqueda" className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          <button type="button" onClick={() => setSheetOpen(true)} className="hidden h-12 shrink-0 items-center gap-2 rounded-full border border-border px-5 text-sm transition-colors hover:border-gold lg:inline-flex">
            <SlidersHorizontal className="size-4" /> Filtrar{filterCount > 0 && ` (${filterCount})`}
          </button>
        </div>

        {categories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
            {chips.map((category) => (
              <button
                key={category.slug}
                type="button"
                aria-pressed={filters.categoria === category.slug}
                onClick={() => navigate({ categoria: category.slug })}
                className={cn(
                  "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm transition-all duration-500 ease-out hover:-translate-y-0.5",
                  filters.categoria === category.slug ? "border-espresso bg-espresso text-espresso-foreground shadow-luxe" : "border-border text-muted-foreground hover:border-gold hover:bg-gold/5 hover:text-foreground",
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-3 text-sm">
          {activeSearch && <span className="max-w-full truncate rounded-full bg-porcelain px-3 py-1.5">“{activeSearch}”</span>}
          {filters.estado !== "todos" && <span className="rounded-full bg-porcelain px-3 py-1.5">{STATUS_OPTIONS.find((o) => o.value === filters.estado)?.label ?? filters.estado}</span>}
          {filters.orden !== "recientes" && <span className="rounded-full bg-porcelain px-3 py-1.5">{SORT_OPTIONS.find((o) => o.value === filters.orden)?.label}</span>}
          <button type="button" onClick={clearAll} className="min-h-11 px-2 text-gold-ink underline underline-offset-4">Limpiar todo</button>
        </div>
      )}

      <div ref={resultsRef} aria-busy={pending} className={cn("scroll-mt-48 pt-5 transition-opacity duration-500 ease-out", pending && "opacity-45") }>
        {products.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-y-12">
            {products.map((product, index) => (
              <motion.li
                key={product.id}
                initial={{ opacity: 0, y: 24, scale: 0.985 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.62, delay: (index % 4) * 0.055, ease: [0.22, 1, 0.36, 1] }}
                className="cv-card min-w-0"
              >
                <ProductCard product={product} whatsapp={whatsapp} />
              </motion.li>
            ))}
          </ul>
        ) : (
          <div className="honeycomb flex flex-col items-center rounded-3xl px-6 py-20 text-center">
            <p className="font-script text-4xl text-gold-ink">¡ay, nada por aquí!</p>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              {hasFilters
                ? "No encontramos productos con esa búsqueda. Prueba con otra palabra o quita los filtros."
                : "Todavía no hay productos disponibles en el catálogo."}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {hasFilters && (
                <button type="button" onClick={clearAll} className="min-h-12 rounded-full bg-espresso px-6 text-sm font-medium text-espresso-foreground">Ver todo el catálogo</button>
              )}
              <a
                href={whatsappUrl(whatsapp, activeSearch ? `Hola Oromiel Makeup, estoy buscando "${activeSearch}". ¿Lo tienen?` : undefined)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-gold/60 px-6 text-sm"
              >
                Preguntar por WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>

      {hasMore && (
        <>
          <div ref={loadMoreRef} className="h-2 w-full" aria-hidden="true" />
          <div className="mt-10 flex flex-col items-center gap-3">
            <button type="button" onClick={handleLoadMore} disabled={loading} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-espresso px-8 text-sm font-medium disabled:opacity-60">
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Cargando…" : `Ver más (${products.length} de ${total})`}
            </button>
            {loadError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar más productos. Toca “Ver más” para intentar otra vez.</p>}
          </div>
        </>
      )}

      {!hasMore && products.length > 0 && <p className="mt-12 text-center font-serif text-lg italic text-muted-foreground">Ya viste los {total} productos.</p>}

      {/* Filtrar, al alcance del pulgar */}
      {products.length > 0 && <button
        data-filterpill
        type="button"
        onClick={() => setSheetOpen(true)}
        className={cn(
          "fixed left-1/2 z-[60] inline-flex -translate-x-1/2 whitespace-nowrap min-h-12 items-center gap-2 rounded-full bg-espresso px-6 text-sm font-medium text-espresso-foreground shadow-luxe-lg lg:hidden",
          itemCount > 0 ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(1.25rem+env(safe-area-inset-bottom))]",
        )}
      >
        <SlidersHorizontal className="size-4" />
        Filtrar
        {filterCount > 0 && <span className="flex size-6 items-center justify-center rounded-full bg-gold text-xs text-espresso">{filterCount}</span>}
      </button>}

      <FilterSheet open={sheetOpen} onOpenChange={setSheetOpen} initial={filters} categories={categories} onApply={applyFilters} />
    </div>
  )
}
