import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

  const body = await request.json().catch(() => null)
  const businessDate = typeof body?.businessDate === "string" ? body.businessDate : ""
  const closedByName = typeof body?.closedByName === "string" ? body.closedByName.trim() : ""
  const openingBase = Number(body?.openingBase)
  const countedCash = Number(body?.countedCash)
  const notes = typeof body?.notes === "string" ? body.notes.trim() : ""

  if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate) ||
      closedByName.length < 2 || closedByName.length > 100 ||
      !Number.isFinite(openingBase) || openingBase < 0 ||
      !Number.isFinite(countedCash) || countedCash < 0) {
    return NextResponse.json({ error: "Revisa la fecha, el nombre, la base inicial y el efectivo contado." }, { status: 400 })
  }

  const { data, error } = await supabase.rpc("admin_close_cash_register", {
    p_business_date: businessDate,
    p_closed_by_name: closedByName,
    p_opening_base: openingBase,
    p_counted_cash: countedCash,
    p_notes: notes || null,
  } as never)

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ closure: data })
}
