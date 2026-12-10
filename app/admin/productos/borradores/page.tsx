import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { DraftReview, type DraftRow } from "@/components/admin/draft-review"

export const revalidate = 0

export default async function DraftsPage() {
  const supabase = await createClient()

  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, description, category_id, stock, product_images(url, sort_order)")
      .eq("is_draft", true)
      .order("created_at", { ascending: true })
      .limit(1000),
    supabase.from("categories").select("id, name").order("name", { ascending: true }),
  ])

  const drafts: DraftRow[] = (products ?? []).map((p) => {
    const imgs = (p.product_images ?? []) as { url: string; sort_order: number }[]
    imgs.sort((a, b) => a.sort_order - b.sort_order)
    return {
      id: p.id as string,
      name: p.name as string,
      description: (p.description as string | null) ?? null,
      category_id: (p.category_id as string | null) ?? null,
      stock: p.stock as number,
      image: imgs[0]?.url ?? null,
    }
  })

  return (
    <div className="max-w-5xl">
      <Link
        href="/admin/productos"
        className="mb-6 inline-flex items-center gap-2 text-[0.78rem] font-light text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.5} />
        Productos
      </Link>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-light text-foreground">Borradores</h1>
          <p className="mt-1.5 text-[0.82rem] font-light text-muted-foreground">
            Productos importados que aún no se ven en la tienda. Ponles precio y publícalos.
          </p>
        </div>
        <Link
          href="/admin/productos/importar"
          className="border-b border-foreground/30 pb-0.5 text-[0.75rem] font-light uppercase tracking-[0.12em] text-foreground"
        >
          Importar más fotos
        </Link>
      </div>
      <DraftReview drafts={drafts} categories={(categories ?? []) as { id: string; name: string }[]} />
    </div>
  )
}
