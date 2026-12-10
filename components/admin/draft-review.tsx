"use client"

import { useState } from "react"
import Image from "next/image"
import { Check, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { inputClass, selectClass, fieldHint, textareaClass } from "@/lib/admin-styles"
import { formatPrice } from "@/lib/format"
import { parsePrice } from "@/lib/import-utils"
import { publishDraft, deleteDraft } from "@/lib/actions/drafts"

export type DraftRow = {
  id: string
  name: string
  description: string | null
  category_id: string | null
  stock: number
  image: string | null
}

type CategoryOption = { id: string; name: string }

type RowState = {
  name: string
  description: string
  categoryId: string
  price: string
  stock: string
}

const PAGE = 50

export function DraftReview({
  drafts,
  categories,
}: {
  drafts: DraftRow[]
  categories: CategoryOption[]
}) {
  const [rows, setRows] = useState<DraftRow[]>(drafts)
  const [state, setState] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(
      drafts.map((d) => [
        d.id,
        {
          name: d.name,
          description: d.description ?? "",
          categoryId: d.category_id ?? "",
          price: "",
          stock: String(d.stock),
        },
      ]),
    ),
  )
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [published, setPublished] = useState(0)
  const [visible, setVisible] = useState(PAGE)

  function update(id: string, changes: Partial<RowState>) {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], ...changes } }))
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id))
  }

  async function publish(id: string) {
    const s = state[id]
    if (!s || busy[id]) return
    const price = parsePrice(s.price)
    if (!Number.isFinite(price) || price <= 0) {
      setErrors((e) => ({ ...e, [id]: "Escribe el precio." }))
      return
    }
    setBusy((b) => ({ ...b, [id]: true }))
    setErrors((e) => ({ ...e, [id]: "" }))
    const result = await publishDraft({
      id,
      name: s.name,
      description: s.description,
      categoryId: s.categoryId || null,
      price,
      stock: parseInt(s.stock, 10) || 0,
    })
    setBusy((b) => ({ ...b, [id]: false }))
    if (result.ok) {
      removeRow(id)
      setPublished((n) => n + 1)
    } else {
      setErrors((e) => ({ ...e, [id]: result.error }))
    }
  }

  async function remove(id: string) {
    if (busy[id]) return
    if (!window.confirm("¿Eliminar este borrador? Se borra también su foto.")) return
    setBusy((b) => ({ ...b, [id]: true }))
    const result = await deleteDraft(id)
    setBusy((b) => ({ ...b, [id]: false }))
    if (result.ok) removeRow(id)
    else setErrors((e) => ({ ...e, [id]: result.error }))
  }

  function onPriceKey(e: React.KeyboardEvent<HTMLInputElement>, id: string) {
    if (e.key !== "Enter") return
    e.preventDefault()
    // Pasa al siguiente precio para escribir sin soltar el teclado
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>("input[data-price]"))
    const i = inputs.indexOf(e.currentTarget)
    const next = inputs[i + 1]
    void publish(id).then(() => next?.focus())
    next?.focus()
  }

  if (!rows.length) {
    return (
      <div className="border border-border/30 bg-background p-16 text-center">
        <p className="text-[0.92rem] font-light text-foreground">
          {published > 0 ? `Listo: publicaste ${published} producto${published === 1 ? "" : "s"}.` : "No hay borradores pendientes."}
        </p>
      </div>
    )
  }

  return (
    <div>
      <p className="mb-5 text-[0.8rem] font-light text-muted-foreground">
        {rows.length} pendiente{rows.length === 1 ? "" : "s"}
        {published > 0 && ` · ${published} publicado${published === 1 ? "" : "s"} en esta sesión`}
        {" · "}Escribe el precio y pulsa <kbd className="border border-border/60 px-1 text-[0.7rem]">Enter</kbd> para publicar y pasar al siguiente.
      </p>

      <div className="divide-y divide-border/30 border border-border/30">
        {rows.slice(0, visible).map((d) => {
          const s = state[d.id]
          const price = parsePrice(s.price)
          const isBusy = busy[d.id]
          return (
            <div key={d.id} className="grid gap-4 p-4 sm:grid-cols-[88px_1fr_auto] sm:items-start">
              <div className="relative size-[88px] overflow-hidden bg-secondary/60">
                {d.image && (
                  <Image src={d.image} alt={s.name} fill sizes="88px" className="object-cover" unoptimized />
                )}
              </div>

              <div className="min-w-0 space-y-2.5">
                <input
                  value={s.name}
                  onChange={(e) => update(d.id, { name: e.target.value })}
                  className={inputClass}
                  aria-label="Nombre"
                />
                <div className="grid gap-2.5 sm:grid-cols-[1fr_110px]">
                  <select
                    value={s.categoryId}
                    onChange={(e) => update(d.id, { categoryId: e.target.value })}
                    className={selectClass}
                    aria-label="Categoría"
                  >
                    <option value="">Sin categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={s.stock}
                    onChange={(e) => update(d.id, { stock: e.target.value })}
                    className={inputClass}
                    aria-label="Stock"
                    placeholder="Stock"
                  />
                </div>
                <details className="text-[0.75rem] font-light text-muted-foreground">
                  <summary className="cursor-pointer select-none">Descripción</summary>
                  <textarea
                    value={s.description}
                    onChange={(e) => update(d.id, { description: e.target.value })}
                    className={`${textareaClass} mt-2`}
                    rows={3}
                  />
                </details>
                {errors[d.id] && <p className="text-[0.75rem] font-light text-destructive">{errors[d.id]}</p>}
              </div>

              <div className="flex flex-col gap-2.5 sm:w-44">
                <input
                  data-price
                  inputMode="numeric"
                  value={s.price}
                  onChange={(e) => update(d.id, { price: e.target.value })}
                  onKeyDown={(e) => onPriceKey(e, d.id)}
                  placeholder="Precio (COP)"
                  className={inputClass}
                  aria-label="Precio"
                />
                <p className={`${fieldHint} h-4`}>{Number.isFinite(price) ? formatPrice(price) : ""}</p>
                <div className="flex gap-2">
                  <Button className="flex-1" disabled={isBusy} onClick={() => publish(d.id)}>
                    {isBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={1.5} />}
                    Publicar
                  </Button>
                  <Button variant="ghost" size="icon" disabled={isBusy} onClick={() => remove(d.id)} aria-label="Eliminar borrador">
                    <Trash2 className="size-4" strokeWidth={1.5} />
                  </Button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {rows.length > visible && (
        <div className="mt-6 text-center">
          <Button variant="outline" onClick={() => setVisible((v) => v + PAGE)}>
            Mostrar {Math.min(PAGE, rows.length - visible)} más
          </Button>
        </div>
      )}
    </div>
  )
}
