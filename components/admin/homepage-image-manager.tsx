"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Loader2, Pencil } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { HOME_IMAGE_LIMIT, pickSideFallback, type HomePhotoOption } from "@/lib/home-images"

type HomeImage = { id: string; title: string; image_url: string; sort_order: number; is_active: boolean }

const SLOTS = [
  { label: "Portada principal", hint: "Foto grande del banner del inicio" },
  { label: "Portada pequeña", hint: "Tarjeta pequeña sobre la foto grande" },
  { label: "Nuestro rincón · 1", hint: "Primera foto de “Un espacio para conocernos”" },
  { label: "Nuestro rincón · 2", hint: "Foto del centro de “Un espacio para conocernos”" },
  { label: "Nuestro rincón · 3", hint: "Última foto de “Un espacio para conocernos”" },
]

export function HomepageImageManager({ initialImages, catalogPhotos = [] }: { initialImages: HomeImage[]; catalogPhotos?: HomePhotoOption[] }) {
  const [images, setImages] = useState(initialImages)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const active = images.filter((image) => image.is_active)
  const inSlots = active.slice(0, HOME_IMAGE_LIMIT)
  const extras = images.filter((image) => !inSlots.includes(image))
  const nextSort = images.reduce((max, image) => Math.max(max, image.sort_order), -1) + 1

  // Lo mismo que muestra hoy el inicio mientras un espacio no tiene foto propia.
  const fallbacks: (HomePhotoOption | undefined)[] = [
    catalogPhotos[0],
    pickSideFallback(catalogPhotos, inSlots[0]?.image_url ?? catalogPhotos[0]?.url),
  ]

  async function insertImage(title: string, url: string) {
    const { data, error } = await createClient()
      .from("homepage_images")
      .insert({ title, image_url: url, sort_order: nextSort, is_active: true })
      .select("*")
      .single()
    if (error) throw error
    setImages((current) => [...current, data as HomeImage])
  }

  async function addCatalogPhoto(photo: HomePhotoOption) {
    setBusy(true)
    setMessage("")
    try {
      await insertImage(photo.title, photo.url)
      setMessage("Fotografía agregada. Ya puedes editarla o reemplazarla.")
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo agregar la fotografía.")
    } finally {
      setBusy(false)
    }
  }

  async function uploadToNextSlot(file: File) {
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
      setMessage("Selecciona una imagen válida de máximo 10 MB.")
      return
    }
    setBusy(true)
    setMessage("")
    const supabase = createClient()
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const path = `homepage/${crypto.randomUUID()}.${ext}`
    try {
      const { error: uploadError } = await supabase.storage.from("promotion-images").upload(path, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      const url = supabase.storage.from("promotion-images").getPublicUrl(path).data.publicUrl
      try {
        await insertImage("Imagen de inicio", url)
      } catch (e) {
        await supabase.storage.from("promotion-images").remove([path])
        throw e
      }
      setMessage("Imagen agregada correctamente.")
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo agregar la imagen.")
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  async function toggle(image: HomeImage) {
    setBusy(true)
    setMessage("")
    const { error } = await createClient().from("homepage_images").update({ is_active: !image.is_active }).eq("id", image.id)
    if (error) setMessage(error.message)
    else {
      setImages((current) => current.map((item) => (item.id === image.id ? { ...item, is_active: !item.is_active } : item)))
      setMessage(image.is_active ? "Fotografía oculta del inicio." : "Fotografía visible en el inicio.")
    }
    setBusy(false)
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= active.length) return
    const reordered = [...active]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    const hidden = images.filter((image) => !image.is_active)
    const next = [...reordered, ...hidden].map((image, position) => ({ ...image, sort_order: position }))
    setBusy(true)
    setMessage("")
    const supabase = createClient()
    const changed = next.filter((image) => images.find((old) => old.id === image.id)?.sort_order !== image.sort_order)
    const results = await Promise.all(changed.map((image) => supabase.from("homepage_images").update({ sort_order: image.sort_order }).eq("id", image.id)))
    const failed = results.find((result) => result.error)
    if (failed?.error) setMessage(failed.error.message)
    else {
      setImages(next)
      setMessage("Orden actualizado.")
    }
    setBusy(false)
  }

  const firstEmpty = inSlots.length

  return (
    <div className="space-y-6">
      <input ref={inputRef} type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadToNextSlot(f) }} />
      {message && <p role="status" className="border border-border/40 bg-secondary/30 px-4 py-3 text-sm">{message}</p>}

      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg">Fotografías del inicio</h2>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">{busy && <Loader2 className="size-3 animate-spin" />}{inSlots.length} de {HOME_IMAGE_LIMIT} espacios con foto propia</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SLOTS.map((slot, index) => {
          const item = inSlots[index]
          const fallback = !item ? fallbacks[index] : undefined
          return (
            <article key={slot.label} className="overflow-hidden border border-border/40">
              <div className="relative aspect-[4/3] bg-secondary/50">
                {item ? (
                  <Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 100vw,33vw" className="object-cover" unoptimized />
                ) : fallback ? (
                  <Image src={fallback.url} alt={fallback.title} fill sizes="(max-width:768px) 100vw,33vw" className="object-contain p-3 opacity-80" unoptimized />
                ) : (
                  <div className="flex size-full items-center justify-center border border-dashed border-gold/50 p-4 text-center text-xs text-muted-foreground">Espacio vacío: en la tienda aparece “Pronto, una foto de nuestro negocio.”</div>
                )}
                <span className="absolute left-2 top-2 bg-background/90 px-2 py-1 text-xs">#{index + 1} · {slot.label}</span>
                {fallback && <span className="absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-xs">Se muestra ahora (foto del catálogo)</span>}
              </div>
              <div className="space-y-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item ? item.title : fallback ? fallback.title : "Sin foto"}</p>
                  <p className="text-xs text-muted-foreground">{slot.hint}</p>
                </div>
                {item ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="Subir"><ArrowUp className="size-3.5" /></Button>
                    <Button size="sm" variant="outline" disabled={busy || index === inSlots.length - 1} onClick={() => move(index, 1)} aria-label="Bajar"><ArrowDown className="size-3.5" /></Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(item)}><EyeOff className="size-3.5" />Ocultar</Button>
                    <Link href={`/admin/inicio/editar/${item.id}`} className="inline-flex h-8 items-center gap-1 rounded-sm bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90"><Pencil className="size-3.5" />Editar foto</Link>
                  </div>
                ) : index === firstEmpty ? (
                  <div className="flex flex-wrap gap-2">
                    {fallback && <Button size="sm" disabled={busy} onClick={() => addCatalogPhoto(fallback)}>Usar esta foto</Button>}
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}><ImagePlus className="size-3.5" />Subir mi foto</Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Llena primero el espacio anterior.</p>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {extras.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="font-serif text-base">Ocultas o sin espacio</h3>
            <p className="mt-1 text-xs text-muted-foreground">Estas fotos no se muestran en el inicio. Muéstralas de nuevo cuando quieras (ocuparán el siguiente espacio libre).</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {extras.map((item) => (
              <article key={item.id} className="overflow-hidden border border-border/40">
                <div className="relative aspect-[4/3] bg-secondary/40"><Image src={item.image_url} alt={item.title} fill sizes="25vw" className="object-cover opacity-70" unoptimized /></div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <span className="min-w-0 truncate text-xs">{item.title}</span>
                  <div className="flex gap-2">
                    {!item.is_active ? <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(item)}><Eye className="size-3.5" />Mostrar</Button> : <span className="text-xs text-muted-foreground">Sin espacio</span>}
                    <Link href={`/admin/inicio/editar/${item.id}`} className="inline-flex h-8 items-center rounded-sm border border-border/50 px-2 text-xs hover:bg-secondary"><Pencil className="size-3.5" /></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
