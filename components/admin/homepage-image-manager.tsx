"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Images, Loader2, Pencil, Trash2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { homeSlotLabel, type HomePhotoOption } from "@/lib/home-images"

type HomeImage = { id: string; title: string; image_url: string; sort_order: number; is_active: boolean }

const BUCKET = "promotion-images"
const MARKER = `/object/public/${BUCKET}/`

async function removeStoredFile(url: string) {
  try {
    const u = new URL(url)
    const i = u.pathname.indexOf(MARKER)
    if (i >= 0) await createClient().storage.from(BUCKET).remove([decodeURIComponent(u.pathname.slice(i + MARKER.length))])
  } catch {
    /* si no es un archivo propio (foto del catálogo) no se borra nada */
  }
}

export function HomepageImageManager({ initialImages, catalogPhotos = [] }: { initialImages: HomeImage[]; catalogPhotos?: HomePhotoOption[] }) {
  const [images, setImages] = useState(initialImages)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [title, setTitle] = useState("")
  const [showCatalog, setShowCatalog] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const active = images.filter((image) => image.is_active)
  const hidden = images.filter((image) => !image.is_active)
  const nextSort = images.reduce((max, image) => Math.max(max, image.sort_order), -1) + 1
  const usedUrls = new Set(images.map((image) => image.image_url))
  const availableCatalog = catalogPhotos.filter((photo) => !usedUrls.has(photo.url))

  async function insertImage(name: string, url: string) {
    const { data, error } = await createClient()
      .from("homepage_images")
      .insert({ title: name, image_url: url, sort_order: nextSort, is_active: true })
      .select("*")
      .single()
    if (error) throw error
    setImages((current) => [...current, data as HomeImage])
  }

  async function addFromCatalog(photo: HomePhotoOption) {
    setBusy(true)
    setMessage("")
    try {
      await insertImage(photo.title, photo.url)
      setMessage("Fotografía agregada al inicio.")
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo agregar la fotografía.")
    } finally {
      setBusy(false)
    }
  }

  async function upload(file: File) {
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
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
      try {
        await insertImage(title.trim() || "Imagen de inicio", url)
      } catch (e) {
        await supabase.storage.from(BUCKET).remove([path])
        throw e
      }
      setTitle("")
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

  async function remove(image: HomeImage) {
    if (!window.confirm("¿Eliminar definitivamente esta fotografía del inicio?")) return
    setBusy(true)
    setMessage("")
    const { error } = await createClient().from("homepage_images").delete().eq("id", image.id)
    if (error) setMessage(error.message)
    else {
      await removeStoredFile(image.image_url)
      setImages((current) => current.filter((item) => item.id !== image.id))
      setMessage("Fotografía eliminada.")
    }
    setBusy(false)
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= active.length) return
    const reordered = [...active]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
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

  return (
    <div className="space-y-8">
      <input ref={inputRef} type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f) }} />

      <section className="space-y-4 border border-border/40 p-4 sm:p-5">
        <div>
          <h2 className="font-serif text-lg">Agregar fotografía</h2>
          <p className="mt-1 text-xs text-muted-foreground">Nada se agrega solo: lo que subas o elijas aquí es lo único que aparece en el inicio. Las dos primeras van en la portada (grande y pequeña) y las demás en “Nuestro rincón”, cada una con su propio marco.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nombre de la fotografía (opcional)" className="h-10 flex-1 border border-border/50 bg-background px-3 text-sm" />
          <Button disabled={busy} onClick={() => inputRef.current?.click()}><ImagePlus className="mr-2 size-4" />Subir imagen</Button>
          <Button variant="outline" disabled={busy || catalogPhotos.length === 0} onClick={() => setShowCatalog((v) => !v)}><Images className="mr-2 size-4" />Elegir del catálogo</Button>
        </div>
        {showCatalog && (
          availableCatalog.length === 0 ? (
            <p className="text-xs text-muted-foreground">No hay más fotos de productos para agregar.</p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {availableCatalog.map((photo) => (
                <button key={photo.id} type="button" disabled={busy} onClick={() => addFromCatalog(photo)} className="group text-left disabled:opacity-50">
                  <span className="relative block aspect-square overflow-hidden border border-border/40 bg-secondary/40 group-hover:border-gold">
                    <Image src={photo.url} alt={photo.title} fill sizes="12vw" className="object-contain p-1" unoptimized />
                  </span>
                  <span className="mt-1 block truncate text-[0.7rem]">{photo.title}</span>
                </button>
              ))}
            </div>
          )
        )}
      </section>

      {message && <p role="status" className="border border-border/40 bg-secondary/30 px-4 py-3 text-sm">{message}</p>}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg">Fotografías del inicio</h2>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">{busy && <Loader2 className="size-3 animate-spin" />}{active.length} en total</span>
        </div>

        {active.length === 0 ? (
          <p className="border border-dashed border-border/60 p-8 text-center text-sm text-muted-foreground">El inicio no muestra fotografías por ahora. Agrega la primera con “Subir imagen” o “Elegir del catálogo”.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((item, index) => (
              <article key={item.id} className="overflow-hidden border border-border/40">
                <div className="relative aspect-[4/3] bg-secondary/50">
                  <Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 100vw,33vw" className="object-cover" unoptimized />
                  <span className="absolute left-2 top-2 bg-background/90 px-2 py-1 text-xs">#{index + 1} · {homeSlotLabel(index)}</span>
                </div>
                <div className="space-y-3 p-3">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="Subir"><ArrowUp className="size-3.5" /></Button>
                    <Button size="sm" variant="outline" disabled={busy || index === active.length - 1} onClick={() => move(index, 1)} aria-label="Bajar"><ArrowDown className="size-3.5" /></Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(item)}><EyeOff className="size-3.5" />Ocultar</Button>
                    <Link href={`/admin/inicio/editar/${item.id}`} className="inline-flex h-8 items-center gap-1 rounded-sm bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90"><Pencil className="size-3.5" />Editar</Link>
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => remove(item)} aria-label="Eliminar"><Trash2 className="size-3.5" /></Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {hidden.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="font-serif text-base">Ocultas</h3>
            <p className="mt-1 text-xs text-muted-foreground">No se muestran en el inicio. Al mostrarlas vuelven al final de la lista.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {hidden.map((item) => (
              <article key={item.id} className="overflow-hidden border border-border/40">
                <div className="relative aspect-[4/3] bg-secondary/40"><Image src={item.image_url} alt={item.title} fill sizes="25vw" className="object-cover opacity-70" unoptimized /></div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <span className="min-w-0 truncate text-xs">{item.title}</span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => toggle(item)}><Eye className="size-3.5" />Mostrar</Button>
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => remove(item)} aria-label="Eliminar"><Trash2 className="size-3.5" /></Button>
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
