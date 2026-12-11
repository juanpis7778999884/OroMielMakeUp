import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const { data: allowed, error: permissionError } = await supabase.rpc("admin_has_permission", { p_permission: "manage_customers" })
  if (permissionError || !allowed) return NextResponse.json({ error: "No tienes permiso para gestionar clientes." }, { status: 403 })

  const body = await request.json().catch(() => null)
  if (typeof body?.customerId !== "string" || typeof body?.notes !== "string" ||
      !Array.isArray(body?.tags) || body.tags.some((tag: unknown) => typeof tag !== "string" || tag.length > 40)) {
    return NextResponse.json({ error: "Datos de cliente inválidos." }, { status: 400 })
  }
  const tags = [...new Set(body.tags.map((tag: string) => tag.trim()).filter(Boolean))]
  const { error } = await supabase.rpc("admin_update_customer_profile", {
    p_customer_id: body.customerId,
    p_notes: body.notes,
    p_tags: tags,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
