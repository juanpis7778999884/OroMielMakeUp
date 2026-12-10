"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Upload, Loader2, CheckCircle2, AlertTriangle, ImagePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { inputClass, selectClass, fieldLabel, fieldHint } from "@/lib/admin-styles"
import { resizeImage, blobToBase64 } from "@/lib/image-resize"
import { uploadProductImage } from "@/lib/supabase/storage"

type Status = "pending" | "working" | "done" | "error"
type AiState = "ok" | "skipped" | "no_key" | "auth"

type Item = {
  key: string
  id: string
  file: File
  status: Status
  imageUrl?: string
  name?: string
  category?: string | null
  ai?: AiState
  error?: string
}

type ImportResponse = {
  ok: boolean
  retryable?: boolean
  error?: string
  name?: string
  category?: string | null
  ai?: AiState
}

const HISTORY_KEY = "oromiel-imported-v1"
const CONCURRENCY = 3
const MAX_ATTEMPTS = 3

const fileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function readHistory(): Set<string> {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

function writeHistory(set: Set<string>) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([...set]))
  } catch {
    // sin almacenamiento: no pasa nada
  }
}

export function BulkImport({
  hasAi,
  categories,
}: {
  hasAi: boolean
  categories: { id: string; name: string }[]
}) {
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const [useAi, setUseAi] = useState(hasAi)
  const [stock, setStock] = useState("5")
  const [batchCategory, setBatchCategory] = useState("")
  const [skipImported, setSkipImported] = useState(true)
  const [skippedCount, setSkippedCount] = useState(0)
  const [dragging, setDragging] = useState(false)
  const stopRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Avisar si intentan cerrar la pestaña mientras se importa
  useEffect(() => {
    if (!running) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [running])

  const patch = useCallback((key: string, changes: Partial<Item>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...changes } : it)))
  }, [])

  function addFiles(list: FileList | File[]) {
    const history = skipImported ? readHistory() : new Set<string>()
    let skipped = 0
    setItems((prev) => {
      const seen = new Set(prev.map((p) => p.key))
      const next = [...prev]
      for (const file of Array.from(list)) {
        if (!file.type.startsWith("image/")) continue
        const key = fileKey(file)
        if (seen.has(key)) continue
        if (history.has(key)) {
          skipped++
          continue
        }
        seen.add(key)
        next.push({ key, id: crypto.randomUUID(), file, status: "pending" })
      }
      return next
    })
    setSkippedCount((c) => c + skipped)
  }

  async function processItem(item: Item, stockNum: number, withAi: boolean, categoryId: string) {
    patch(item.key, { status: "working", error: undefined })
    try {
      const aiImage = withAi
        ? await blobToBase64(await resizeImage(item.file, 768, "image/jpeg", 0.8))
        : undefined

      let imageUrl = item.imageUrl
      if (!imageUrl) {
        const full = await resizeImage(item.file, 1600, "image/webp", 0.82)
        imageUrl = await uploadProductImage(
          new File([full], "foto.webp", { type: "image/webp" }),
          item.id,
          0,
        )
        patch(item.key, { imageUrl })
      }

      let data: ImportResponse | null = null
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const res = await fetch("/api/admin/import", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: item.id,
            imageUrl,
            fileName: item.file.name,
            stock: stockNum,
            categoryId: categoryId || undefined,
            aiImage,
            // En el último intento se guarda sin IA para no perder la foto
            skipAi: attempt === MAX_ATTEMPTS,
          }),
        })
        data = (await res.json().catch(() => ({ ok: false, error: "Respuesta inválida" }))) as ImportResponse
        if (data.ok) break
        if (data.retryable && attempt < MAX_ATTEMPTS) {
          await sleep(2500 * attempt)
          continue
        }
        break
      }

      if (!data?.ok) throw new Error(data?.error || "No se pudo guardar")

      patch(item.key, {
        status: "done",
        name: data.name,
        category: data.category ?? null,
        ai: data.ai,
      })
      const history = readHistory()
      history.add(item.key)
      writeHistory(history)
    } catch (e) {
      patch(item.key, {
        status: "error",
        error: e instanceof Error ? e.message : "Error desconocido",
      })
    }
  }

  async function start(onlyErrors = false) {
    const stockNum = Math.max(1, parseInt(stock, 10) || 1)
    const withAi = useAi && hasAi
    const queue = items.filter((it) => (onlyErrors ? it.status === "error" : it.status === "pending"))
    if (!queue.length) return

    stopRef.current = false
    setRunning(true)
    let idx = 0
    const worker = async () => {
      while (!stopRef.current) {
        const i = idx++
        if (i >= queue.length) break
        await processItem(queue[i], stockNum, withAi, batchCategory)
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    setRunning(false)
  }

  const total = items.length
  const done = items.filter((i) => i.status === "done").length
  const errors = items.filter((i) => i.status === "error").length
  const pending = items.filter((i) => i.status === "pending").length
  const noAi = items.filter((i) => i.status === "done" && useAi && i.ai !== "ok").length
  const processed = done + errors
  const pct = total ? Math.round((processed / total) * 100) : 0
  const finished = total > 0 && !running && pending === 0

  return (
    <div className="space-y-8">
      {!hasAi && (
        <div className="flex gap-3 border border-amber-500/30 bg-amber-500/5 p-4 text-[0.8rem] font-light text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" strokeWidth={1.5} />
          <p>
            La IA no está activada. Los nombres saldrán del nombre del archivo y la categoría será la del lote.
            Para activarla agrega <code>GEMINI_API_KEY</code> (tiene nivel gratis) o <code>ANTHROPIC_API_KEY</code> en
            Vercel y vuelve a desplegar.
          </p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="stock" className={fieldLabel}>Stock inicial</Label>
          <input
            id="stock"
            type="number"
            min="1"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            disabled={running}
            className={inputClass}
          />
          <p className={fieldHint}>Mínimo 1 para que se vea en la tienda. Puedes cambiarlo por producto después.</p>
        </div>
        <div className="space-y-2 sm:col-span-3 sm:max-w-sm">
          <Label htmlFor="batch-category" className={fieldLabel}>Categoría de este lote (opcional)</Label>
          <select
            id="batch-category"
            value={batchCategory}
            onChange={(e) => setBatchCategory(e.target.value)}
            disabled={running}
            className={selectClass}
          >
            <option value="">Sin categoría fija</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p className={fieldHint}>
            Útil si subes por tandas (todos los labiales juntos, por ejemplo) y no usas IA. Si la IA propone una categoría, esa tiene prioridad.
          </p>
        </div>
        <label className="flex cursor-pointer items-start gap-3 pt-7 text-[0.82rem] font-light text-foreground">
          <input
            type="checkbox"
            checked={useAi && hasAi}
            disabled={!hasAi || running}
            onChange={(e) => setUseAi(e.target.checked)}
            className="mt-1"
          />
          <span>
            Nombre, descripción y categoría con IA
            <span className="block text-[0.72rem] text-muted-foreground/70">Mira cada foto y propone los datos.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 pt-7 text-[0.82rem] font-light text-foreground">
          <input
            type="checkbox"
            checked={skipImported}
            disabled={running}
            onChange={(e) => setSkipImported(e.target.checked)}
            className="mt-1"
          />
          <span>
            Omitir fotos ya importadas
            <span className="block text-[0.72rem] text-muted-foreground/70">Evita duplicados si repites la selección.</span>
          </span>
        </label>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!running) addFiles(e.dataTransfer.files)
        }}
        className={`flex flex-col items-center justify-center gap-3 border border-dashed p-12 text-center transition-colors ${
          dragging ? "border-foreground/50 bg-foreground/[0.03]" : "border-border/60"
        }`}
      >
        <ImagePlus className="size-9 text-muted-foreground/40" strokeWidth={1} />
        <p className="text-[0.9rem] font-light text-foreground">Arrastra aquí tus fotos o selecciónalas</p>
        <p className={fieldHint}>Puedes elegir cientos a la vez (Ctrl + A dentro de la carpeta). Una foto = un producto.</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files)
            e.target.value = ""
          }}
        />
        <Button variant="outline" disabled={running} onClick={() => inputRef.current?.click()}>
          <Upload className="size-4" strokeWidth={1.5} />
          Elegir fotos
        </Button>
        {skippedCount > 0 && (
          <p className={fieldHint}>{skippedCount} foto(s) omitidas por estar ya importadas.</p>
        )}
      </div>

      {total > 0 && (
        <div className="space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-[0.8rem] font-light text-foreground">
              <span>
                {processed} de {total} procesadas
                {errors > 0 && <span className="text-destructive"> · {errors} con error</span>}
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full bg-foreground/10">
              <div className="h-full bg-foreground transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!running ? (
              <>
                <Button disabled={pending === 0} onClick={() => start(false)}>
                  Importar {pending} foto{pending === 1 ? "" : "s"}
                </Button>
                {errors > 0 && (
                  <Button variant="outline" onClick={() => start(true)}>
                    Reintentar {errors} con error
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() => {
                    setItems((prev) => prev.filter((i) => i.status === "working"))
                    setSkippedCount(0)
                  }}
                >
                  Vaciar lista
                </Button>
              </>
            ) : (
              <>
                <span className="flex items-center gap-2 text-[0.8rem] font-light text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                  Importando… no cierres esta pestaña.
                </span>
                <Button variant="outline" onClick={() => (stopRef.current = true)}>
                  Detener
                </Button>
              </>
            )}
          </div>

          {finished && done > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-border/40 bg-background p-5">
              <div className="text-[0.85rem] font-light text-foreground">
                <CheckCircle2 className="mr-2 inline size-4 text-emerald-600" strokeWidth={1.5} />
                {done} producto{done === 1 ? "" : "s"} en borrador. Ahora ponles el precio para publicarlos.
                {noAi > 0 && (
                  <span className="mt-1 block text-[0.75rem] text-muted-foreground">
                    {noAi} se guardaron sin IA (límite de uso o error); revisa su nombre.
                  </span>
                )}
              </div>
              <Button render={<Link href="/admin/productos/borradores" />}>Poner precios</Button>
            </div>
          )}

          <div className="max-h-[420px] divide-y divide-border/30 overflow-y-auto border border-border/30">
            {items.slice(-300).map((it) => (
              <div key={it.key} className="flex items-center gap-3 px-4 py-2.5 text-[0.78rem] font-light">
                <span className="w-5 shrink-0">
                  {it.status === "working" && <Loader2 className="size-4 animate-spin text-muted-foreground" strokeWidth={1.5} />}
                  {it.status === "done" && <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={1.5} />}
                  {it.status === "error" && <AlertTriangle className="size-4 text-destructive" strokeWidth={1.5} />}
                </span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{it.file.name}</span>
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {it.status === "done" && `${it.name}${it.category ? ` · ${it.category}` : ""}`}
                  {it.status === "error" && <span className="text-destructive">{it.error}</span>}
                </span>
              </div>
            ))}
          </div>
          {items.length > 300 && (
            <p className={fieldHint}>Mostrando las últimas 300 de {items.length}.</p>
          )}
        </div>
      )}
    </div>
  )
}
