"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"

export type DraftResult = { ok: true } | { ok: false; error: string }

type PublishInput = {
  id: string
  name: string
  description: string
  categoryId: string | null
  price: number
  stock: number
}

/** Pone precio al borrador y lo publica en la tienda. */
export async function publishDraft(input: PublishInput): Promise<DraftResult> {
  try {
    const { supabase } = await requireAdmin()

    const name = String(input.name ?? "").trim()
    const price = Math.floor(Number(input.price))
    const stock = Math.floor(Number(input.stock))
    if (!input.id) return { ok: false, error: "Falta el ID." }
    if (!name) return { ok: false, error: "El nombre es obligatorio." }
    if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Escribe un precio válido." }
    if (!Number.isFinite(stock) || stock < 1) {
      return { ok: false, error: "El stock debe ser al menos 1 para que se vea en la tienda." }
    }

    const { error } = await supabase
      .from("products")
      .update({
        name,
        description: String(input.description ?? "").trim() || null,
        category_id: input.categoryId || null,
        price,
        stock,
        status: "activo",
        is_draft: false,
      })
      .eq("id", input.id)
      .eq("is_draft", true)
    if (error) return { ok: false, error: error.message }

    // Si la categoría estaba inactiva (creada por la importación), se activa.
    if (input.categoryId) {
      await supabase.from("categories").update({ is_active: true }).eq("id", input.categoryId)
    }

    revalidatePath("/admin/productos")
    revalidatePath("/catalogo")
    revalidatePath("/")
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error inesperado." }
  }
}

/** Elimina un borrador (y su foto del almacenamiento). */
export async function deleteDraft(id: string): Promise<DraftResult> {
  try {
    const { supabase } = await requireAdmin()
    if (!id) return { ok: false, error: "Falta el ID." }

    const { data: imgs } = await supabase.from("product_images").select("url").eq("product_id", id)
    const { error } = await supabase.from("products").delete().eq("id", id).eq("is_draft", true)
    if (error) return { ok: false, error: error.message }

    const marker = "/object/public/product-images/"
    const paths = (imgs ?? [])
      .map((img: { url: string }) => {
        try {
          const u = new URL(img.url)
          const i = u.pathname.indexOf(marker)
          return i === -1 ? null : decodeURIComponent(u.pathname.slice(i + marker.length))
        } catch {
          return null
        }
      })
      .filter((p: string | null): p is string => p !== null)
    if (paths.length) await supabase.storage.from("product-images").remove(paths).catch(() => {})

    revalidatePath("/admin/productos")
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error inesperado." }
  }
}
