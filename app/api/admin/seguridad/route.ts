import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (typeof body?.userId !== "string" || typeof body?.role !== "string") {
    return NextResponse.json({ error: "Indica el UUID del usuario y el rol." }, { status: 400 })
  }
  const { error } = await supabase.rpc("admin_set_member_role", {
    p_user_id: body.userId,
    p_role: body.role,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 403 })
  return NextResponse.json({ ok: true })
}
