"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { slugify } from "@/lib/format"

const STORAGE_BUCKET = "product-images"

export type ActionResult =
  | { ok: true; redirect?: string }
  | { ok: false; error: string }

type ProductStatus = "nuevo" | "oferta" | "agotado" | "activo"
const VALID_STATUSES: ProductStatus[] = ["nuevo", "oferta", "agotado", "activo"]

function parseStatus(raw: string): ProductStatus {
  return VALID_STATUSES.includes(raw as ProductStatus) ? (raw as ProductStatus) : "activo"
}

// ── Helpers ─────────────────────────────────────────────────

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const supabase = await createClient()
  let candidate = slugify(base)
  let n = 0

  while (n < 100) {
    let q = supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("slug", candidate)

    if (excludeId) q = q.neq("id", excludeId)

    const { count } = await q
    if (!count) return candidate
    n++
    candidate = `${slugify(base)}-${n}`
  }
  return candidate
}

function parseImages(raw: unknown): { url: string; sort_order: number }[] {
  try {
    const arr = typeof raw === "string" ? JSON.parse(raw) : raw
    if (!Array.isArray(arr)) return []
    return arr
      .filter((img: unknown): img is { url: string } =>
        typeof img === "object" && img !== null && "url" in img && typeof (img as { url: unknown }).url === "string"
      )
      .map((img, i) => ({ url: img.url, sort_order: i }))
  } catch {
    return []
  }
}

// ── Create ──────────────────────────────────────────────────

export async function createProduct(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const name = String(formData.get("name") || "").trim()
  const description = String(formData.get("description") || "").trim() || null
  const ingredients = String(formData.get("ingredients") || "").trim() || null
  const brand = String(formData.get("brand") || "").trim() || null
  const price = parseFloat(String(formData.get("price") || "0"))
  const compareAt = parseFloat(String(formData.get("compare_at_price") || "0")) || null
  const stock = parseInt(String(formData.get("stock") || "0"), 10)
  const categoryId = String(formData.get("category_id") || "") || null
  const status = parseStatus(String(formData.get("status") || "activo"))
  const isFeatured = formData.get("is_featured") === "on"
  const isBestseller = formData.get("is_bestseller") === "on"
  const imagesRaw = formData.get("images")

  if (!name) return { ok: false, error: "El nombre es obligatorio." }
  if (isNaN(price) || price < 0) return { ok: false, error: "Precio inválido." }

  const slug = await uniqueSlug(name)
  const supabase = await createClient()

  const { data: product, error: prodErr } = await supabase
    .from("products")
    .insert({
      name,
      slug,
      description,
      ingredients,
      brand,
      price,
      compare_at_price: compareAt,
      stock,
      category_id: categoryId,
      status,
      is_featured: isFeatured,
      is_bestseller: isBestseller,
    })
    .select("id")
    .single()

  if (prodErr || !product) {
    return { ok: false, error: prodErr?.message || "Error al crear el producto." }
  }

  const images = parseImages(imagesRaw)
  if (images.length > 0) {
    await supabase.from("product_images").insert(
      images.map((img) => ({ ...img, product_id: product.id })),
    )
  }

  revalidatePath("/admin/productos")
  revalidatePath("/catalogo")
  revalidatePath("/")
  redirect(`/admin/productos/${product.id}/editar`)
}

// ── Update ──────────────────────────────────────────────────

export async function updateProduct(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") || "")
  if (!id) return { ok: false, error: "ID de producto faltante." }

  const name = String(formData.get("name") || "").trim()
  const description = String(formData.get("description") || "").trim() || null
  const ingredients = String(formData.get("ingredients") || "").trim() || null
  const brand = String(formData.get("brand") || "").trim() || null
  const price = parseFloat(String(formData.get("price") || "0"))
  const compareAt = parseFloat(String(formData.get("compare_at_price") || "0")) || null
  const stock = parseInt(String(formData.get("stock") || "0"), 10)
  const categoryId = String(formData.get("category_id") || "") || null
  const status = parseStatus(String(formData.get("status") || "activo"))
  const isFeatured = formData.get("is_featured") === "on"
  const isBestseller = formData.get("is_bestseller") === "on"
  const imagesRaw = formData.get("images")

  if (!name) return { ok: false, error: "El nombre es obligatorio." }
  if (isNaN(price) || price < 0) return { ok: false, error: "Precio inválido." }

  const supabase = await createClient()

  const { data: existing } = await supabase
    .from("products")
    .select("slug")
    .eq("id", id)
    .single()

  const slug = existing?.slug || await uniqueSlug(name)

  const { error: updErr } = await supabase
    .from("products")
    .update({
      name,
      slug,
      description,
      ingredients,
      brand,
      price,
      compare_at_price: compareAt,
      stock,
      category_id: categoryId,
      status,
      is_featured: isFeatured,
      is_bestseller: isBestseller,
    })
    .eq("id", id)

  if (updErr) return { ok: false, error: updErr.message }

  const images = parseImages(imagesRaw)
  await supabase.from("product_images").delete().eq("product_id", id)
  if (images.length > 0) {
    await supabase.from("product_images").insert(
      images.map((img) => ({ ...img, product_id: id })),
    )
  }

  revalidatePath("/admin/productos")
  revalidatePath(`/admin/productos/${id}/editar`)
  revalidatePath("/catalogo")
  revalidatePath(`/producto/${slug}`)
  revalidatePath("/")
  return { ok: true }
}

// ── Delete ──────────────────────────────────────────────────

export async function deleteProduct(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") || "")
  if (!id) return { ok: false, error: "ID de producto faltante." }

  const supabase = await createClient()

  // Fetch image URLs before deleting (to clean up storage)
  const { data: imgs } = await supabase
    .from("product_images")
    .select("url")
    .eq("product_id", id)

  const { error } = await supabase.from("products").delete().eq("id", id)
  if (error) return { ok: false, error: error.message }

  // Best-effort: delete storage files for this product
  if (imgs && imgs.length > 0) {
    const paths = imgs
      .map((img) => {
        try {
          const u = new URL(img.url)
          const marker = `/object/public/${STORAGE_BUCKET}/`
          const idx = u.pathname.indexOf(marker)
          if (idx === -1) return null
          return decodeURIComponent(u.pathname.slice(idx + marker.length))
        } catch {
          return null
        }
      })
      .filter((p): p is string => p !== null)

    if (paths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(paths).catch(() => {})
    }
  }

  revalidatePath("/admin/productos")
  revalidatePath("/catalogo")
  revalidatePath("/")
  redirect("/admin/productos")
}

// ── Quick publish (precio + stock desde /admin/productos/precios) ──

export async function publishProduct(
  id: string,
  price: number,
  stock: number,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "ID de producto faltante." }
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Escribe un precio mayor a 0." }
  if (!Number.isInteger(stock) || stock < 0) return { ok: false, error: "Cantidad inválida." }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("products")
    .update({ price, stock })
    .eq("id", id)
    .select("slug")
    .single()

  if (error || !data) return { ok: false, error: error?.message || "No se pudo guardar." }

  revalidatePath("/admin/productos")
  revalidatePath("/admin/productos/precios")
  revalidatePath("/catalogo")
  revalidatePath(`/producto/${data.slug}`)
  revalidatePath("/")
  return { ok: true }
}

// ── Revisión rápida (nombre / categoría / revisado) ─────────

export type ReviewInput = {
  name?: string
  categoryId?: string | null
  price?: number
  stock?: number
  revisado?: boolean
}

export async function reviewProduct(
  id: string,
  input: ReviewInput,
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  if (!id) return { ok: false, error: "ID de producto faltante." }

  const supabase = await createClient()
  const { data: existing, error: readErr } = await supabase
    .from("products")
    .select("name, slug")
    .eq("id", id)
    .single()

  if (readErr || !existing) {
    return { ok: false, error: readErr?.message || "Producto no encontrado." }
  }

  const patch: Record<string, unknown> = {}
  let slug = existing.slug as string

  if (input.name !== undefined) {
    const name = input.name.trim().slice(0, 120)
    if (!name) return { ok: false, error: "El nombre no puede quedar vacío." }
    if (name !== existing.name) {
      patch.name = name
      // El enlace público sigue al nombre (la tienda aún no está abierta al público)
      slug = await uniqueSlug(name, id)
      patch.slug = slug
    }
  }

  if (input.categoryId !== undefined) {
    patch.category_id = input.categoryId || null
  }

  if (input.price !== undefined) {
    if (!Number.isFinite(input.price) || input.price < 0) {
      return { ok: false, error: "Precio inválido." }
    }
    patch.price = input.price
  }

  if (input.stock !== undefined) {
    if (!Number.isInteger(input.stock) || input.stock < 0) {
      return { ok: false, error: "Cantidad inválida." }
    }
    patch.stock = input.stock
  }

  if (input.revisado !== undefined) {
    patch.revisado = input.revisado
  }

  if (Object.keys(patch).length === 0) return { ok: true, slug }

  const { error } = await supabase.from("products").update(patch).eq("id", id)
  if (error) {
    const falta = /revisado/i.test(error.message)
    return {
      ok: false,
      error: falta
        ? "Falta la columna 'revisado'. Ejecuta la migración SQL en Supabase."
        : error.message,
    }
  }

  revalidatePath("/admin/productos")
  revalidatePath("/catalogo")
  revalidatePath(`/producto/${existing.slug}`)
  if (slug !== existing.slug) revalidatePath(`/producto/${slug}`)
  revalidatePath("/")
  return { ok: true, slug }
}
