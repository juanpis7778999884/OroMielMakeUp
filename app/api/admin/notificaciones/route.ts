import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const { data: allowed, error: permissionError } = await supabase.rpc("admin_has_permission", { p_permission: "view_admin" })
  if (permissionError || !allowed) return NextResponse.json({ error: "Sin permisos." }, { status: 403 })
  const body = await request.json().catch(() => null)
  if (typeof body?.notificationId !== "string") return NextResponse.json({ error: "Notificación inválida." }, { status: 400 })
  const { error } = await supabase.rpc("admin_mark_notification_read", { p_notification_id: body.notificationId })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
