import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { describeProduct } from "@/lib/ai/describe-product"
import { slugify } from "@/lib/format"
import { nameFromFilename, sameCategory } from "@/lib/import-utils"

// Crea UN producto en borrador a partir de una foto ya subida a Storage.
// Se usa una ruta API (y no un server action) para poder procesar varias fotos en paralelo.
export const maxDuration = 60

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Body = {
  id?: string
  imageUrl?: string
  fileName?: string
  stock?: number
  aiImage?: string
  skipAi?: boolean
  categoryId?: string
}

function isProductImageUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return (
      u.protocol === "https:" &&
      (u.hostname.endsWith(".supabase.co") || u.hostname.endsWith(".supabase.in")) &&
      u.pathname.includes("/object/public/product-images/")
    )
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  let auth
  try {
    auth = await requireAdmin()
  } catch {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 })
  }
  const { supabase } = auth

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida" }, { status: 400 })
  }

  const id = body.id ?? ""
  const imageUrl = body.imageUrl ?? ""
  const fileName = String(body.fileName ?? "").slice(0, 200)
  const stock = Math.max(0, Math.min(100000, Math.floor(Number(body.stock ?? 1)) || 0))

  if (!UUID_RE.test(id) || !isProductImageUrl(imageUrl)) {
    return NextResponse.json({ ok: false, error: "Datos inválidos" }, { status: 400 })
  }

  // Categorías existentes (el admin ve también las inactivas)
  const { data: catRows } = await supabase.from("categories").select("id, name, slug")
  const categories = (catRows ?? []) as { id: string; name: string; slug: string }[]

  // ── IA (opcional) ────────────────────────────────────────
  let aiState: "ok" | "skipped" | "no_key" | "auth" = "skipped"
  let name = ""
  let description: string | null = null
  let brand: string | null = null
  let categoryName = ""

  if (body.aiImage && !body.skipAi) {
    const ai = await describeProduct(body.aiImage, categories.map((c) => c.name))
    if (ai.ok) {
      aiState = "ok"
      name = ai.data.name
      description = ai.data.description || null
      brand = ai.data.brand
      categoryName = ai.data.category
    } else if (ai.reason === "no_key" || ai.reason === "auth") {
      aiState = ai.reason
    } else {
      // Límite de peticiones o error temporal: el cliente reintenta.
      return NextResponse.json({ ok: false, retryable: true, error: "IA ocupada" }, { status: 503 })
    }
  }

  if (!name) name = nameFromFilename(fileName) || `Producto ${id.slice(0, 4)}`

  // ── Categoría ────────────────────────────────────────────
  let categoryId: string | null = null
  if (categoryName) {
    const found = categories.find((c) => sameCategory(c.name, categoryName))
    if (found) {
      categoryId = found.id
    } else {
      const slug = slugify(categoryName)
      if (slug) {
        // Las categorías nuevas nacen inactivas; se activan al publicar el primer producto.
        const { data: created } = await supabase
          .from("categories")
          .insert({ name: categoryName, slug, is_active: false, sort_order: 0 })
          .select("id")
          .single()
        if (created) {
          categoryId = created.id as string
        } else {
          // Otra foto la creó al mismo tiempo
          const { data: again } = await supabase
            .from("categories")
            .select("id")
            .eq("slug", slug)
            .maybeSingle()
          categoryId = (again?.id as string | undefined) ?? null
        }
      }
    }
  }

  // Categoría elegida para todo el lote (se usa si la IA no puso ninguna)
  if (!categoryId && body.categoryId && UUID_RE.test(body.categoryId)) {
    if (categories.some((c) => c.id === body.categoryId)) categoryId = body.categoryId
  }

  // ── Producto en borrador ────────────────────────────────
  const slug = `${slugify(name) || "producto"}-${id.slice(0, 6)}`
  const { error: prodErr } = await supabase.from("products").upsert(
    {
      id,
      name,
      slug,
      description,
      brand,
      price: 0,
      stock,
      category_id: categoryId,
      status: "activo",
      is_draft: true,
    },
    { onConflict: "id" },
  )
  if (prodErr) {
    return NextResponse.json({ ok: false, error: prodErr.message }, { status: 500 })
  }

  await supabase.from("product_images").delete().eq("product_id", id)
  const { error: imgErr } = await supabase
    .from("product_images")
    .insert({ product_id: id, url: imageUrl, sort_order: 0 })
  if (imgErr) {
    await supabase.from("products").delete().eq("id", id)
    return NextResponse.json({ ok: false, error: imgErr.message }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    name,
    category: categoryName || null,
    ai: aiState,
  })
}
