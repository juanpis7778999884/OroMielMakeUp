"use client"

import { useState } from "react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import type { Category } from "@/lib/types"

export type Filters = { categoria: string; estado: string; orden: string }

export const SORT_OPTIONS = [
  { value: "recientes", label: "Más recientes" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "nombre", label: "De la A a la Z" },
]

export const STATUS_OPTIONS = [
  { value: "todos", label: "Todos" },
  { value: "nuevo", label: "Nuevos" },
  { value: "oferta", label: "En oferta" },
]

export const DEFAULT_FILTERS: Filters = { categoria: "todos", estado: "todos", orden: "recientes" }

function Options({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset className="border-t border-border/70 py-5">
      <legend className="float-left mb-3 w-full font-serif text-xl">{legend}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm transition-colors",
              value === option.value ? "border-espresso bg-espresso text-espresso-foreground" : "border-border hover:border-gold",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Cuerpo de la hoja: guarda un borrador y solo navega al tocar "Ver resultados". */
function FilterForm({ initial, categories, onApply }: { initial: Filters; categories: Category[]; onApply: (filters: Filters) => void }) {
  const [draft, setDraft] = useState(initial)
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
        <Options legend="Ordenar por" options={SORT_OPTIONS} value={draft.orden} onChange={(orden) => setDraft({ ...draft, orden })} />
        <Options legend="Mostrar" options={STATUS_OPTIONS} value={draft.estado} onChange={(estado) => setDraft({ ...draft, estado })} />
        {categories.length > 0 && (
          <Options
            legend="Categoría"
            options={[{ value: "todos", label: "Todas" }, ...categories.map((c) => ({ value: c.slug, label: c.name }))]}
            value={draft.categoria}
            onChange={(categoria) => setDraft({ ...draft, categoria })}
          />
        )}
      </div>
      <div className="flex gap-3 border-t border-border/70 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button type="button" onClick={() => setDraft(DEFAULT_FILTERS)} className="min-h-12 rounded-full border border-border px-6 text-sm">
          Limpiar
        </button>
        <button type="button" onClick={() => onApply(draft)} className="min-h-12 flex-1 rounded-full bg-espresso text-sm font-medium text-espresso-foreground">
          Ver resultados
        </button>
      </div>
    </>
  )
}

export function FilterSheet({
  open,
  onOpenChange,
  initial,
  categories,
  onApply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial: Filters
  categories: Category[]
  onApply: (filters: Filters) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-xl gap-0 rounded-t-3xl bg-background">
        <SheetTitle className="px-5 pb-4 pt-5 text-3xl font-light">Filtrar</SheetTitle>
        <FilterForm initial={initial} categories={categories} onApply={onApply} />
      </SheetContent>
    </Sheet>
  )
}
